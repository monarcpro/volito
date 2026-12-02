/** The captions pack: words timed to a transcript, phrases that read, and four items that pass the check everywhere. */
import { describe, expect, it } from "vitest";
import { CAPTION_FRAME_MS, MAX_CUES, cueData, findItem, library, openSession } from "../src/index.js";
import { captionFrameCost, checkItem } from "../src/node/check.js";

// "Most videos lose people in the first three seconds. Captions keep them watching, so every word lands right on time."
const WORDS = [
  ["Most", 0, 0.33], ["videos", 0.33, 0.57], ["lose", 0.57, 0.8], ["people", 0.8, 1.14], ["in", 1.14, 1.26], ["the", 1.26, 1.42],
  ["first", 1.42, 1.72], ["three", 1.72, 1.98], ["seconds.", 1.98, 2.62], ["Captions", 3.05, 3.5], ["keep", 3.5, 3.72], ["them", 3.72, 3.9],
  ["watching,", 3.9, 4.45], ["so", 4.6, 4.75], ["every", 4.75, 5.0], ["word", 5.0, 5.22], ["lands", 5.22, 5.49], ["right", 5.49, 5.98],
  ["on", 5.98, 6.01], ["time.", 6.01, 6.56],
].map(([w, s, e]) => ({ w: w as string, s: s as number, e: e as number }));
const ITEMS = ["camera-follow", "karaoke", "pop", "subtitles", "marker", "neon-tubes", "scramble", "slam", "typed", "editorial", "stacked", "blur-in", "gradient-fill", "wipe-on", "rgb-split", "burst", "boxes", "sticker", "focus-pull", "wave", "outline", "bubble", "crawl", "extrude", "two-tone", "drop", "punch-in", "flipboard", "progress", "lyrics", "messages", "striped", "icons", "scribble", "index-card", "weight-shift", "italic-aside", "tile-step", "soft-rise", "ember-caps", "aura-caps", "tape-bars", "punch-outline", "wide-pair", "signed-line", "spaced-serif", "night-script", "headline-word", "flare-word", "zine-stack", "type-medley", "tube-light", "tide-poster", "block-justify", "circled-word", "notebook", "loop-script", "pen-write", "cursive-neon", "groovy-script", "script-sandwich", "swash-mark", "vow-script", "brush-ribbon", "script-fill", "doodle-script", "script-duet"];

/** Run one item's program and hand back its frame at t plus the helpers from its pack. */
async function at(item: string, t: number, props: Record<string, unknown> = {}, aspect: "16:9" | "9:16" = "9:16") {
  const s = await openSession(findItem(`captions/${item}`), { props: { text: "", ...props }, words: WORDS, duration: 7.2, aspect, width: 360 });
  return s.runner.frame(t).svg;
}

