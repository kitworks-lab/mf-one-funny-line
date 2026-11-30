import { createHash } from "node:crypto";

export interface LineValidation {
  readonly text: string;
  readonly characters: number;
  readonly bytes: number;
  readonly sha256: string;
}

export function validateLine(text: string): LineValidation {
  if (typeof text !== "string") {
    throw new TypeError("line must be a string");
  }

  const encoded = new TextEncoder().encode(text);
  const decoded = new TextDecoder("utf-8", { fatal: true }).decode(encoded);
  if (decoded !== text) {
    throw new Error("line must contain valid Unicode scalar values");
  }

  const characters = Array.from(text).length;
  if (characters < 1 || characters > 200) {
    throw new Error("line must contain 1 to 200 Unicode code points");
  }
  if (text.trim().length === 0) {
    throw new Error("line must not be whitespace-only");
  }
  if (/[\p{Cc}\u2028\u2029]/u.test(text)) {
    throw new Error("line must be a single line without control characters");
  }

  return {
    text,
    characters,
    bytes: encoded.byteLength,
    sha256: createHash("sha256").update(encoded).digest("hex"),
  };
}
