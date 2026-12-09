/** The ffmpeg Volito encodes video with: VOLITO_FFMPEG (or the older MONARC_MOTION_FFMPEG), else the one on PATH. */
import { execFileSync } from "node:child_process";

let probed: { path: string; encoders: Set<string> } | null | undefined;

export function ffmpegPath(): string {
  return process.env.VOLITO_FFMPEG || process.env.MONARC_MOTION_FFMPEG || "ffmpeg";
}

/** ffmpeg and the encoders it was built with; null when there is no ffmpeg. */
export function probeFfmpeg(): { path: string; encoders: Set<string> } | null {
  if (probed !== undefined) return probed;
  const path = ffmpegPath();
  try {
    const out = execFileSync(path, ["-hide_banner", "-encoders"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 15000 });
    const encoders = new Set<string>();
    for (const line of out.split("\n")) {
      const m = /^\s*[VAS][A-Z.]{5}\s+(\S+)/.exec(line);
      if (m) encoders.add(m[1]!);
    }
    probed = { path, encoders };
  } catch {
    probed = null;
  }
  return probed;
}

export class FfmpegMissing extends Error {
  constructor(what: string) {
    super(`${what} needs ffmpeg — install it (macOS: brew install ffmpeg · Debian/Ubuntu: apt install ffmpeg · Windows: winget install ffmpeg) or set VOLITO_FFMPEG to its path. PNG sequences and stills need no ffmpeg.`);
    this.name = "FfmpegMissing";
  }
}

/** The tags every YUV file Volito writes carries: BT.709 primaries, transfer and matrix, limited range. */
export const BT709_TAGS = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"] as const;

/**
 * The filter that turns a graphic's RGB frames into `pixFmt` the way players read it back: converted with the BT.709
 * matrix to limited range, and the frames marked BT.709 so the encoder tags the stream. ffmpeg on its own converts
 * with BT.601 and tags nothing, and browsers and most players read an untagged HD stream as BT.709: saturated
 * colours shifted (pure green came out 0,216,0 in Chrome, brand blue #2a6fdb as #226ee1). Greys never moved.
 */
export function bt709Filter(pixFmt: string): string {
  return `scale=out_color_matrix=bt709:out_range=tv,format=${pixFmt},setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv`;
}
