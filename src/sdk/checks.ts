/**
 * Checks that need the library: the item exists, the props are its own and of the right kind, the aspect is
 * one it is laid out for, the style is built in. A missing item is an error (nothing could render it); the
 * rest are warnings, because the renderer copes (unknown props are ignored, a long text is fitted).
 */
import type { Issue } from "./fields.js";
import type { Library } from "./library.js";

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

export function checkItemUse(library: Library, ref: string, props: unknown, aspect: unknown, at: string, errors: Issue[], warnings: Issue[]): void {
  const item = library.item(ref);
  if (!item) {
    errors.push({ path: `${at}.item`, message: `no item "${ref}" in the library` });
    return;
  }
  if (isObj(props)) {
    const names = Object.keys(item.props);
    for (const [k, v] of Object.entries(props)) {
      const p = item.props[k];
      if (!p) {
        warnings.push({ path: `${at}.props.${k}`, message: `${item.ref} has no prop "${k}"${names.length ? ` (props: ${names.join(", ")})` : " (it takes none)"}` });
        continue;
      }
      const problem = propProblem(p.type, v, p);
      if (problem) warnings.push({ path: `${at}.props.${k}`, message: problem });
    }
  }
  if (typeof aspect === "string" && item.aspects?.length && /^\d+:\d+$/.test(aspect) && !item.aspects.includes(aspect)) {
    warnings.push({ path: `${at}.item`, message: `${item.ref} is laid out for ${item.aspects.join(", ")}, not ${aspect}` });
  }
}

function propProblem(type: string, v: unknown, p: { options?: string[]; min?: number; max?: number; maxLength?: number }): string | null {
  switch (type) {
    case "text":
    case "longtext":
      if (typeof v !== "string" && typeof v !== "number") return "should be text";
      if (p.maxLength && String(v).length > p.maxLength) return `is ${String(v).length} characters; the design fits ${p.maxLength}`;
      return null;
    case "number":
      if (typeof v !== "number" && !(typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)))) return "should be a number";
      if (p.min !== undefined && Number(v) < p.min) return `is below ${p.min}`;
      if (p.max !== undefined && Number(v) > p.max) return `is above ${p.max}`;
      return null;
    case "boolean":
      return typeof v === "boolean" || v === "true" || v === "false" ? null : "should be true or false";
    case "choice":
      return p.options?.length && !p.options.includes(String(v)) ? `should be one of ${p.options.join(", ")}` : null;
    case "color":
      return typeof v === "string" && /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v.trim()) ? null : "should be a hex colour like #FF6A3D";
    case "list":
      return Array.isArray(v) || typeof v === "string" ? null : "should be a list";
    default:
      return null;
  }
}

/** A style name that is not built in (DESIGN.md paths and text are left alone). */
export function checkStyleName(library: Library, style: string, at: string, warnings: Issue[]): void {
  const names = library.styles();
  const s = style.trim();
  if (!names.length || !/^[a-z0-9-]{1,64}$/i.test(s)) return;
  if (!names.includes(s.toLowerCase())) warnings.push({ path: at, message: `"${s}" is not a built-in style (styles: ${names.join(", ")})` });
}
