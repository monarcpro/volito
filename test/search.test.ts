import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { StaticEmbedder, WordPiece, cosine, readSafetensors } from "../src/meaning.js";
import { MEANING_MODEL, installMeaningModel, meaningConsent, meaningModelDir, meaningModelInstalled, meaningStatus, searchCatalog, setMeaningConsent } from "../src/node/meaning-model.js";
import { library } from "../src/node/packs.js";
import { rankItems } from "../src/search.js";

const items = library().items;
const refs = (q: string, n = 5) => rankItems(items, q, { limit: n }).map((h) => h.item.ref);

describe("word match", () => {
  it("matches compound words both ways", () => {
    // The query splits into words the catalog uses as one word, or joins into one.
    expect(refs("count down", 8)).toContain("broadcast/countdown");
    expect(refs("lowerthird", 3)).toContain("essentials/lower-third");
    // Two words next to each other in a description are not one word.
    const hit = rankItems(items, "a number that counts up", { limit: 1 })[0]!;
    expect(hit.matched).toEqual(["number", "count"]);
  });
  it("still finds by relatives, plurals and rare words", () => {
    expect(refs("someone typing a question", 5)).toContain("product/notes-typing");
    expect(refs("notifications", 3)).toContain("social/notification");
    expect(rankItems(items, "the and of")).toEqual([]);
  });
});

/** A tokenizer and table small enough to read: four words and two pieces in 2-D. */
function tinyModel() {
  const vocab = { "[UNK]": 0, count: 1, "##down": 2, number: 3, up: 4, "!": 5, cafe: 6 };
  const tok = new WordPiece({ normalizer: { type: "BertNormalizer", lowercase: true, strip_accents: null }, model: { type: "WordPiece", vocab, unk_token: "[UNK]", continuing_subword_prefix: "##" } });
  // rows: [UNK], count, ##down, number, up, !, cafe
  const table = new Float32Array([9, 9, 1, 0, 0, 1, 1, 1, -1, 0, 0, 0, 0.5, 0.5]);
  return { tok, model: new StaticEmbedder(tok, table, 2) };
}

describe("meaning search's arithmetic", () => {
  it("splits words into the longest pieces, BERT's way", () => {
    const { tok } = tinyModel();
    expect(tok.encode("Countdown UP!")).toEqual([1, 2, 4, 5]);
    expect(tok.encode("Café")).toEqual([6]);
    expect(tok.encode("zzz count")).toEqual([0, 1]);
    expect(tok.words(tok.normalize("don't\tstop"))).toEqual(["don", "'", "t", "stop"]);
  });
  it("averages token vectors to length 1, leaving unknown tokens out", () => {
    const { model } = tinyModel();
    const v = model.embed("countdown");
    expect([...v].map((x) => Math.round(x * 1e4) / 1e4)).toEqual([0.7071, 0.7071]);
    expect([...model.embed("zzz countdown")]).toEqual([...v]);
    expect([...model.embed("zzz")]).toEqual([0, 0]);
    expect(cosine(model.embed("count"), model.embed("up"))).toBeCloseTo(-1);
    expect(cosine(model.embed("count"), model.embed("number"))).toBeCloseTo(Math.SQRT1_2);
  });
  it("reads F32 and F16 tables from .safetensors", () => {
    const file = (dtype: "F32" | "F16", values: number[]) => {
      const header = new TextEncoder().encode(JSON.stringify({ embeddings: { dtype, shape: [2, 2], data_offsets: [0, values.length * (dtype === "F32" ? 4 : 2)] } }));
      const bytes = new Uint8Array(8 + header.length + values.length * 4);
      const view = new DataView(bytes.buffer);
      view.setBigUint64(0, BigInt(header.length), true);
      bytes.set(header, 8);
      values.forEach((x, i) => (dtype === "F32" ? view.setFloat32(8 + header.length + i * 4, x, true) : view.setUint16(8 + header.length + i * 2, x, true)));
      return bytes;
    };
    expect(readSafetensors(file("F32", [1, 2, 3, 4]))).toMatchObject({ rows: 2, dims: 2, table: new Float32Array([1, 2, 3, 4]) });
    // 1.0, -2.0, 0.5, 65504 in half precision.
    expect([...readSafetensors(file("F16", [0x3c00, 0xc000, 0x3800, 0x7bff])).table]).toEqual([1, -2, 0.5, 65504]);
  });
});

describe("meaning search on this machine", () => {
  let home: string;
  const before = process.env.VOLITO_HOME;
  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), "volito-home-"));
    process.env.VOLITO_HOME = home;
  });
  afterEach(() => {
    rmSync(home, { recursive: true, force: true });
    if (before === undefined) delete process.env.VOLITO_HOME;
    else process.env.VOLITO_HOME = before;
  });
  it("is word match until the model is here, and says so when asked for meaning", () => {
    expect(meaningStatus()).toMatchObject({ installed: false, consent: undefined, bytes: 30_920_426 });
    expect(searchCatalog(items, "a number that counts up", { limit: 3 })).toMatchObject({ tier: "words" });
    const forced = searchCatalog(items, "a number that counts up", { limit: 3, tier: "on-device" });
    expect(forced.tier).toBe("words");
    expect(forced.note).toMatch(/not on this machine/);
  });
  it("remembers the person's answer", () => {
    expect(meaningConsent()).toBeUndefined();
    setMeaningConsent("no");
    expect(meaningConsent()).toBe("no");
    setMeaningConsent("yes");
    expect(JSON.parse(readFileSync(join(home, "search.json"), "utf8"))).toMatchObject({ meaning: "yes" });
  });
  it("never keeps a download that does not match its pinned hash", async () => {
    const urls: string[] = [];
    const fake = (async (url: string) => {
      urls.push(url);
      return new Response(new Uint8Array([1, 2, 3]));
    }) as unknown as typeof fetch;
    await expect(installMeaningModel({ fetch: fake })).rejects.toThrow(/did not match its pinned SHA-256/);
    expect(urls[0]).toBe(`https://huggingface.co/minishlab/potion-base-8M/resolve/${MEANING_MODEL.revision}/model.safetensors`);
    expect(meaningModelInstalled()).toBe(false);
    expect(existsSync(meaningModelDir()) ? readdirSync(meaningModelDir()) : []).toEqual([]);
  });
});

// The real model, when this machine has it (VOLITO_TEST_MEANING_DIR, or one installed under VOLITO_HOME):
// the tokenizer and the vectors must match model2vec's own, and search must find by meaning.
const realDir = process.env.VOLITO_TEST_MEANING_DIR ?? (meaningModelInstalled() ? meaningModelDir() : "");
describe.skipIf(!realDir || !existsSync(join(realDir, "model.safetensors")))("the real model", () => {
  afterAll(() => undefined);
  it("tokenises and embeds exactly as model2vec does", () => {
    const tok = new WordPiece(JSON.parse(readFileSync(join(realDir, "tokenizer.json"), "utf8")));
    const { table, dims } = readSafetensors(new Uint8Array(readFileSync(join(realDir, "model.safetensors"))));
    const model = new StaticEmbedder(tok, table, dims);
    const ref = JSON.parse(readFileSync(join(__dirname, "fixtures", "meaning-reference.json"), "utf8")) as { rows: Array<{ text: string; ids: number[]; v: number[] }> };
    for (const r of ref.rows) {
      expect(tok.encode(r.text), r.text).toEqual(r.ids);
      const v = [...model.embed(r.text).slice(0, 8)];
      for (let i = 0; i < 8; i++) expect(v[i]!, r.text).toBeCloseTo(r.v[i]!, 5);
    }
  });
});
