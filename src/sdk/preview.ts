/**
 * A live preview: hand the document to a <volito-player> after every change. A film goes to the player's
 * `film` property, a Graphic spec to its `spec` property; the player rebuilds only what changed.
 *
 *   const film = editFilm(json, { preview: playerPreview(document.querySelector("volito-player")) });
 */
import type { PreviewAdapter } from "./document.js";

/** What the preview needs from a player: the <volito-player> element has both properties. */
export interface PlayerLike {
  film?: unknown;
  spec?: unknown;
}

export function playerPreview(player: PlayerLike, opts: { delay?: number } = {}): PreviewAdapter<object> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let queued: object | null = null;
  let gone = false;
  const show = (doc: object) => {
    if (gone) return;
    if (Array.isArray((doc as { scenes?: unknown }).scenes)) player.film = doc;
    else player.spec = doc;
  };
  return {
    update(doc) {
      const wait = opts.delay ?? 0;
      if (wait <= 0) {
        // Edits made in the same turn reach the player once.
        const first = queued === null;
        queued = doc;
        if (first)
          queueMicrotask(() => {
            const d = queued;
            queued = null;
            if (d) show(d);
          });
        return;
      }
      queued = doc;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        const d = queued;
        queued = null;
        if (d) show(d);
      }, wait);
    },
    dispose() {
      gone = true;
      if (timer) clearTimeout(timer);
      timer = null;
      queued = null;
    },
  };
}
