import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { NUDGE_PROMPT, RESEARCH_SYSTEM_PROMPT, SUBMIT_TOOL_NAME } from "./prompt";
import { researchResultSchema, type ResearchResult } from "./schema";

/**
 * One model turn of the authority research. The research is split into turns so that
 * each fits in a single serverless invocation; the conversation is saved between turns.
 */

type MessageParam = Anthropic.Beta.Messages.BetaMessageParam;
type Message = Anthropic.Beta.Messages.BetaMessage;
type ContentBlock = Anthropic.Beta.Messages.BetaContentBlock;
type StreamParams = Anthropic.Beta.Messages.MessageCreateParamsStreaming;

/** The part of the Anthropic client this module uses (a fake is used in tests). */
export interface ResearchClient {
  beta: {
    messages: {
      stream(
        params: Omit<StreamParams, "stream">,
        options?: { timeout?: number; signal?: AbortSignal },
      ): {
        on(event: "contentBlock", listener: (block: ContentBlock) => void): unknown;
        finalMessage(): Promise<Message>;
      };
    };
  };
}

export type Effort = "low" | "medium" | "high" | "xhigh" | "max";

export interface TurnInput {
  model: string;
  messages: MessageParam[];
  domains: string[];
  effort: Effort;
  /** Milliseconds; the turn is abandoned (and can be retried) after this. */
  timeoutMs: number;
  onProgress?: (line: string) => void;
}

export type TurnOutcome =
  | { kind: "done"; result: ResearchResult; messages: MessageParam[]; usage: Usage }
  | { kind: "continue"; messages: MessageParam[]; usage: Usage };

export interface Usage {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens: number;
  web_search_requests: number;
  web_fetch_requests: number;
}

export class ResearchRefusedError extends Error {}

export function submitToolInputSchema(): Anthropic.Beta.Messages.BetaTool.InputSchema {
  const schema = { ...(z.toJSONSchema(researchResultSchema) as Record<string, unknown>) };
  delete schema.$schema;
  return schema as Anthropic.Beta.Messages.BetaTool.InputSchema;
}

export function researchTools(domains: string[]): Anthropic.Beta.Messages.BetaToolUnion[] {
  return [
    { type: "web_search_20260209", name: "web_search", allowed_domains: domains, max_uses: 12 },
    {
      type: "web_fetch_20260209",
      name: "web_fetch",
      allowed_domains: domains,
      max_uses: 40,
      max_content_tokens: 40_000,
    },
    {
      name: SUBMIT_TOOL_NAME,
      description:
        "Submit the final research result about the authority. Call this exactly once, after you have finished researching the website.",
      input_schema: submitToolInputSchema(),
      strict: true,
    },
  ];
}

/** Server-side refusal fallbacks are available for these model families. */
function supportsFallbacks(model: string): boolean {
  return /^claude-(opus-5|fable-5)/.test(model);
}

function emptyUsage(): Usage {
  return { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, web_search_requests: 0, web_fetch_requests: 0 };
}

function usageOf(message: Message): Usage {
  const u = message.usage;
  return {
    input_tokens: u.input_tokens ?? 0,
    output_tokens: u.output_tokens ?? 0,
    cache_read_input_tokens: u.cache_read_input_tokens ?? 0,
    web_search_requests: u.server_tool_use?.web_search_requests ?? 0,
    web_fetch_requests: u.server_tool_use?.web_fetch_requests ?? 0,
  };
}

export function addUsage(a: Partial<Usage> | null | undefined, b: Usage): Usage {
  const base = { ...emptyUsage(), ...(a ?? {}) };
  return {
    input_tokens: base.input_tokens + b.input_tokens,
    output_tokens: base.output_tokens + b.output_tokens,
    cache_read_input_tokens: base.cache_read_input_tokens + b.cache_read_input_tokens,
    web_search_requests: base.web_search_requests + b.web_search_requests,
    web_fetch_requests: base.web_fetch_requests + b.web_fetch_requests,
  };
}

function describeServerToolUse(block: ContentBlock): string | null {
  if (block.type !== "server_tool_use") return null;
  const input = (block.input ?? {}) as { url?: string; query?: string };
  if (block.name === "web_fetch" && input.url) return `קורא את הדף ${input.url}`;
  if (block.name === "web_search" && input.query) return `מחפש באתר: ${input.query}`;
  return null;
}

export async function runResearchTurn(client: ResearchClient, input: TurnInput): Promise<TurnOutcome> {
  const params: Omit<StreamParams, "stream"> = {
    model: input.model,
    max_tokens: 64_000,
    system: RESEARCH_SYSTEM_PROMPT,
    tools: researchTools(input.domains),
    messages: input.messages,
    thinking: { type: "adaptive" },
    output_config: { effort: input.effort },
    ...(supportsFallbacks(input.model)
      ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
      : {}),
  };

  const stream = client.beta.messages.stream(params, { timeout: input.timeoutMs });
  stream.on("contentBlock", (block) => {
    const line = describeServerToolUse(block);
    if (line) input.onProgress?.(line);
  });
  const message = await stream.finalMessage();
  const usage = usageOf(message);

  if (message.stop_reason === "refusal") {
    throw new ResearchRefusedError("Claude declined to complete the research");
  }

  const assistantTurn: MessageParam = { role: "assistant", content: message.content };
  const submit = message.content.find(
    (b): b is Anthropic.Beta.Messages.BetaToolUseBlock => b.type === "tool_use" && b.name === SUBMIT_TOOL_NAME,
  );

  if (submit) {
    const parsed = researchResultSchema.safeParse(submit.input);
    if (parsed.success && message.stop_reason !== "max_tokens") {
      return { kind: "done", result: parsed.data, messages: [...input.messages, assistantTurn], usage };
    }
    // Ask Claude to submit again with a valid result.
    const problem = parsed.success
      ? "The result was cut off (max_tokens). Submit it again, more concisely."
      : `The result did not match the schema: ${parsed.error.issues
          .slice(0, 5)
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; ")}`;
    return {
      kind: "continue",
      usage,
      messages: [
        ...input.messages,
        assistantTurn,
        {
          role: "user",
          content: [{ type: "tool_result", tool_use_id: submit.id, is_error: true, content: problem }],
        },
      ],
    };
  }

  // The server paused a long research turn: send the conversation back as-is to resume.
  if (message.stop_reason === "pause_turn") {
    return { kind: "continue", usage, messages: [...input.messages, assistantTurn] };
  }

  // Claude stopped without submitting: ask it to submit what it has.
  return {
    kind: "continue",
    usage,
    messages: [...input.messages, assistantTurn, { role: "user", content: NUDGE_PROMPT }],
  };
}
