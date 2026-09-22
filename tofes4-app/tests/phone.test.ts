import { describe, expect, it } from "vitest";
import { formatPhone, isIsraeliMobile, isWhatsAppCapable, mailtoLink, normalizePhone, waLink } from "@/lib/phone";

describe("phone numbers", () => {
  it("normalizes Israeli numbers to international digits", () => {
    expect(normalizePhone("052-123-4567")).toBe("972521234567");
    expect(normalizePhone("+972 52 123 4567")).toBe("972521234567");
    expect(normalizePhone("00972521234567")).toBe("972521234567");
    expect(normalizePhone("972-0521234567")).toBe("972521234567");
    expect(normalizePhone("521234567")).toBe("972521234567");
    expect(normalizePhone("03-5551234")).toBe("97235551234");
    expect(normalizePhone("")).toBe("");
  });

  it("knows which numbers can use WhatsApp", () => {
    expect(isIsraeliMobile("0521234567")).toBe(true);
    expect(isIsraeliMobile("035551234")).toBe(false);
    expect(isWhatsAppCapable("035551234")).toBe(false);
    expect(isWhatsAppCapable("+1 415 555 0100")).toBe(true);
  });

  it("formats for display", () => {
    expect(formatPhone("972521234567")).toBe("052-1234567");
    expect(formatPhone("035551234")).toBe("03-5551234");
  });

  it("builds wa.me and mailto links with encoded text", () => {
    expect(waLink("0521234567", "שלום עולם")).toBe(`https://wa.me/972521234567?text=${encodeURIComponent("שלום עולם")}`);
    expect(mailtoLink("a@b.co", "נושא", "גוף")).toBe(
      `mailto:a@b.co?subject=${encodeURIComponent("נושא")}&body=${encodeURIComponent("גוף")}`,
    );
  });
});
