/**
 * Meaning search's arithmetic, with nothing to install: a WordPiece tokenizer (the BERT one, read from a
 * tokenizer.json) and a static embedding model — a table with one vector per token, whose mean over a
 * text's tokens, scaled to length 1, is the text's vector. Texts that mean the same thing point the same
 * way, so "make it feel urgent" can find a countdown whose description never says urgent. No neural
 * network runs: embedding a text is a few table lookups, so every item in the catalog is embedded on
 * the spot, in milliseconds. Pure: Node reads the model's files (src/node/meaning-model.ts); a page could too.
 */

/** The parts of a Hugging Face tokenizer.json this reads. */
export interface TokenizerJson {
  normalizer?: { type?: string; lowercase?: boolean; strip_accents?: boolean | null; clean_text?: boolean; handle_chinese_chars?: boolean } | null;
  pre_tokenizer?: { type?: string } | null;
  model: { type: string; vocab: Record<string, number>; unk_token?: string; continuing_subword_prefix?: string; max_input_chars_per_word?: number };
}

const isCjk = (cp: number) =>
  (cp >= 0x4e00 && cp <= 0x9fff) || (cp >= 0x3400 && cp <= 0x4dbf) || (cp >= 0x20000 && cp <= 0x2a6df) || (cp >= 0x2a700 && cp <= 0x2b73f) || (cp >= 0x2b740 && cp <= 0x2b81f) || (cp >= 0x2b820 && cp <= 0x2ceaf) || (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0x2f800 && cp <= 0x2fa1f);

/** BERT's punctuation: ASCII symbols and Unicode punctuation. */
const isPunct = (ch: string) => {
  const cp = ch.codePointAt(0)!;
  if ((cp >= 33 && cp <= 47) || (cp >= 58 && cp <= 64) || (cp >= 91 && cp <= 96) || (cp >= 123 && cp <= 126)) return true;
  return /\p{P}/u.test(ch);
};

/** BERT's WordPiece: normalise, split on spaces and punctuation, then longest vocabulary pieces first. */
export class WordPiece {
  readonly vocab: Map<string, number>;
  readonly unkId: number | undefined;
  private readonly prefix: string;
  private readonly maxChars: number;
  private readonly lowercase: boolean;
  private readonly stripAccents: boolean;

  constructor(json: TokenizerJson) {
    if (json.model.type !== "WordPiece") throw new Error(`a ${json.model.type} tokenizer: only WordPiece is read`);
    this.vocab = new Map(Object.entries(json.model.vocab));
    this.unkId = json.model.unk_token ? this.vocab.get(json.model.unk_token) : undefined;
    this.prefix = json.model.continuing_subword_prefix ?? "##";
    this.maxChars = json.model.max_input_chars_per_word ?? 100;
    this.lowercase = json.normalizer?.lowercase ?? true;
    const sa = json.normalizer?.strip_accents;
    // Unset, accents follow lowercasing (as in BERT's tokenizer).
    this.stripAccents = sa === null || sa === undefined ? this.lowercase : sa;
  }

  /** The text as BERT's normaliser leaves it. */
  normalize(text: string): string {
    let out = "";
    for (const ch of text) {
      const cp = ch.codePointAt(0)!;
      if (cp === 0 || cp === 0xfffd || (/\p{Cc}|\p{Cf}/u.test(ch) && ch !== "\t" && ch !== "\n" && ch !== "\r")) continue;
      if (/\s/u.test(ch)) out += " ";
      else if (isCjk(cp)) out += ` ${ch} `;
      else out += ch;
    }
    if (this.stripAccents) out = out.normalize("NFD").replace(/\p{Mn}/gu, "");
    if (this.lowercase) out = out.toLowerCase();
    return out;
  }

  /** Words and punctuation marks, as BERT's pre-tokenizer splits them. */
  words(text: string): string[] {
    const out: string[] = [];
    for (const chunk of text.split(/\s+/)) {
      let word = "";
      for (const ch of chunk) {
        if (isPunct(ch)) {
          if (word) out.push(word);
          out.push(ch);
          word = "";
        } else word += ch;
      }
      if (word) out.push(word);
    }
    return out;
  }

