import { describe, expect, it } from "vitest";
import { isAcceptedFileType, isInlineType, safeContentType, withExtension } from "@/lib/file-types";
import { fileNameFromResponse, isPublicHttpUrl, siteDomain } from "@/lib/net";
import { safeFileName } from "@/lib/storage";

describe("file types", () => {
  it("accepts forms and photos, not web pages or svg", () => {
    expect(isAcceptedFileType("application/pdf", "a.pdf")).toBe(true);
    expect(isAcceptedFileType("image/jpeg", "")).toBe(true);
    expect(isAcceptedFileType("text/html", "a.html")).toBe(false);
    expect(isAcceptedFileType("image/svg+xml", "a.svg")).toBe(false);
  });

  it("never trusts the declared type for serving", () => {
    expect(safeContentType("form.pdf", "text/html")).toBe("application/pdf");
    expect(safeContentType("x", "text/html")).toBe("application/octet-stream");
    expect(isInlineType("application/pdf")).toBe(true);
    expect(isInlineType("text/html")).toBe(false);
    expect(withExtension("תמונה", "image/jpeg")).toBe("תמונה.jpg");
    expect(withExtension("a.pdf", "image/jpeg")).toBe("a.pdf");
  });

  it("keeps Hebrew file names but drops paths and odd characters", () => {
    expect(safeFileName("../../etc/passwd")).toBe("passwd");
    expect(safeFileName("C:\\Users\\x\\טופס.pdf")).toBe("טופס.pdf");
    expect(safeFileName("טופס חתום (1).pdf")).toBe("טופס חתום (1).pdf");
    expect(safeFileName("a\u0000b<script>.pdf")).toBe("abscript.pdf");
    expect(safeFileName("..")).toBe("file");
    expect(safeFileName(`${"א".repeat(300)}.pdf`)).toHaveLength(150);
    expect(safeFileName(`${"א".repeat(300)}.pdf`).endsWith(".pdf")).toBe(true);
  });
});

describe("urls", () => {
  it("rejects private addresses", () => {
    expect(isPublicHttpUrl("https://www.haifa.muni.il/x.pdf")).toBe(true);
    expect(isPublicHttpUrl("http://localhost:3000/")).toBe(false);
    expect(isPublicHttpUrl("http://169.254.169.254/latest")).toBe(false);
    expect(isPublicHttpUrl("file:///etc/passwd")).toBe(false);
  });

  it("extracts the site domain", () => {
    expect(siteDomain("https://www.haifa.muni.il/Pages/x.aspx")).toBe("haifa.muni.il");
    expect(siteDomain("tel-aviv.gov.il")).toBe("tel-aviv.gov.il");
    expect(siteDomain("not a url")).toBeNull();
  });

  it("finds a file name for downloaded forms", () => {
    expect(fileNameFromResponse("https://x.il/files/form.pdf", null)).toBe("form.pdf");
    expect(fileNameFromResponse("https://x.il/get?id=3", "attachment; filename*=UTF-8''%D7%98%D7%95%D7%A4%D7%A1.pdf")).toBe("טופס.pdf");
    expect(fileNameFromResponse("https://x.il/get?id=3", null)).toBe("form.pdf");
  });
});
