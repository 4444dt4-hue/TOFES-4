import { describe, expect, it } from "vitest";
import {
  emailHtml,
  emailSubject,
  emailText,
  inspectorText,
  whatsappTemplateParams,
  whatsappText,
  type RequestMessageInput,
} from "@/lib/messages";
import { refFromSubject, refFromToken } from "@/lib/tokens";

const base: RequestMessageInput = {
  consultantName: "דנה כהן",
  role: "יועץ חשמל",
  formTitle: "",
  projectName: "הרצל 12",
  projectAddress: "הרצל 12, חיפה",
  senderName: "T4 פרויקטים",
  link: "https://app.example/u/abcdefgh12345678",
  ref: "abcdefgh",
  reminder: false,
};

describe("message texts", () => {
  it("includes the upload link and the form name", () => {
    const text = whatsappText(base);
    expect(text).toContain("שלום דנה כהן,");
    expect(text).toContain("טופס יועץ חשמל");
    expect(text).toContain(base.link);
    expect(text).not.toContain("תזכורת");
  });

  it("uses reminder wording for reminders", () => {
    expect(whatsappText({ ...base, reminder: true })).toContain("תזכורת: טרם התקבל ממך");
    expect(emailSubject({ ...base, reminder: true })).toMatch(/^תזכורת: /);
  });

  it("puts a reference in the email subject that can be read back", () => {
    const subject = emailSubject(base);
    expect(subject).toContain("[T4-abcdefgh]");
    expect(refFromSubject(`Re: ${subject}`)).toBe("abcdefgh");
    expect(refFromSubject("שלום")).toBeNull();
    expect(refFromToken("abcdefgh12345678")).toBe("abcdefgh");
  });

  it("gives four single-line template parameters", () => {
    const params = whatsappTemplateParams({ ...base, projectAddress: "שורה\nשנייה" });
    expect(params).toHaveLength(4);
    expect(params[3]).toBe(base.link);
  });

  it("escapes HTML in the email", () => {
    const html = emailHtml({ ...base, consultantName: "<script>x</script>" });
    expect(html).not.toContain("<script>x</script>");
    expect(html).toContain("&lt;script&gt;");
    expect(emailText(base)).toContain(base.link);
  });

  it("starts an inspector message with the project details", () => {
    const t = inspectorText({ contactName: "משה", projectName: "הרצל 12", projectAddress: "חיפה", permitNumber: "2024-55", senderName: "T4" });
    expect(t).toContain("שלום משה,");
    expect(t).toContain("היתר מס' 2024-55");
  });
});
