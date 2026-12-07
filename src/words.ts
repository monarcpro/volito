/**
 * Transcripts as Volito reads them, with no file system: the browser player uses this for films, Node for specs,
 * films and the MCP server.
 */
import type { GraphicWord } from "./engine.js";

const num = (v: unknown): number => (typeof v === "number" ? v : Number.parseFloat(String(v)));

/**
 * Words with times from the transcript shapes people have: [{w, s, e}], [{word|text, start, end}],
 * Whisper's {segments: [{words: […]}]}, or {words: […]}. Times in seconds from the graphic's start;
 * `offset` shifts them (a graphic that starts 12 s into the voice: offset 12).
 */
export function normalizeWords(input: unknown, offset = 0): GraphicWord[] {
  const rows: unknown[] = Array.isArray(input)
    ? input
    : input && typeof input === "object"
      ? Array.isArray((input as { words?: unknown[] }).words)
        ? (input as { words: unknown[] }).words
        : Array.isArray((input as { segments?: unknown[] }).segments)
          ? (input as { segments: Array<{ words?: unknown[] }> }).segments.flatMap((s) => s.words ?? [])
          : []
      : [];
  const out: GraphicWord[] = [];
  for (const r of rows) {
    const o = (r ?? {}) as Record<string, unknown>;
    const w = String(o.w ?? o.word ?? o.text ?? "").trim();
    const s = num(o.s ?? o.start) - offset;
    const e = num(o.e ?? o.end) - offset;
    if (!w || !Number.isFinite(s)) continue;
    if (s < -0.01) continue;
    out.push({ w, s: Math.max(0, s), e: Number.isFinite(e) ? Math.max(s, e) : s + 0.3 });
  }
  return out.slice(0, 600);
}
