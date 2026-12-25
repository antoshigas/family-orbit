import { describe, expect, it } from "vitest";
import { contentDisposition, uniqueFileName } from "@/server/file-names";

describe("uniqueFileName", () => {
  it("numbers files with the same name", () => {
    expect(uniqueFileName("scan.pdf", [])).toBe("scan.pdf");
    expect(uniqueFileName("scan.pdf", ["scan.pdf", "scan (2).pdf"])).toBe("scan (3).pdf");
    expect(uniqueFileName("notes", ["notes"])).toBe("notes (2)");
  });

  it("shortens long names and keeps the extension", () => {
    const name = uniqueFileName(`${"x".repeat(300)}.pdf`, []);
    expect(name).toHaveLength(120);
    expect(name.endsWith(".pdf")).toBe(true);
  });
});

describe("contentDisposition", () => {
  it("cannot be broken by quotes, line breaks or other alphabets", () => {
    const header = contentDisposition('Приказ "1"\r\n.pdf');
    expect(header).toMatch(/^attachment; filename="[\x20-\x7e]*"; filename\*=UTF-8''[\w%.~-]+$/);
    expect(header.match(/"/g)).toHaveLength(2);
    expect(decodeURIComponent(header.split("''")[1] ?? "")).toBe('Приказ "1"\r\n.pdf');
  });
});
