/**
 * The README's packs image (.github/assets/packs.jpg): the library's counts, a tile per pack drawn by the
 * library itself, and one command. Run it after a release changes the packs:
 *   node scripts/packs-image.mjs [out=.github/assets/packs.jpg]
 * Needs ffmpeg (the PNG is written beside it as a JPEG) and a built dist/.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { MOVES, findItem, fontFilesForDocument, library, measureText, openSession, renderStill } from "../dist/index.js";

const out = resolve(process.argv[2] ?? join(import.meta.dirname, "../.github/assets/packs.jpg"));
const INK = "#15140F", PAPER = "#F4F1EA", LIME = "#DFFF4F", MUTED = "#45423A", SOFT = "#8A8578";
const W = 2400, H = 1380;

/** One item per pack, when to look at it (a share of its time) and the part of its frame the tile shows. */
const COVERS = {
  essentials: ["chapter", 0.8, [0, 0, 0.78, 1]],
  broadcast: ["countdown", 0.5, [0.24, 0.1, 0.76, 0.86]],
  social: ["poll", 0.8, [0.16, 0.1, 0.84, 0.84]],
  data: ["world-map", 0.8, [0.1, 0.2, 0.9, 0.95]],
  "3d": ["globe", 0.8, [0.18, 0.06, 0.82, 0.94]],
  carousels: ["ring-carousel", 0.8, [0, 0, 1, 1]],
  transitions: ["tiles", 0.5, [0, 0, 1, 1]],
  annotate: ["stamp", 0.8, [0.26, 0.24, 0.74, 0.76]],
  cursors: ["context-menu", 0.6, [0.3, 0.22, 0.74, 0.74]],
  type: ["word-swap", 0.4, [0.14, 0.14, 0.86, 0.86]],
  captions: ["sticker", 0.5, [0.26, 0.24, 0.74, 0.76]],
  backdrops: ["halftone", 0.5, [0, 0, 1, 1]],
  promo: ["sale-badge", 0.8, [0.56, 0.02, 1, 0.62]],
  ui: ["like", 0.8, [0.3, 0.24, 0.7, 0.76]],
  effects: ["glass", 0.8, [0.12, 0.12, 0.88, 0.88]],
  moments: ["stat-punch", 0.9, [0.14, 0.08, 0.86, 0.92]],
  orbs: ["holographic", 0.5, [0.2, 0.06, 0.8, 0.94]],
  product: ["device-stage", 0.8, [0.1, 0.06, 0.9, 0.94]],
  camera: ["pan-stations", 0.45, [0.05, 0.05, 0.95, 0.95]],
  code: ["editor", 0.8, [0.12, 0.08, 0.88, 0.92]],
  sketch: ["whiteboard", 0.9, [0.1, 0.06, 0.9, 0.94]],
};

const lib = library();
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const text = (str, x, y, o) => `<text x="${x}" y="${y}" font-family="'${o.family}'" font-weight="${o.weight ?? 400}" font-size="${o.size}" fill="${o.fill ?? INK}"${o.ls ? ` letter-spacing="${o.ls}"` : ""}${o.anchor ? ` text-anchor="${o.anchor}"` : ""} xml:space="preserve">${esc(str)}</text>`;
const width = (str, o) => measureText(`${o.weight ?? 400} ${o.size}px '${o.family}'`, str) + (o.ls ?? 0) * str.length;

/** A pack's tile picture: its item at a telling moment; an overlay sits on its brand's ground. */
async function cover(pack) {
  const [id, at, crop] = COVERS[pack.id] ?? [pack.entries[0], 0.8, [0, 0, 1, 1]];
  const item = findItem(`${pack.id}/${id}`, lib);
  const s = await openSession(item, {});
  const d = s.built.duration;
  let t = Math.min(d - 0.05, d * at);
  if (pack.id === "captions") {
    // Words on a voice: the moment the most of them are up.
    let most = -1;
    for (let i = 4; i < 36; i++) {
      const n = (s.runner.frame((d * i) / 40).svg.match(/<text/g) ?? []).length;
      if (n > most) [most, t] = [n, (d * i) / 40];
    }
  }
  const st = s.built.style;
  const ground = st.mode === "light" ? st.colors.paper : st.colors.ink;
  const r = await renderStill(item, { t, width: 1200, ...(item.placement === "full" ? {} : { background: ground }) });
  return { b64: r.data.toString("base64"), w: r.width, h: r.height, crop };
}

