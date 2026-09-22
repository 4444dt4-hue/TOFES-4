import { createHmac } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { parseWebhook, verifySignature } from "@/lib/whatsapp";

beforeAll(() => {
  process.env.WHATSAPP_APP_SECRET = "app-secret";
});

describe("webhook signature", () => {
  it("accepts only bodies signed with the app secret", () => {
    const body = JSON.stringify({ hello: "עולם" });
    const sig = `sha256=${createHmac("sha256", "app-secret").update(body).digest("hex")}`;
    expect(verifySignature(body, sig)).toBe(true);
    expect(verifySignature(body + " ", sig)).toBe(false);
    expect(verifySignature(body, "sha256=00")).toBe(false);
    expect(verifySignature(body, null)).toBe(false);
  });
});

describe("webhook payload", () => {
  it("reads documents, images, texts and failed deliveries", () => {
    const payload = {
      object: "whatsapp_business_account",
      entry: [
        {
          changes: [
            {
              field: "messages",
              value: {
                contacts: [{ wa_id: "972521234567", profile: { name: "דנה" } }],
                messages: [
                  {
                    from: "972521234567",
                    id: "wamid.1",
                    type: "document",
                    document: { id: "media-1", mime_type: "application/pdf", filename: "טופס.pdf", caption: "חתום" },
                  },
                  { from: "972521234567", id: "wamid.2", type: "image", image: { id: "media-2", mime_type: "image/jpeg" } },
                  { from: "972521234567", id: "wamid.3", type: "text", text: { body: "אשלח מחר" } },
                ],
                statuses: [{ id: "wamid.out", status: "failed", recipient_id: "972500000000", errors: [{ code: 131026, title: "Undeliverable" }] }],
              },
            },
          ],
        },
      ],
    };
    const { messages, statuses } = parseWebhook(payload);
    expect(messages).toHaveLength(3);
    expect(messages[0]).toMatchObject({ id: "wamid.1", profileName: "דנה", media: { id: "media-1", filename: "טופס.pdf", caption: "חתום" } });
    expect(messages[1].media).toMatchObject({ id: "media-2", mimeType: "image/jpeg", filename: "" });
    expect(messages[2]).toMatchObject({ type: "text", text: "אשלח מחר", media: null });
    expect(statuses[0]).toMatchObject({ id: "wamid.out", status: "failed" });
    expect(statuses[0].error).toContain("Undeliverable");
  });

  it("ignores junk", () => {
    expect(parseWebhook(null)).toEqual({ messages: [], statuses: [] });
    expect(parseWebhook({ entry: [{}] })).toEqual({ messages: [], statuses: [] });
  });
});
