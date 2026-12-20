// Encoding check of the card source, without dependencies.
// Run with:  node tests/check-encoding.mjs [file ...]   (default: dist/hydration-card.js)
// Also run by `npm test` (tests/card.test.mjs) and by the Validate workflow.
//
// The file must be valid UTF-8 without BOM, with LF line endings, and must not
// contain, as real characters, bidirectional controls ("Trojan Source"),
// zero-width characters, C0/C1 controls other than \n and \t, or non-standard
// spaces. Write those as \uXXXX escapes, with a comment that says what they are.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const NAMES = {
  0x00a0: "NO-BREAK SPACE", 0x00ad: "SOFT HYPHEN", 0x1680: "OGHAM SPACE MARK", 0x180e: "MONGOLIAN VOWEL SEPARATOR",
  0x2000: "EN QUAD", 0x2001: "EM QUAD", 0x2002: "EN SPACE", 0x2003: "EM SPACE", 0x2004: "THREE-PER-EM SPACE",
  0x2005: "FOUR-PER-EM SPACE", 0x2006: "SIX-PER-EM SPACE", 0x2007: "FIGURE SPACE", 0x2008: "PUNCTUATION SPACE",
  0x2009: "THIN SPACE", 0x200a: "HAIR SPACE", 0x200b: "ZERO WIDTH SPACE", 0x200c: "ZERO WIDTH NON-JOINER",
  0x200d: "ZERO WIDTH JOINER", 0x200e: "LEFT-TO-RIGHT MARK", 0x200f: "RIGHT-TO-LEFT MARK",
  0x2028: "LINE SEPARATOR", 0x2029: "PARAGRAPH SEPARATOR", 0x202a: "LEFT-TO-RIGHT EMBEDDING",
  0x202b: "RIGHT-TO-LEFT EMBEDDING", 0x202c: "POP DIRECTIONAL FORMATTING", 0x202d: "LEFT-TO-RIGHT OVERRIDE",
  0x202e: "RIGHT-TO-LEFT OVERRIDE", 0x202f: "NARROW NO-BREAK SPACE", 0x205f: "MEDIUM MATHEMATICAL SPACE",
  0x2060: "WORD JOINER", 0x2066: "LEFT-TO-RIGHT ISOLATE", 0x2067: "RIGHT-TO-LEFT ISOLATE",
  0x2068: "FIRST STRONG ISOLATE", 0x2069: "POP DIRECTIONAL ISOLATE", 0x3000: "IDEOGRAPHIC SPACE",
  0xfeff: "ZERO WIDTH NO-BREAK SPACE (BOM)", 0x0d: "CARRIAGE RETURN", 0x7f: "DELETE"
};

/* Characters that must not appear as real characters. */
function forbidden(cp) {
  if (cp === 0x0a || cp === 0x09) return false;
  if (cp < 0x20 || (cp >= 0x7f && cp <= 0x9f)) return true; /* C0, DEL, C1 */
  if (cp === 0x00a0 || cp === 0x00ad || cp === 0x1680 || cp === 0x180e) return true;
  if (cp >= 0x2000 && cp <= 0x200f) return true; /* special spaces, zero width, LRM/RLM */
  if (cp >= 0x2028 && cp <= 0x202f) return true; /* separators, bidi embeddings, narrow nbsp */
  if (cp >= 0x205f && cp <= 0x206f) return true; /* math space, word joiner, bidi isolates */
  if (cp === 0x3000 || cp === 0xfeff) return true;
  return false;
}

function code(cp) {
  return "U+" + cp.toString(16).toUpperCase().padStart(4, "0");
}

function describe(cp) {
  if (NAMES[cp]) return NAMES[cp];
  if (cp < 0x20) return "CONTROL CHARACTER";
  if (cp >= 0x80 && cp <= 0x9f) return "C1 CONTROL CHARACTER";
  return "FORBIDDEN CHARACTER";
}

/* Index of the first byte that is not valid UTF-8 (overlong forms and
   surrogates included), -1 when the bytes are valid. */
function firstInvalidUtf8(b) {
  let i = 0;
  while (i < b.length) {
    const c = b[i];
    let n, lo = 0x80, hi = 0xbf;
    if (c < 0x80) { i += 1; continue; }
    if (c >= 0xc2 && c <= 0xdf) n = 1;
    else if (c >= 0xe0 && c <= 0xef) { n = 2; if (c === 0xe0) lo = 0xa0; if (c === 0xed) hi = 0x9f; }
    else if (c >= 0xf0 && c <= 0xf4) { n = 3; if (c === 0xf0) lo = 0x90; if (c === 0xf4) hi = 0x8f; }
    else return i;
    for (let k = 1; k <= n; k++) {
      const d = b[i + k];
      if (d === undefined || d < (k === 1 ? lo : 0x80) || d > (k === 1 ? hi : 0xbf)) return i;
    }
    i += n + 1;
  }
  return -1;
}

/* Problems of a file's bytes (Buffer/Uint8Array) or text (string), as
   "line L, col C: U+XXXX NAME" strings. Columns count characters from 1. */
export function checkText(input) {
  const errors = [];
  let text;
  if (typeof input === "string") {
    text = input;
  } else {
    const bad = firstInvalidUtf8(input);
    if (bad >= 0) {
      let line = 1;
      for (let i = 0; i < bad; i++) if (input[i] === 0x0a) line += 1;
      return ["line " + line + ", byte " + (bad + 1) + ": invalid UTF-8 byte 0x" + input[bad].toString(16).toUpperCase().padStart(2, "0")];
    }
    text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(input);
  }
  let line = 1, col = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    col += 1;
    if (cp === 0x0d) {
      errors.push("line " + line + ", col " + col + ": " + code(cp) + " " + describe(cp) + " (use LF line endings)");
    } else if (forbidden(cp)) {
      errors.push("line " + line + ", col " + col + ": " + code(cp) + " " + describe(cp));
    }
    if (cp === 0x0a) {
      line += 1;
      col = 0;
    }
  }
  return errors;
}

/* Checks files; returns the problems prefixed with the file name. */
export function checkFiles(files) {
  const out = [];
  for (const f of files) for (const e of checkText(readFileSync(f))) out.push(f + ": " + e);
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const files = process.argv.length > 2 ? process.argv.slice(2)
    : [fileURLToPath(new URL("../dist/hydration-card.js", import.meta.url))];
  const errors = checkFiles(files);
  for (const e of errors) console.error(e);
  if (errors.length) {
    console.error(errors.length + " encoding problem(s). Write invisible or special characters as \\uXXXX escapes.");
    process.exit(1);
  }
  console.log("encoding ok: " + files.length + " file(s), UTF-8 without BOM, LF, no invisible characters");
}