describe("captions pack", () => {
  it("ships sixty-seven items in its own category", () => {
    const pack = library().packs.find((p) => p.id === "captions")!;
    expect(pack.entries.map((e) => e.id)).toEqual(ITEMS);
    for (const e of pack.entries) expect(e.category).toBe("captions");
  });

  it("no caption item shares its name with another pack's item, so a bare name finds it", () => {
    const others = new Set(library().packs.filter((p) => p.id !== "captions").flatMap((p) => p.entries.map((e) => e.id)));
    expect(ITEMS.filter((id) => others.has(id))).toEqual([]);
    for (const id of ITEMS) expect(findItem(id).ref).toBe(`captions/${id}`);
  });

  it("every item passes the check at every aspect with a transcript, and without one", async () => {
    for (const id of ITEMS) {
      for (const words of [WORDS, []]) {
        const rep = await checkItem(findItem(`captions/${id}`), { props: words.length ? { text: "" } : {}, words, duration: 7.2 });
        expect(rep.ok, id).toBe(true);
        for (const a of rep.aspects) expect(a.warnings, `${id} ${a.aspect}`).toEqual([]);
      }
    }
  });

  it("keeps a transcript's own times, even for words before the entrance beat", async () => {
    expect(await at("karaoke", 0.1)).toContain(">Most<");
    expect(await at("pop", 0.1)).toContain(">MOST<");
  });

  it("shows the phrase being said and not the next one", async () => {
    const early = await at("karaoke", 1.0), late = await at("karaoke", 5.3);
    expect(early).toContain(">people<");
    expect(early).not.toContain(">Captions<");
    expect(late).toContain(">lands<");
    expect(late).not.toContain(">Most<");
  });

  it("keeps a sentence's last word with its line instead of leaving it alone", async () => {
    for (const aspect of ["16:9", "9:16"] as const) {
      const svg = await at("subtitles", 6.3, {}, aspect);
      expect(svg, aspect).toContain(">time.<");
      expect(svg, aspect).toContain(">every<");
    }
  });

  it("times text to the voice when both are given, and paces it evenly when there is no transcript", async () => {
    const synced = await openSession(findItem("captions/pop"), { props: { text: "Most videos *lose* people" }, words: WORDS, duration: 3, width: 360 });
    expect(synced.runner.frame(0.7).svg).toContain(">LOSE<");
    expect(synced.runner.frame(0.4).svg).not.toContain(">LOSE<");
    const paced = await openSession(findItem("captions/pop"), { props: { text: "One two three four", pace: 0.5 }, duration: 3, width: 360 });
    expect(paced.runner.frame(0.3).svg).toContain(">ONE<");
    expect(paced.runner.frame(0.3).svg).not.toContain(">TWO<");
    expect(paced.runner.frame(0.6).svg).toContain(">TWO<");
  });

  it("every item shows the word being said and not one far ahead", async () => {
    for (const id of ITEMS.filter((i) => i !== "camera-follow")) {
      const svg = await at(id, 5.3);
      // "lands" is said at 5.22 s; "Most" opened the first sentence and is long gone.
      expect(svg, id).toMatch(/>(l|la|lan|land|lands|L|LA|LAN|LAND|LANDS)</);
      // Threads and lyrics keep earlier lines on screen on purpose.
      if (id !== "messages" && id !== "lyrics") expect(svg, id).not.toMatch(/>(Most|MOST)</);
    }
  });

  it("types letter by letter, decodes before it settles, and stacks the lines before", async () => {
    const typed = await at("typed", 5.24);
    expect(typed).toMatch(/>(l|la|lan)</);
    expect(typed).not.toContain(">lands<");
    const settled = await at("scramble", 5.6);
    expect(settled).toContain(">S<");
    const stack = await at("stacked", 5.3);
    expect(stack).toContain(">every<");
    const ed = await at("editorial", 1.0, { accents: "three" });
    expect(ed).toContain(">three<");
  });

  it("fills, focuses and crawls on the voice", async () => {
    // Outline: the hollow word is drawn first; once said, a filled copy wipes in over it.
    const outline = await at("outline", 5.4);
    expect((outline.match(/>LANDS</g) ?? []).length).toBe(2);
    expect((outline.match(/>TIME\.</g) ?? []).length).toBe(1);
    // Ticker: the word being said is lit and the opening words have scrolled away.
    const ticker = await at("crawl", 5.3);
    expect(ticker).toContain(">lands<");
    expect(ticker).not.toContain(">Most<");
    // Bubble: a new bubble for the second sentence, on the other side.
    expect(await at("bubble", 3.6)).toContain(">Captions<");
  });

  it("pops icons, scrolls lyrics, threads messages and fills the progress bar", async () => {
    // Icons: "videos" has a built-in icon, so its badge is drawn once the word is said.
    expect(await at("icons", 0.6)).toMatch(/<circle/);
    expect(await at("icons", 0.2)).not.toMatch(/<circle/);
    // Lyrics: the line being sung and the ones around it are all on screen.
    const lyric = await at("lyrics", 5.4);
    expect(lyric).toContain(">lands<");
    expect(lyric).toContain(">watching,<");
    // Messages: the second sentence's bubble comes in under the first.
    const thread = await at("messages", 3.8);
    expect(thread).toContain(">Captions<");
    expect(thread).toContain(">Most<");
    // Progress: the bar's fill grows through the phrase.
    const fill = (svg: string) => Number(/<circle cx="([\d.]+)"/.exec(svg)![1]);
    expect(fill(await at("progress", 1.0))).toBeGreaterThan(fill(await at("progress", 0.4)));
  });

  it("builds lockups around the key word and swaps in the brand's colours on request", async () => {
    // The key word is the starred one, else the longest; lockups set it in its own face.
    const lock = await at("headline-word", 1.0, { text: "Most videos *lose* people", pace: 0.2 });
    expect(lock).toContain(">LOSE<");
    expect(lock).toContain("Anton");
    // Each look has its own colours; "brand" swaps the signature one for the brand's accent.
    const own = await at("tape-bars", 1.0, { text: "Hello and welcome", pace: 0.2 });
    const brand = await at("tape-bars", 1.0, { text: "Hello and welcome", pace: 0.2, palette: "brand" });
    expect(own).toContain("#2F5BFF");
    expect(brand).not.toContain("#2F5BFF");
    // A two-row look sets its rows in two faces.
    const duo = await at("weight-shift", 2.0, { text: "Hello and welcome to the show", pace: 0.2 });
    expect(duo).toContain("Montserrat");
    expect(duo).toContain("Inter");
  });

  it("writes script on as it is said, lights neon tubes and fills outlines", async () => {
    // Pen: "lands" (5.22 s) is half written at 5.3 — clipped — and whole, unclipped, by 5.9.
    const writing = await at("pen-write", 5.3), written = await at("pen-write", 5.9);
    expect(writing).toContain("Mr Dafoe");
    expect(writing).toMatch(/clip-path="url\(#[^"]+\)"><text[^>]*>(<tspan[^>]*>)?lands</);
    expect(written).not.toMatch(/clip-path="url\(#[^"]+\)"><text[^>]*>(<tspan[^>]*>)?lands</);
    // Neon: words still to come are bare glass (no fill); said ones are lit tubes.
    const neon = await at("cursive-neon", 5.3);
    expect(neon).toMatch(/fill="none"[^>]*>(<tspan[^>]*>)?time\.</);
    expect(neon).toMatch(/fill="#FFF6FB"[^>]*>(<tspan[^>]*>)?lands</);
    // Fill: every word has its outline; only the words said so far are filled.
    const fill = await at("script-fill", 5.6);
    expect((fill.match(/>time\.</g) ?? []).length).toBe(1);
    expect((fill.match(/>lands</g) ?? []).length).toBe(2);
    // Duet: every other word swaps from condensed capitals to the script.
    const duet = await at("script-duet", 1.0, { text: "One two three four", pace: 0.2 });
    expect(duet).toContain(">ONE<");
    expect(duet).toContain(">two<");
    expect(duet).toContain("Allura");
    // Swash: the key word in the script over a painted stroke; the brand palette swaps the paint.
    const swash = await at("swash-mark", 1.0, { text: "Most videos *lose* people", pace: 0.2 });
    expect(swash).toContain("Dancing Script");
    expect(swash).toContain("#C9B6FF");
    expect(await at("swash-mark", 1.0, { text: "Most videos *lose* people", pace: 0.2, palette: "brand" })).not.toContain("#C9B6FF");
  });

  it("the camera follows the words and pulls back on each sentence", async () => {
    const mid = await at("camera-follow", 1.0), whole = await at("camera-follow", 2.85);
    const scale = (svg: string) => Number(/scale\(([\d.e-]+)\)/.exec(svg)![1]);
    // Pulled back on the whole first sentence, the camera is further out than on one of its words.
    expect(scale(whole)).toBeLessThan(scale(mid));
    expect(whole).toContain(">SECONDS.<");
    expect(whole).toContain(">MOST<");
    const track = await at("camera-follow", 1.0, { camera: "track" });
    expect(track).toContain(">PEOPLE<");
  });
});