  /** Token ids for a text, without special tokens. */
  encode(text: string): number[] {
    const ids: number[] = [];
    for (const word of this.words(this.normalize(text))) {
      const chars = [...word];
      if (chars.length > this.maxChars) {
        if (this.unkId !== undefined) ids.push(this.unkId);
        continue;
      }
      const pieces: number[] = [];
      let start = 0;
      let bad = false;
      while (start < chars.length) {
        let end = chars.length;
        let found: number | undefined;
        while (start < end) {
          const piece = (start > 0 ? this.prefix : "") + chars.slice(start, end).join("");
          const id = this.vocab.get(piece);
          if (id !== undefined) {
            found = id;
            break;
          }
          end--;
        }
        if (found === undefined) {
          bad = true;
          break;
        }
        pieces.push(found);
        start = end;
      }
      if (bad) {
        if (this.unkId !== undefined) ids.push(this.unkId);
      } else ids.push(...pieces);
    }
    return ids;
  }
}

/** A static embedding model: a vector per token; a text is the mean of its tokens' vectors, scaled to length 1. */
export class StaticEmbedder {
  constructor(
    readonly tokenizer: WordPiece,
    /** rows × dims, row-major. */
    readonly table: Float32Array,
    readonly dims: number,
  ) {
    if (table.length % dims !== 0) throw new Error("the embedding table is not a whole number of rows");
  }

  embed(text: string): Float32Array {
    const out = new Float32Array(this.dims);
    let n = 0;
    const rows = this.table.length / this.dims;
    for (const id of this.tokenizer.encode(text)) {
      // The unknown token says nothing about meaning: it is left out (as model2vec does).
      if (id === this.tokenizer.unkId || id >= rows) continue;
      const base = id * this.dims;
      for (let d = 0; d < this.dims; d++) out[d]! += this.table[base + d]!;
      n++;
    }
    if (!n) return out;
    let norm = 0;
    for (let d = 0; d < this.dims; d++) norm += out[d]! * out[d]!;
    norm = Math.sqrt(norm) || 1;
    for (let d = 0; d < this.dims; d++) out[d]! /= norm;
    return out;
  }
}

/** The cosine of two unit vectors (their dot product). */
export function cosine(a: Float32Array, b: Float32Array): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i]! * b[i]!;
  return s;
}

/** The one tensor of a .safetensors file (an F32 or F16 matrix), as floats. */
export function readSafetensors(bytes: Uint8Array, name = "embeddings"): { table: Float32Array; rows: number; dims: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const headerLength = Number(view.getBigUint64(0, true));
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + headerLength))) as Record<string, { dtype: string; shape: number[]; data_offsets: [number, number] }>;
  const t = header[name] ?? Object.entries(header).find(([k]) => k !== "__metadata__")?.[1];
  if (!t || t.shape.length !== 2) throw new Error(`no 2-D tensor "${name}" in the model file`);
  const [rows, dims] = t.shape as [number, number];
  const start = 8 + headerLength + t.data_offsets[0];
  const count = rows * dims;
  const table = new Float32Array(count);
  if (t.dtype === "F32") {
    for (let i = 0; i < count; i++) table[i] = view.getFloat32(start + i * 4, true);
  } else if (t.dtype === "F16") {
    for (let i = 0; i < count; i++) table[i] = half(view.getUint16(start + i * 2, true));
  } else throw new Error(`a ${t.dtype} model: only F32 and F16 are read`);
  return { table, rows, dims };
}

function half(h: number): number {
  const s = h & 0x8000 ? -1 : 1;
  const e = (h >> 10) & 0x1f;
  const f = h & 0x3ff;
  if (e === 0) return s * 2 ** -14 * (f / 1024);
  if (e === 31) return f ? Number.NaN : s * Number.POSITIVE_INFINITY;
  return s * 2 ** (e - 15) * (1 + f / 1024);
}
