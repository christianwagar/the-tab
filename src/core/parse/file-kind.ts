/**
 * Plain-language note when a dropped file is clearly the wrong kind.
 * Returns null when the parser should try to read it as an export.
 * Bytes stay here. Nothing in this file sends a request.
 */

const IMAGE_EXT = new Set([
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "heic",
  "heif",
  "bmp",
  "tif",
  "tiff",
  "svg",
  "ico",
  "avif",
]);

const DOC_EXT = new Set(["doc", "docx", "rtf", "odt", "pages", "ppt", "pptx", "key", "pdf"]);

const SHEET_EXT = new Set(["xls", "xlsx", "ods", "numbers", "tsv"]);

const MEDIA_EXT = new Set([
  "mp4",
  "mov",
  "m4v",
  "webm",
  "mkv",
  "avi",
  "mp3",
  "wav",
  "m4a",
  "aac",
  "flac",
]);

const EXPORT_EXT = new Set(["zip", "json", "jsonl", "csv", "txt"]);

const EXPORT_HINT = "Drop a ChatGPT or Claude ZIP, a Cursor CSV, or a Claude Code .jsonl file.";

export function wrongFileMessage(fileName: string, bytes: Uint8Array): string | null {
  if (bytes.length === 0) {
    return `That file is empty. ${EXPORT_HINT}`;
  }

  const ext = extension(fileName);
  const zipped = isZip(bytes);

  if (isImage(bytes) || (IMAGE_EXT.has(ext) && !zipped)) {
    return `That looks like a picture. The Tab reads export files, not screenshots. ${EXPORT_HINT}`;
  }
  if (isPdf(bytes) || ext === "pdf") {
    return `That's a PDF. The Tab can't read PDFs. Use the export ZIP or the usage CSV instead.`;
  }
  if (isMedia(bytes) || MEDIA_EXT.has(ext)) {
    return `That's a video or audio file. Drop an export instead: a ZIP, a CSV, or a .jsonl file.`;
  }
  if (looksLikeHtml(bytes) || ext === "html" || ext === "htm") {
    return `That's a web page, not an export. Download the ZIP or CSV, then drop that file.`;
  }
  if (SHEET_EXT.has(ext)) {
    return `That's a spreadsheet. Cursor's export is a CSV. On the usage page, press Export CSV, then drop that file.`;
  }
  if (DOC_EXT.has(ext)) {
    return `That's a document. The Tab reads a ChatGPT or Claude ZIP, a Cursor CSV, or a Claude Code .jsonl file.`;
  }
  if (zipped || ext === "zip") return null;
  if (EXPORT_EXT.has(ext) || looksLikeExportText(bytes)) return null;
  if (ext) {
    return `The Tab doesn't read .${ext} files. ${EXPORT_HINT}`;
  }
  if (isBinary(bytes)) {
    return `The Tab doesn't know that file. ${EXPORT_HINT}`;
  }
  return null;
}

function extension(fileName: string): string {
  const base = fileName.split(/[/\\]/).pop() ?? fileName;
  const dot = base.lastIndexOf(".");
  if (dot < 0 || dot === base.length - 1) return "";
  return base.slice(dot + 1).toLowerCase();
}

function isZip(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07)
  );
}

function isImage(bytes: Uint8Array): boolean {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47])) return true;
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return true;
  if (startsWith(bytes, [0x47, 0x49, 0x46, 0x38])) return true;
  if (bytes.length >= 12 && startsWith(bytes, [0x52, 0x49, 0x46, 0x46])) {
    return bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  }
  return false;
}

function isPdf(bytes: Uint8Array): boolean {
  return startsWith(bytes, [0x25, 0x50, 0x44, 0x46]);
}

function isMedia(bytes: Uint8Array): boolean {
  if (
    bytes.length >= 8 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    return true;
  }
  return startsWith(bytes, [0x49, 0x44, 0x33]);
}

function looksLikeHtml(bytes: Uint8Array): boolean {
  const head = decodeHead(bytes, 80).trim().toLowerCase();
  return (
    head.startsWith("<!doctype html") ||
    head.startsWith("<html") ||
    head.startsWith("<head") ||
    head.startsWith("<body")
  );
}

function looksLikeExportText(bytes: Uint8Array): boolean {
  const head = decodeHead(bytes, 200).trim();
  return head.startsWith("{") || head.startsWith("[");
}

function isBinary(bytes: Uint8Array): boolean {
  const n = Math.min(bytes.length, 512);
  for (let i = 0; i < n; i += 1) {
    if (bytes[i] === 0) return true;
  }
  return false;
}

function startsWith(bytes: Uint8Array, sig: number[]): boolean {
  if (bytes.length < sig.length) return false;
  return sig.every((byte, index) => bytes[index] === byte);
}

function decodeHead(bytes: Uint8Array, count: number): string {
  return new TextDecoder("utf-8", { fatal: false }).decode(
    bytes.subarray(0, Math.min(count, bytes.length)),
  );
}
