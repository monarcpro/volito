/**
 * Scene ids and the places one scene names another: a film scene's `start` can be "hook" (when hook ends),
 * "hook - 0.4" or "turn.start + 1.2". Renaming a scene rewrites those, and removing one that others are placed
 * by is refused, so an edit never leaves a film pointing at a scene that is gone.
 */

/** The same pattern the film format checks a start against. */
const TIME = /^(\s*)([a-z0-9][a-z0-9_-]*)((?:\.(?:start|end))?\s*(?:[+-]\s*\d+(?:\.\d+)?)?\s*)$/i;

/** A scene id the film format accepts: letters, digits, hyphens and underscores, up to 40 characters. */
export const SCENE_ID = /^[a-z0-9](?:[a-z0-9_-]{0,38}[a-z0-9])?$/i;

/** The scene a start names, lower-cased; null for seconds or for no start. "prev" means the scene listed before. */
export function startTarget(start: unknown): string | null {
  if (typeof start !== "string") return null;
  if (start.trim() !== "" && Number.isFinite(Number(start))) return null;
  const m = TIME.exec(start);
  return m ? m[2]!.toLowerCase() : null;
}

/** A start with the scene it names changed from `from` to `to`; other starts come back unchanged. */
export function renameInStart(start: unknown, from: string, to: string): unknown {
  if (typeof start !== "string" || startTarget(start) !== from.toLowerCase()) return start;
  const m = TIME.exec(start)!;
  return `${m[1]}${to}${m[3]}`;
}

/** An id not yet used (case does not matter, as in the film format): `base`, then `base-2`, `base-3`… */
export function uniqueId(base: string, taken: Iterable<string>): string {
  const used = new Set([...taken].map((t) => t.toLowerCase()));
  let stem = base
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "")
    .slice(0, 34)
    .replace(/[-_]+$/g, "");
  if (!stem || stem === "prev") stem = "scene";
  if (!used.has(stem)) return stem;
  for (let n = 2; ; n++) {
    const id = `${stem}-${n}`;
    if (!used.has(id)) return id;
  }
}