// An editor's caption cues over the same words: three a cue, the third cue ending early so a gap follows it.
const CUES = [
  { s: 0, e: 0.8 }, // Most videos lose
  { s: 0.8, e: 1.42 }, // people in the
  { s: 1.42, e: 2.7 }, // first three seconds.   (nothing on screen from 2.7 to 3.05)
  { s: 3.05, e: 3.9 }, // Captions keep them
  { s: 3.9, e: 5.0 }, // watching, so every
  { s: 5.0, e: 5.98 }, // word lands right
  { s: 5.98, e: 6.7 }, // on time.
];
/** The words on screen, whatever the look does to them: every text run's letters, upper-cased, joined. */
const shownText = (svg: string) => [...svg.matchAll(/>([^<>]+)</g)].map((m) => m[1]).join(" ").toUpperCase();

async function cueFrame(item: string, t: number, cues = CUES) {
  const s = await openSession(findItem(`captions/${item}`), { props: { text: "" }, words: WORDS, cues, duration: 7.2, aspect: "9:16", width: 360 });
  return s.runner.frame(t).svg;
}

describe("captions cut into an editor's cues", () => {
  it("show one cue at a time, on screen exactly while it is", async () => {
    const first = await cueFrame("karaoke", 0.5);
    expect(first).toContain(">Most<");
    expect(first).toContain(">lose<");
    expect(first).not.toContain(">people<");
    const second = await cueFrame("karaoke", 1.0);
    expect(second).toContain(">people<");
    expect(second).not.toContain(">Most<");
    expect(second).not.toContain(">first<");
    // Between two cues nothing is on screen; a cue comes on when it starts, not when its first word is said.
    expect(shownText(await cueFrame("karaoke", 2.85))).toBe("");
    expect(await cueFrame("karaoke", 3.06)).toContain(">Captions<");
  });

  it("caption nothing said outside every cue", async () => {
    const cut = CUES.filter((c) => c.s !== 0.8);
    expect(shownText(await cueFrame("karaoke", 1.0, cut))).toBe("");
    expect(await cueFrame("karaoke", 0.5, cut)).toContain(">Most<");
  });

  it("show a cue longer than the look holds in parts, never with the next cue's words", async () => {
    // Slam shows one word at a time: the cue's words in turn, and the next cue's first word only once it starts.
    expect(await cueFrame("slam", 1.5)).toMatch(/>FIRST</);
    expect(await cueFrame("slam", 2.2)).toMatch(/>SECONDS\.</);
    expect(shownText(await cueFrame("slam", 2.95))).toBe("");
  });

  it("keep line looks and key-word lockups to the cue too", async () => {
    for (const id of ["index-card", "notebook", "headline-word", "pen-write", "tile-step"]) {
      const text = shownText(await cueFrame(id, 1.0));
      expect(text, id).toMatch(/PEOPLE|P|PE|PEO/);
      for (const other of ["VIDEOS", "LOSE", "FIRST", "THREE", "SECONDS"]) expect(text, `${id} shows ${other}`).not.toContain(other);
    }
  });
});

