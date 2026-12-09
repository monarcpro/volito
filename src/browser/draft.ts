/**
 * Drafts: a part of the frame shown moved before the move is kept (an editor's drag). The motion kit tags each
 * part's markup <g data-part="name">; a draft translates that group. Pure string work, shared by the player and tests.
 */
/**
 * A part shown moved before the move is kept: an editor's drag. `dx`/`dy` are graphic pixels (the program's own
 * width and height, not the canvas's).
 */
export interface PartDraft {
  part: string;
  dx: number;
  dy: number;
}

/** A part's name as the kit writes it in data-part (the runtime's $.esc). */
export const partAttr = (name: string) => String(name).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The frame's markup with a part moved: its group (the kit tags each part <g data-part="name">) translated. */
export function draftMarkup(svg: string, d: PartDraft | null): string {
  if (!d || !d.part || (!d.dx && !d.dy)) return svg;
  const open = `<g data-part="${partAttr(d.part)}">`;
  if (!svg.includes(open)) return svg;
  const n = (v: number) => String(Math.round(v * 100) / 100);
  return svg.split(open).join(`<g data-part="${partAttr(d.part)}" transform="translate(${n(d.dx)} ${n(d.dy)})">`);
}
