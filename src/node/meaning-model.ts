/**
 * Meaning search on this machine: the model's files, the one-time download (only ever after a yes), and the
 * search that uses them. The model is potion-base-8M (MIT), a static embedding model: a 30 MB table of word
 * piece vectors and its tokenizer, pinned to one revision and checked against SHA-256 hashes, so a partial or
 * altered download is never used. Queries never leave the machine: the only network traffic is the
 * download itself, which carries no query.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { StaticEmbedder, type TokenizerJson, WordPiece, cosine, readSafetensors } from "../meaning.js";
import type { MotionItem } from "../pack.js";
import { type SearchHit, rankItems, searchWords } from "../search.js";

export const MEANING_MODEL = {
  name: "potion-base-8M",
  repo: "minishlab/potion-base-8M",
  /** Pinned: the vectors only mean what they mean with these exact weights. */
  revision: "bf8b056651a2c21b8d2565580b8569da283cab23",
  license: "MIT",
  dims: 256,
  files: [
    { name: "model.safetensors", bytes: 30_236_760, sha256: "f65d0f325faadc1e121c319e2faa41170d3fa07d8c89abd48ca5358d9a223de2" },
    { name: "tokenizer.json", bytes: 683_666, sha256: "e67e803f624fb4d67dea1c730d06e1067e1b14d830e2c2202569e3ef0f70bb50" },
  ],
} as const;

/** The total download, in bytes. */
export const MEANING_MODEL_BYTES = MEANING_MODEL.files.reduce((a, f) => a + f.bytes, 0);

/** Where Volito keeps what it downloads and remembers: VOLITO_HOME, or ~/.volito. */
export function volitoHome(): string {
  return process.env.VOLITO_HOME?.trim() || join(homedir(), ".volito");
}

export function meaningModelDir(): string {
  return join(volitoHome(), "models", `${MEANING_MODEL.name}@${MEANING_MODEL.revision.slice(0, 12)}`);
}

const consentFile = () => join(volitoHome(), "search.json");

/** The person's answer to "download the model?": yes, no, or not asked yet. */
export function meaningConsent(): "yes" | "no" | undefined {
  try {
    const v = (JSON.parse(readFileSync(consentFile(), "utf8")) as { meaning?: unknown }).meaning;
    return v === "yes" || v === "no" ? v : undefined;
  } catch {
    return undefined;
  }
}

export function setMeaningConsent(answer: "yes" | "no"): void {
  mkdirSync(volitoHome(), { recursive: true });
  writeFileSync(consentFile(), `${JSON.stringify({ meaning: answer, at: new Date().toISOString() }, null, 2)}\n`);
}

/** Whether the model is on this machine, checked: both files there, the right size, hashes verified when they arrived. */
export function meaningModelInstalled(): boolean {
  const dir = meaningModelDir();
  try {
    const verified = JSON.parse(readFileSync(join(dir, "verified.json"), "utf8")) as Record<string, string>;
    return MEANING_MODEL.files.every((f) => verified[f.name] === f.sha256 && existsSync(join(dir, f.name)) && statSync(join(dir, f.name)).size === f.bytes);
  } catch {
    return false;
  }
}

export interface MeaningStatus {
  installed: boolean;
  consent: "yes" | "no" | undefined;
  dir: string;
  model: string;
  bytes: number;
}

export function meaningStatus(): MeaningStatus {
  return { installed: meaningModelInstalled(), consent: meaningConsent(), dir: meaningModelDir(), model: `${MEANING_MODEL.repo}@${MEANING_MODEL.revision}`, bytes: MEANING_MODEL_BYTES };
}

/**
 * Download the model (call it only after the person said yes): each file from huggingface.co at the pinned
 * revision, written beside its final name, checked against its SHA-256 and only then moved into place.
 * A file that does not match is deleted and the call throws; nothing half-written is ever used.
 */
