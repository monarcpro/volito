/**
 * The motion vocabulary's names: moves, idles, hits, eases, moods and the rest. A module of its own, with no
 * code behind it, so the formats that name them (Graphic specs, films) and the SDK can check names without
 * pulling in the motion kit itself. The kit re-exports all of them.
 */

/** The vocabulary, for validation, help and agents: the kit's own tables (a test keeps them equal). */
export const MOVES = ["none", "appear", "fade", "rise", "drop", "slide", "smear", "arc", "pop", "zoom", "push", "grow", "grow-x", "grow-y", "unfold", "wipe", "iris", "shutter", "blinds", "diagonal", "blur", "flip", "turn", "spin", "roll", "swing", "skew", "stretch", "squash", "bounce", "elastic", "slam", "tilt", "float", "glitch", "flicker", "typewriter", "scramble"] as const;
export const MOVE_ALIASES: Record<string, string> = { "fade-in": "fade", "slide-up": "rise", "slide-down": "drop", "zoom-in": "zoom", scale: "grow", type: "typewriter", reveal: "wipe", "motion-blur": "smear", punch: "push", jelly: "stretch" };
export const IDLES = ["none", "float", "bob", "pulse", "breathe", "wiggle", "sway", "drift", "jitter", "spin", "heartbeat", "shimmer"] as const;
export const HITS = ["pulse", "pop", "shake", "jump", "wobble", "flash", "spin", "rubber", "tada"] as const;
export const EASES = ["brand", "linear", "in", "out", "inOut", "smooth", "sine", "expo", "back", "elastic", "bounce", "snappy", "punchy", "bouncy", "calm", "gentle", "wobbly", "stiff"] as const;
export const MOODS = ["energetic", "elegant", "playful", "cinematic", "glitchy", "minimal", "retro", "kinetic"] as const;
export const SPLITS = ["none", "lines", "words", "letters"] as const;
export const ORDERS = ["forward", "reverse", "center", "edges", "random"] as const;
export const DIRECTIONS = ["left", "right", "up", "down", "top", "bottom", "up-left", "up-right", "down-left", "down-right"] as const;
export const ORIGINS = ["center", "left", "right", "top", "bottom", "top-left", "top-right", "bottom-left", "bottom-right"] as const;
