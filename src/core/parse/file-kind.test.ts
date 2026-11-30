import { readFileSync } from "node:fs";
import { zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { wrongFileMessage } from "./file-kind";
import { intakeFiles } from "./intake";
import { parseExport } from "./index";

const fixture = (name: string) =>
  new Uint8Array(readFileSync(new URL(`../fixtures/${name}`, import.meta.url)));

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00]);
const pdf = new TextEncoder().encode("%PDF-1.7 not a real document");
const html = new TextEncoder().encode("<!doctype html><html><body>Export</body></html>");
const docx = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);

describe("wrong file types", () => {
  it("says when a file is empty", () => {
    expect(wrongFileMessage("usage.csv", new Uint8Array())).toMatch(/empty/i);
    expect(parseExport("usage.csv", new Uint8Array()).events).toEqual([]);
  });

  it("says when the file is a picture, even if the name looks like json", () => {
    expect(parseExport("screenshot.png", png).issues[0]?.message).toMatch(/picture/i);
    expect(parseExport("conversations.json", png).issues[0]?.message).toMatch(/picture/i);
    expect(parseExport("photo.jpg", jpeg).issues[0]?.message).toMatch(/picture/i);
  });

  it("says when the file is a pdf, a web page, a document, or a spreadsheet", () => {
    expect(parseExport("receipt.pdf", pdf).issues[0]?.message).toMatch(/PDF/);
    expect(parseExport("saved.html", html).issues[0]?.message).toMatch(/web page/i);
    expect(parseExport("notes.docx", docx).issues[0]?.message).toMatch(/document/i);
    expect(parseExport("usage.xlsx", docx).issues[0]?.message).toMatch(/CSV/);
  });

  it("says when the file is a video or an unknown type", () => {
    const mp4 = new Uint8Array([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70]);
    expect(parseExport("clip.mp4", mp4).issues[0]?.message).toMatch(/video or audio/i);
    expect(
      parseExport("installer.exe", new Uint8Array([0x4d, 0x5a, 0x00, 0x00])).issues[0]?.message,
    ).toMatch(/doesn't read \.exe/i);
  });

  it("leaves real exports for the parser", () => {
    expect(wrongFileMessage("usage.csv", fixture("cursor.csv"))).toBeNull();
    expect(wrongFileMessage("conversations.json", fixture("chatgpt.json"))).toBeNull();
    expect(wrongFileMessage("session.jsonl", fixture("claude-code.jsonl"))).toBeNull();
    const zipped = zipSync({ "conversations.json": fixture("chatgpt.json") });
    expect(wrongFileMessage("chatgpt-export.zip", zipped)).toBeNull();
    expect(parseExport("usage.csv", fixture("cursor.csv")).events.length).toBeGreaterThan(0);
  });

  it("keeps a good file when another file is the wrong type", () => {
    const intake = intakeFiles([
      { name: "screenshot.png", bytes: png },
      { name: "usage.csv", bytes: fixture("cursor.csv") },
    ]);
    expect(intake.chips.map((chip) => chip.source)).toEqual(["cursor"]);
    expect(intake.issues.map((issue) => issue.file)).toEqual(["screenshot.png"]);
    expect(intake.issues[0]?.message).toMatch(/picture/i);
  });

  it("leaves a plain text file and an unknown JSON file to the export parser", () => {
    const notes = parseExport("notes.txt", new TextEncoder().encode("remember to buy milk"));
    expect(notes.events).toEqual([]);
    expect(notes.issues[0]?.message).toMatch(/not a file we can read/i);
    const unknown = parseExport("notes.json", fixture("bad.json"));
    expect(unknown.issues[0]?.message).toMatch(/could not tell what this is/i);
  });
});