export async function installMeaningModel(opts: { fetch?: typeof fetch; onProgress?: (done: number, total: number) => void } = {}): Promise<void> {
  const get = opts.fetch ?? fetch;
  const dir = meaningModelDir();
  mkdirSync(dir, { recursive: true });
  let done = 0;
  const verified: Record<string, string> = {};
  for (const f of MEANING_MODEL.files) {
    const final = join(dir, f.name);
    const part = `${final}.part`;
    const url = `https://huggingface.co/${MEANING_MODEL.repo}/resolve/${MEANING_MODEL.revision}/${f.name}`;
    const res = await get(url);
    if (!res.ok || !res.body) throw new Error(`${f.name}: ${res.status} from ${url}`);
    const hash = createHash("sha256");
    const chunks: Uint8Array[] = [];
    let got = 0;
    const reader = res.body.getReader();
    for (;;) {
      const { value, done: end } = await reader.read();
      if (end) break;
      hash.update(value);
      chunks.push(value);
      got += value.length;
      opts.onProgress?.(done + got, MEANING_MODEL_BYTES);
    }
    const sha = hash.digest("hex");
    if (sha !== f.sha256 || got !== f.bytes) {
      rmSync(part, { force: true });
      throw new Error(`${f.name} did not match its pinned SHA-256 (${got} bytes, ${sha.slice(0, 12)}…): not used`);
    }
    writeFileSync(part, Buffer.concat(chunks));
    renameSync(part, final);
    verified[f.name] = sha;
    done += got;
  }
  writeFileSync(join(dir, "verified.json"), `${JSON.stringify(verified, null, 2)}\n`);
  loaded = undefined;
}

/** Remove the model from this machine (the consent answer stays). */
export function removeMeaningModel(): void {
  rmSync(meaningModelDir(), { recursive: true, force: true });
  loaded = undefined;
}

let loaded: StaticEmbedder | undefined;

/** The model, read once; undefined when it is not on this machine. */
export function loadMeaningModel(): StaticEmbedder | undefined {
  if (loaded) return loaded;
  if (!meaningModelInstalled()) return undefined;
  const dir = meaningModelDir();
  const tokenizer = new WordPiece(JSON.parse(readFileSync(join(dir, "tokenizer.json"), "utf8")) as TokenizerJson);
  const { table, dims } = readSafetensors(new Uint8Array(readFileSync(join(dir, "model.safetensors"))));
  loaded = new StaticEmbedder(tokenizer, table, dims);
  return loaded;
}

export type SearchTier = "words" | "on-device";

export interface CatalogSearch<T> {
  /** Which search ran. */
  tier: SearchTier;
  hits: Array<SearchHit<T>>;
  /** On-device: how close the first result is (cosine, 0–1). */
  topScore?: number;
  /** Why it fell back to word match, when it did. */
  note?: string;
}

/** What an item is embedded from: what it is called, what it does, its tags and kind. */
export function meaningText(item: Pick<MotionItem, "name" | "description" | "tags" | "category">): string {
  return `${item.name}. ${item.description} ${(item.tags ?? []).join(", ")}. ${item.category}`;
}

const vectors = new Map<string, Float32Array>();

/**
 * Search the catalog. "auto" (the default) searches by meaning when the model is on this machine and by words
 * when it is not; "on-device" falls back to words (with a note) when the model is missing; it never downloads.
 * By meaning, items are ranked by how closely their text points the query's way, nudged up when they also say
 * the query's words, so exact names stay on top.
 */
export function searchCatalog<T extends MotionItem>(items: readonly T[], query: string, opts: { limit?: number; tier?: "auto" | SearchTier } = {}): CatalogSearch<T> {
  const limit = opts.limit ?? 12;
  const want = opts.tier ?? "auto";
  const words = (note?: string): CatalogSearch<T> => ({ tier: "words", hits: rankItems(items, query, { limit }), ...(note ? { note } : {}) });
  if (want === "words") return words();
  let model: StaticEmbedder | undefined;
  try {
    model = loadMeaningModel();
  } catch (e) {
    return words(`meaning search could not start (${(e as Error).message}), so this is word match`);
  }
  if (!model) return words(want === "on-device" ? "the meaning model is not on this machine, so this is word match" : undefined);
  if (!searchWords(query).length && !query.trim()) return { tier: "on-device", hits: [] };
  const q = model.embed(query);
  // Word matches, scaled 0–1, lift items that also say the query's words.
  const byWords = new Map<string, { score: number; matched: string[] }>();
  const wordHits = rankItems(items, query);
  const best = wordHits[0]?.score ?? 0;
  for (const h of wordHits) byWords.set(h.item.ref, { score: best > 0 ? h.score / best : 0, matched: h.matched });
  const hits = items.map((item, order) => {
    const text = meaningText(item);
    const key = `${item.ref}\n${text}`;
    let v = vectors.get(key);
    if (!v) {
      v = model!.embed(text);
      vectors.set(key, v);
    }
    const sim = cosine(q, v);
    const w = byWords.get(item.ref);
    return { item, score: sim + 0.25 * (w?.score ?? 0) - order * 1e-9, matched: w?.matched ?? [], sim };
  });
  hits.sort((a, b) => b.score - a.score);
  const top = hits.slice(0, limit);
  return { tier: "on-device", hits: top.map(({ sim: _s, ...h }) => h), topScore: Math.round((top[0]?.sim ?? 0) * 1000) / 1000 };
}