const packs = lib.packs;
const items = packs.reduce((n, p) => n + p.entries.length, 0);
let body = "";
// The mark, the name, the site.
body += `<g transform="translate(112 88) scale(1.0625)"><rect x="2" y="2" width="60" height="60" rx="16" fill="#2433E8" stroke="${INK}" stroke-width="4"/><path d="M4 4h30v0a30 30 0 0 1-30 30z" fill="${LIME}"/><rect x="42" y="42" width="14" height="14" fill="#FF6A3D"/></g>`;
const brand = { family: "Bricolage Grotesque", weight: 800, size: 58, ls: -1.2 };
body += text("Volito", 204, 142, brand);
const by = 204 + width("Volito", brand) + 24;
body += text("by", by, 138, { family: "Space Mono", size: 28, fill: MUTED }) + text("MONARC PRO", by + 46, 138, { family: "Space Mono", weight: 700, size: 28, fill: MUTED });
const site = { family: "Space Mono", weight: 700, size: 30 };
const sw = width("volito.dev", site) + 64;
body += `<rect x="${2288 - sw}" y="84" width="${sw}" height="76" rx="38" fill="#FFFFFF" stroke="${INK}" stroke-width="5"/>` + text("volito.dev", 2288 - sw / 2, 132, { ...site, anchor: "middle" });
// The counts.
const head = { family: "Bricolage Grotesque", weight: 800, size: 128, ls: -4 };
const a = `${items} graphics.`, b = `${packs.length} packs.`;
body += text(a, 112, 362, head);
const bx = 112 + width(a, head) + 26, bw = width(b, head) + 40;
body += `<rect x="${bx}" y="240" width="${bw}" height="166" rx="22" fill="${LIME}"/>` + text(b, bx + 18, 362, head);
const para = { family: "Inter", size: 38, fill: MUTED };
[`Every one takes any brand style, any`, `aspect, and any of ${MOVES.length} moves on any`, `part.`].forEach((line, i) => (body += text(line, 1628, 264 + i * 50, para)));
// A tile per pack, seven to a row.
const PER_ROW = 7, tw = 283, th = 177, step = (2289 - 112 - tw) / (PER_ROW - 1);
const label = { family: "Space Mono", weight: 700, size: 20 };
let defs = "";
for (const [i, pack] of packs.entries()) {
  const x = 112 + (i % PER_ROW) * step, y = 476 + Math.floor(i / PER_ROW) * 211;
  const c = await cover(pack);
  const [x0, y0, x1, y1] = c.crop;
  defs += `<clipPath id="t${i}"><rect x="${x}" y="${y}" width="${tw}" height="${th}" rx="22"/></clipPath>`;
  body += `<rect x="${x + 10}" y="${y + 10}" width="${tw}" height="${th}" rx="22" fill="${INK}"/>`;
  body += `<g clip-path="url(#t${i})"><svg x="${x}" y="${y}" width="${tw}" height="${th}" viewBox="${x0 * c.w} ${y0 * c.h} ${(x1 - x0) * c.w} ${(y1 - y0) * c.h}" preserveAspectRatio="xMidYMid slice"><image width="${c.w}" height="${c.h}" href="data:image/png;base64,${c.b64}"/></svg></g>`;
  body += `<rect x="${x}" y="${y}" width="${tw}" height="${th}" rx="22" fill="none" stroke="${INK}" stroke-width="5"/>`;
  const name = pack.id === "3d" ? "3D" : pack.id === "ui" ? "UI" : pack.id[0].toUpperCase() + pack.id.slice(1), count = String(pack.entries.length);
  const nw = width(name, label), lw = nw + 22 + width(count, label) + 36;
  body += `<rect x="${x + 18}" y="${y + th - 60}" width="${lw}" height="42" rx="21" fill="#FFFFFF" stroke="${INK}" stroke-width="3.5"/>`;
  body += text(name, x + 36, y + th - 32, label) + text(count, x + 36 + nw + 22, y + th - 32, { ...label, fill: SOFT });
}
// One command.
const cmd = { family: "Space Mono", size: 32, fill: PAPER };
const line = "npx volito film stat-punch one-click cta-button";
const cy = 1160;
const cw = 92 + width(line, cmd) + 46;
body += `<rect x="112" y="${cy}" width="${cw}" height="104" rx="52" fill="${INK}"/>` + text("$", 160, cy + 64, { ...cmd, weight: 700, fill: LIME }) + text(line, 204, cy + 64, cmd);
body += `<g transform="rotate(-3 ${112 + cw + 48} ${cy + 60})">${text("a film from moments", 112 + cw + 48, cy + 70, { family: "Caveat", weight: 700, size: 52 })}</g>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><pattern id="dots" width="60" height="60" patternUnits="userSpaceOnUse"><circle cx="30" cy="30" r="2.2" fill="${INK}" opacity="0.13"/></pattern>${defs}</defs><rect width="${W}" height="${H}" fill="${PAPER}"/><rect width="${W}" height="${H}" fill="url(#dots)"/>${body}</svg>`;
const png = new Resvg(svg, { font: { fontFiles: fontFilesForDocument(svg), loadSystemFonts: false } }).render().asPng();
const dir = mkdtempSync(join(tmpdir(), "volito-packs-"));
try {
  writeFileSync(join(dir, "packs.png"), png);
  execFileSync(process.env.VOLITO_FFMPEG ?? "ffmpeg", ["-v", "error", "-y", "-i", join(dir, "packs.png"), "-q:v", "3", out]);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
console.log(`${out}\n  ${items} graphics · ${packs.length} packs · ${MOVES.length} moves`);
