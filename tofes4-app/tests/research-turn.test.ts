import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { NUDGE_PROMPT, SUBMIT_TOOL_NAME } from "@/lib/research/prompt";
import { emptyProfile } from "@/lib/research/schema";
import { runResearchTurn, submitToolInputSchema, type ResearchClient } from "@/lib/research/turn";

type Block = Anthropic.Beta.Messages.BetaContentBlock;

/** A fake client that replays prepared responses and records the requests. */
function fakeClient(responses: { content: Block[]; stop_reason: string }[]) {
  const calls: { params: Record<string, unknown>; options?: unknown }[] = [];
  const client: ResearchClient = {
    beta: {
      messages: {
        stream(params, options) {
          calls.push({ params: params as unknown as Record<string, unknown>, options });
          const next = responses.shift();
          if (!next) throw new Error("no more responses");
          const listeners: ((b: Block) => void)[] = [];
          return {
            on(_event: "contentBlock", listener: (b: Block) => void) {
              listeners.push(listener);
              return this;
            },
            async finalMessage() {
              for (const block of next.content) listeners.forEach((l) => l(block));
              return {
                id: "msg",
                type: "message",
                role: "assistant",
                model: "claude-opus-5",
                content: next.content,
                stop_reason: next.stop_reason,
                usage: { input_tokens: 100, output_tokens: 10, cache_read_input_tokens: 0, server_tool_use: { web_search_requests: 1, web_fetch_requests: 2 } },
              } as unknown as Anthropic.Beta.Messages.BetaMessage;
            },
          };
        },
      },
    },
  };
  return { client, calls };
}

const input = {
  model: "claude-opus-5",
  messages: [{ role: "user" as const, content: "research" }],
  domains: ["haifa.muni.il"],
  effort: "high" as const,
  timeoutMs: 1000,
};

const fetchBlock = { type: "server_tool_use", id: "srv_1", name: "web_fetch", input: { url: "https://haifa.muni.il/a" } } as unknown as Block;
const searchBlock = { type: "server_tool_use", id: "srv_2", name: "web_search", input: { query: "טופס 4" } } as unknown as Block;

describe("research turn", () => {
  it("sends the domain-restricted web tools, a strict submit tool and refusal fallbacks", async () => {
    const result = emptyProfile("עיריית חיפה");
    const { client, calls } = fakeClient([
      { content: [{ type: "tool_use", id: "tu_1", name: SUBMIT_TOOL_NAME, input: result } as unknown as Block], stop_reason: "tool_use" },
    ]);
    const outcome = await runResearchTurn(client, input);
    expect(outcome.kind).toBe("done");
    const params = calls[0].params;
    const tools = params.tools as Record<string, unknown>[];
    expect(tools[0]).toMatchObject({ type: "web_search_20260209", name: "web_search", allowed_domains: ["haifa.muni.il"] });
    expect(tools[1]).toMatchObject({ type: "web_fetch_20260209", name: "web_fetch", allowed_domains: ["haifa.muni.il"] });
    expect(tools[2]).toMatchObject({ name: SUBMIT_TOOL_NAME, strict: true });
    expect(params).toMatchObject({ model: "claude-opus-5", fallbacks: "default", betas: ["server-side-fallback-2026-07-01"] });
    expect(params.thinking).toEqual({ type: "adaptive" });
    expect(calls[0].options).toEqual({ timeout: 1000 });
  });

  it("does not ask for fallbacks on other models", async () => {
    const { client, calls } = fakeClient([
      { content: [{ type: "tool_use", id: "tu_1", name: SUBMIT_TOOL_NAME, input: emptyProfile() } as unknown as Block], stop_reason: "tool_use" },
    ]);
    await runResearchTurn(client, { ...input, model: "claude-sonnet-5" });
    expect(calls[0].params.fallbacks).toBeUndefined();
    expect(calls[0].params.betas).toBeUndefined();
  });

  it("resumes a paused turn by sending the assistant content back unchanged", async () => {
    const progress: string[] = [];
    const { client } = fakeClient([{ content: [searchBlock, fetchBlock], stop_reason: "pause_turn" }]);
    const outcome = await runResearchTurn(client, { ...input, onProgress: (l) => progress.push(l) });
    expect(outcome.kind).toBe("continue");
    expect(outcome.messages).toHaveLength(2);
    expect(outcome.messages[1]).toEqual({ role: "assistant", content: [searchBlock, fetchBlock] });
    expect(progress).toEqual(["מחפש באתר: טופס 4", "קורא את הדף https://haifa.muni.il/a"]);
    expect(outcome.usage.web_fetch_requests).toBe(2);
  });

  it("nudges Claude to submit when it stops without the tool", async () => {
    const { client } = fakeClient([{ content: [{ type: "text", text: "done" } as unknown as Block], stop_reason: "end_turn" }]);
    const outcome = await runResearchTurn(client, input);
    expect(outcome.kind).toBe("continue");
    expect(outcome.messages.at(-1)).toEqual({ role: "user", content: NUDGE_PROMPT });
  });

  it("returns a tool error when the submitted result is invalid", async () => {
    const { client } = fakeClient([
      { content: [{ type: "tool_use", id: "tu_9", name: SUBMIT_TOOL_NAME, input: { authorityName: 5 } } as unknown as Block], stop_reason: "tool_use" },
    ]);
    const outcome = await runResearchTurn(client, input);
    expect(outcome.kind).toBe("continue");
    const last = outcome.messages.at(-1) as { role: string; content: { type: string; tool_use_id: string; is_error: boolean }[] };
    expect(last.role).toBe("user");
    expect(last.content[0]).toMatchObject({ type: "tool_result", tool_use_id: "tu_9", is_error: true });
  });

  it("stops on a refusal", async () => {
    const { client } = fakeClient([{ content: [], stop_reason: "refusal" }]);
    await expect(runResearchTurn(client, input)).rejects.toThrow(/declined/);
  });

  it("builds a JSON schema the strict tool accepts", () => {
    const schema = submitToolInputSchema() as Record<string, unknown>;
    expect(schema.$schema).toBeUndefined();
    expect(schema.type).toBe("object");
    expect(schema.additionalProperties).toBe(false);
    expect(schema.required).toContain("consultants");
  });
});
