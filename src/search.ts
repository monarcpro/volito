/**
 * Ranked search over the library: "a number that counts up", "someone typing a question", "logo at the end".
 * Words are matched against what an item says about itself (its id, name, tags and description), a word's relatives count for less than the word (stat finds
 * number, counter, metric), rare words weigh more than common ones, and the closest items come first.
 * Pure: the CLI, the MCP server and a browser gallery rank the same way, with nothing to download.
 */
import type { MotionItem } from "./pack.js";

/** Words that say nothing about a graphic. */
const STOP = new Set("a an and are as at be by for from i in into is it its me my of on or our so some that the their then this to up we with you your show shows showing make makes video graphic graphics animation animated motion want need like something thing".split(" "));

/**
 * Words that mean the same graphic. Each row is one idea; a query word finds items that say any word of its row.
 * Kept small and about motion graphics: the point is that a person's word reaches the library's word.
 */
const RELATED: string[][] = [
  ["stat", "number", "metric", "kpi", "figure", "count", "counter", "counts", "percent", "percentage", "revenue", "growth", "data"],
  ["chart", "graph", "bars", "bar", "line", "plot", "donut", "pie", "trend", "data", "analytics", "dashboard"],
  ["name", "nameplate", "lower-third", "lowerthird", "speaker", "title", "caption", "person", "guest", "host"],
  ["logo", "brand", "sting", "ident", "wordmark", "mark", "lockup", "reveal"],
  ["intro", "opener", "open", "opening", "hook", "start", "beginning", "title"],
  ["outro", "end", "ending", "close", "closer", "closing", "cta", "end-card", "endcard", "finish", "final"],
  ["cta", "button", "subscribe", "follow", "signup", "sign-up", "buy", "click", "press", "action", "link", "url", "download", "install"],
  ["quote", "testimonial", "review", "said", "customer", "rating", "stars", "social-proof", "trust"],
  ["type", "typing", "typed", "typewriter", "types", "keyboard", "prompt", "search", "input", "terminal", "command", "code"],
  ["phone", "mobile", "iphone", "android", "app", "screen", "device", "notification"],
  ["browser", "website", "site", "web", "window", "page", "url", "tab", "saas", "product", "ui", "interface", "dashboard"],
  ["cursor", "pointer", "mouse", "click", "drag", "select", "hover", "agent"],
  ["price", "pricing", "offer", "sale", "discount", "deal", "coupon", "promo", "launch"],
  ["map", "world", "globe", "country", "countries", "location", "place", "flight", "travel"],
  ["3d", "depth", "extrude", "extruded", "cube", "rotate", "spin", "perspective", "isometric", "tilt"],
  ["transition", "wipe", "cut", "between", "scene", "change", "swipe", "whip", "iris"],
  ["captions", "caption", "subtitles", "subtitle", "words", "lyrics", "transcript", "karaoke", "spoken"],
  ["social", "tweet", "post", "comment", "comments", "like", "likes", "follower", "followers", "instagram", "tiktok", "youtube", "chat", "message", "dm"],
  ["list", "steps", "checklist", "bullets", "features", "points", "agenda", "items", "recap", "summary"],
  ["countdown", "timer", "clock", "time", "deadline", "remaining"],
  ["compare", "comparison", "versus", "vs", "before", "after", "split", "old", "new", "them", "us"],
  ["background", "backdrop", "ground", "wallpaper", "loop", "pattern", "texture", "ambient"],
  ["highlight", "annotate", "annotation", "circle", "arrow", "underline", "mark", "point", "callout", "spotlight", "focus"],
  ["problem", "pain", "frustration", "mess", "chaos", "struggle", "before", "tired", "slow"],
  ["demo", "walkthrough", "tour", "how", "works", "working", "use", "using", "product"],
  ["fast", "quick", "speed", "instant", "seconds", "race", "faster"],
  ["team", "people", "users", "customers", "community", "members", "avatars", "partners", "integrations", "logos"],
  ["ai", "agent", "assistant", "model", "prompt", "generate", "generated", "chat", "copilot"],
  ["glitch", "distort", "noise", "grain", "neon", "glow", "blur", "chromatic", "effect", "filter"],
  ["camera", "zoom", "push", "pull", "pan", "dolly", "parallax", "move"],
  ["word", "words", "text", "kinetic", "typography", "headline", "letters", "phrase", "sentence", "copy"],
];

/** A word as it is compared: lowercase, and without the endings that do not change what it names. */
export function stem(word: string): string {
  let w = word.toLowerCase();
  if (w.length > 5 && w.endsWith("ing")) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith("ies")) w = `${w.slice(0, -3)}y`;
  else if (w.length > 4 && w.endsWith("ed")) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith("es") && !w.endsWith("ses")) w = w.slice(0, -1);
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) w = w.slice(0, -1);
  // "typing", "typed" and "type" are one word.
  if (w.length > 3 && w.endsWith("e")) w = w.slice(0, -1);
  return w;
}

/** Every word's relatives, both as compared. */
const RELATED_OF = new Map<string, Set<string>>();
for (const row of RELATED) {
  const stems = [...new Set(row.map(stem))];
  for (const w of stems) for (const o of stems) if (o !== w) (RELATED_OF.get(w) ?? RELATED_OF.set(w, new Set()).get(w)!).add(o);
}