/** Items that are graphics made of captions but not the look of a caption track: they show several cues at once, or cost too much a frame. */
const NOT_LOOKS = ["camera-follow", "crawl", "lyrics", "messages", "stacked"];
const LOOKS = ITEMS.filter((id) => !NOT_LOOKS.includes(id));

describe("caption looks", () => {
  it("are every caption item that draws one cue at a time, and say so in their manifest", () => {
    const pack = library().packs.find((p) => p.id === "captions")!;
    expect(pack.entries.filter((e) => e.captionLook).map((e) => e.id)).toEqual(LOOKS);
    expect(LOOKS).toHaveLength(62);
  });

  it("pass the check at every aspect with cues", async () => {
    for (const id of LOOKS) {
      const rep = await checkItem(findItem(`captions/${id}`), { props: { text: "" }, words: WORDS, cues: CUES, duration: 7.2 });
      expect(rep.ok, id).toBe(true);
      for (const a of rep.aspects) expect(a.warnings, `${id} ${a.aspect}`).toEqual([]);
    }
  });

  it("keep to their cues: nothing from another cue, nothing between cues", async () => {
    for (const id of LOOKS) {
      const during = shownText(await cueFrame(id, 1.0));
      for (const other of ["VIDEOS", "LOSE", "FIRST", "THREE", "SECONDS"]) expect(during, `${id} shows ${other}`).not.toContain(other);
      expect(shownText(await cueFrame(id, 2.85)), `${id} between cues`).toBe("");
    }
  });

  // Timing means something only on the machine releases are made on; shared CI runners are slower and noisy.
  it.skipIf(!!process.env.CI)(`draw a 1080 × 1920 frame within ${CAPTION_FRAME_MS} ms`, { timeout: 120_000 }, async () => {
    const slow: string[] = [];
    for (const id of LOOKS) {
      const cost = async () => (await captionFrameCost(findItem(`captions/${id}`), { props: { text: "" }, words: WORDS, cues: CUES, duration: 7.2, frames: 9 })).medianMs;
      // The better of two runs: a busy moment on the machine is not the look's cost.
      let ms = await cost();
      if (ms > CAPTION_FRAME_MS) ms = Math.min(ms, await cost());
      if (ms > CAPTION_FRAME_MS) slow.push(`${id} ${ms.toFixed(1)} ms`);
    }
    expect(slow).toEqual([]);
    // The one left out for its cost is still over the budget (when it gets fast, it can be a look again).
    expect((await captionFrameCost(findItem("captions/camera-follow"), { props: { text: "" }, words: WORDS, cues: CUES, duration: 7.2, frames: 5 })).medianMs).toBeGreaterThan(CAPTION_FRAME_MS);
  });

  it("take cues as the helpers read them: valid, in order, bounded", () => {
    const warnings: string[] = [];
    expect(cueData([{ s: 2, e: 3 }, { s: 0, e: 1 }, { s: 5, e: 4 }, { s: Number.NaN, e: 1 }], warnings)).toEqual([[0, 1], [2, 3]]);
    expect(warnings[0]).toMatch(/2 cues/);
    expect(cueData(undefined)).toBeUndefined();
    const many = Array.from({ length: MAX_CUES + 5 }, (_, i) => ({ s: i, e: i + 0.5 }));
    const capped: string[] = [];
    expect(cueData(many, capped)).toHaveLength(MAX_CUES);
    expect(capped[0]).toMatch(/first 400/);
  });
});
