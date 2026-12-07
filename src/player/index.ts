/**
 * The <volito-player> element (volito/player, and on its own as @monarcpro/volito-player). Importing this module
 * registers it. It plays an item, a Graphic spec (the spec property) or a whole film (film="…" or the film
 * property).
 *
 *   import "@monarcpro/volito-player";   // or "volito/player"
 *   // <volito-player item="essentials/lower-third" props='{"name":"Ada"}' aspects="all" controls autoplay loop></volito-player>
 *   // <volito-player film="/launch.film.json" controls></volito-player>
 *
 * Or straight from a CDN, with no build step:
 *   <script type="module" src="https://cdn.jsdelivr.net/npm/@monarcpro/volito-player"></script>
 */
import { VolitoPlayer, defineVolitoPlayer } from "./element.js";

export { VolitoPlayer, defineVolitoPlayer, type PlayerSpec, type VolitoPlayerEventMap } from "./element.js";
export { CDN_BASE, VERSION, type FilmDoc, type FilmPlayer, type FilmPlayerOptions, type FrameMarkup, type MotionPlayer, type PlayerOptions } from "../browser/index.js";

declare global {
  interface HTMLElementTagNameMap {
    "volito-player": VolitoPlayer;
  }
}

defineVolitoPlayer();