/** The words of a text that say something, as they are compared. Hyphenated names count whole and in parts. */
export function searchWords(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.toLowerCase().split(/[^a-z0-9%+-]+/)) {
    const w = raw.replace(/^-+|-+$/g, "");
    if (!w || STOP.has(w)) continue;
    out.push(stem(w));
    if (w.includes("-")) for (const part of w.split("-")) if (part && !STOP.has(part)) out.push(stem(part));
  }
  return out;
}

interface Field {
  words: Set<string>;
  /** Compound forms: two of its words joined ("count down" → countdown), and its compound words split. */
  joined: Set<string>;
  weight: number;
}

interface Indexed<T> {
  item: T;
  fields: Field[];
  all: Set<string>;
}

/** What an item says about itself, heaviest first. */
function fieldsOf(item: MotionItem): Field[] {
  const f = (text: string | undefined, weight: number): Field => {
    const list = searchWords(text ?? "");
    const joined = new Set<string>();
    // Neighbours joined: an item that says "count down" answers "countdown", one that says "lower third" answers "lowerthird".
    for (let i = 0; i + 1 < list.length; i++) if (list[i]!.length >= 2 && list[i + 1]!.length >= 2) joined.add(stem(`${list[i]}${list[i + 1]}`));
    return { words: new Set(list), joined, weight };
  };
  return [
    f(item.id, 5),
    f(item.name, 4),
    f((item.tags ?? []).join(" "), 3),
    f(`${item.category} ${item.pack}`, 2),
    f(item.description, 1.5),
    f(Object.keys(item.props).join(" "), 0.6),
  ];
}

export interface SearchHit<T = MotionItem> {
  item: T;
  /** Higher is closer; only comparable within one search. */
  score: number;
  /** The query's words the item answered. */
  matched: string[];
}

/** How well one word is found in one field: the word itself, a word that starts with it, or one it is part of. */
function wordInField(word: string, field: Field): number {
  if (field.words.has(word)) return 1;
  if (field.joined.has(word)) return 0.9;
  if (word.length < 3) return 0;
  let best = 0;
  for (const w of field.words) {
    if (w.startsWith(word) || word.startsWith(w)) best = Math.max(best, w.length >= 3 ? 0.6 : 0);
    else if (w.length > 4 && word.length > 4 && (w.includes(word) || word.includes(w))) best = Math.max(best, 0.35);
  }
  return best;
}

/**
 * The query's words with compounds worked out both ways, against the words the catalog uses: two neighbours the
 * catalog writes as one ("count down" → countdown) become that word, and a word the catalog does not have that
 * splits into two it does ("lowerthird" → lower third) becomes those two.
 */
function compounds(words: string[], vocabulary: Set<string>): string[] {
  const out: string[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i]!;
    const next = words[i + 1];
    const joined = next ? stem(`${w}${next}`) : "";
    if (joined && vocabulary.has(joined)) {
      out.push(joined);
      i++;
      continue;
    }
    let split: [string, string] | undefined;
    if (!vocabulary.has(w) && w.length >= 6)
      for (let k = 3; k <= w.length - 3 && !split; k++) {
        const a = stem(w.slice(0, k));
        const b = stem(w.slice(k));
        if (vocabulary.has(a) && vocabulary.has(b)) split = [a, b];
      }
    out.push(...(split ?? [w]));
  }
  return out;
}

/**
 * The items closest to a query, best first. An item is a hit when it answers at least one of the query's
 * words (itself or through a related word); items answering more of them, in heavier fields, with rarer
 * words, rank higher. An empty query returns nothing.
 */
export function rankItems<T extends MotionItem>(items: readonly T[], query: string, opts: { limit?: number } = {}): SearchHit<T>[] {
  const asked = searchWords(query);
  if (!asked.length) return [];
  const index: Indexed<T>[] = items.map((item) => {
    const fields = fieldsOf(item);
    const all = new Set<string>();
    for (const f of fields) for (const w of f.words) all.add(w);
    return { item, fields, all };
  });
  // The words items use, each as one word (not neighbours joined: "number count" in a description is two words).
  const vocabulary = new Set<string>();
  for (const e of index) for (const w of e.all) vocabulary.add(w);
  const words = [...new Set(compounds(asked, vocabulary))];
  // Rare words tell items apart: weigh each query word by how few items say it.
  const idf = new Map<string, number>();
  for (const w of words) {
    let df = 0;
    for (const e of index) if (e.all.has(w)) df++;
    idf.set(w, Math.log(1 + index.length / (1 + df)));
  }
  const hits: SearchHit<T>[] = [];
  index.forEach((e, order) => {
    let score = 0;
    const matched: string[] = [];
    for (const w of words) {
      let best = 0;
      for (const f of e.fields) {
        if (!f.words.size) continue;
        let m = wordInField(w, f);
        if (m < 1) for (const rel of RELATED_OF.get(w) ?? []) if (f.words.has(rel)) m = Math.max(m, 0.5);
        best = Math.max(best, m * f.weight);
      }
      if (best > 0) {
        matched.push(w);
        score += best * (idf.get(w) ?? 1);
      }
    }
    if (!matched.length) return;
    // An item that answers every word beats one that answers some of them loudly.
    score *= 0.5 + 0.5 * (matched.length / words.length);
    hits.push({ item: e.item, score: score - order * 1e-6, matched });
  });
  hits.sort((a, b) => b.score - a.score);
  return opts.limit ? hits.slice(0, opts.limit) : hits;
}
