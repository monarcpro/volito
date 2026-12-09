/**
 * A JSON reader that remembers where everything is: the value, plus the index of each key (or array item) by
 * its path ("props.title", "audio.0"), so a finding about a field can point at its line. On bad JSON it says
 * where it stopped, which JSON.parse does not do the same way everywhere.
 */

export interface Located {
  value: unknown;
  /** Index in the text of each path's key (or array item); "" is the document. */
  at: Map<string, number>;
}

export class JsonError extends Error {
  constructor(
    message: string,
    readonly index: number,
  ) {
    super(message);
    this.name = "JsonError";
  }
}

export function locateJson(text: string): Located {
  const at = new Map<string, number>();
  let i = 0;
  const n = text.length;
  const ws = () => {
    while (i < n && /\s/.test(text[i]!)) i++;
  };
  const fail = (what: string): never => {
    throw new JsonError(i >= n ? `the file ends before ${what}` : `expected ${what}, found ${JSON.stringify(text[i])}`, Math.min(i, n));
  };
  const str = (): string => {
    const start = i;
    i++;
    let out = "";
    while (i < n && text[i] !== '"') {
      if (text[i] === "\n") fail('a closing "');
      if (text[i] === "\\") {
        const e = text[i + 1];
        if (e === "u") {
          out += String.fromCharCode(Number.parseInt(text.slice(i + 2, i + 6), 16));
          i += 6;
        } else {
          out += ({ n: "\n", t: "\t", r: "\r", b: "\b", f: "\f" } as Record<string, string>)[e ?? ""] ?? e ?? "";
          i += 2;
        }
      } else out += text[i++];
    }
    if (i >= n) {
      i = start;
      fail('a closing "');
    }
    i++;
    return out;
  };
  const value = (path: string): unknown => {
    ws();
    const c = text[i];
    if (c === "{") {
      i++;
      const obj: Record<string, unknown> = {};
      ws();
      if (text[i] === "}") {
        i++;
        return obj;
      }
      for (;;) {
        ws();
        if (text[i] !== '"') fail("a key in double quotes");
        const keyAt = i;
        const key = str();
        const p = path ? `${path}.${key}` : key;
        at.set(p, keyAt);
        ws();
        if (text[i] !== ":") fail('":" after the key');
        i++;
        obj[key] = value(p);
        ws();
        if (text[i] === ",") {
          i++;
          ws();
          if (text[i] === "}") fail("another key (a trailing comma is not JSON)");
          continue;
        }
        if (text[i] === "}") {
          i++;
          return obj;
        }
        fail('"," or "}"');
      }
    }
    if (c === "[") {
      i++;
      const arr: unknown[] = [];
      ws();
      if (text[i] === "]") {
        i++;
        return arr;
      }
      for (;;) {
        ws();
        const p = path ? `${path}.${arr.length}` : String(arr.length);
        at.set(p, i);
        arr.push(value(p));
        ws();
        if (text[i] === ",") {
          i++;
          ws();
          if (text[i] === "]") fail("another item (a trailing comma is not JSON)");
          continue;
        }
        if (text[i] === "]") {
          i++;
          return arr;
        }
        fail('"," or "]"');
      }
    }
    if (c === '"') return str();
    const m = /^(-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/.exec(text.slice(i, i + 64));
    if (!m) fail("a value");
    i += m![0].length;
    return m![0] === "true" ? true : m![0] === "false" ? false : m![0] === "null" ? null : Number(m![0]);
  };
  at.set("", 0);
  const v = value("");
  ws();
  if (i < n) fail("the end of the file");
  return { value: v, at };
}
