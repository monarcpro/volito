/**
 * Save to a folder on disk (Node). Each write replaces the file in one step (written beside it, then renamed),
 * so a crash never leaves half a document, and a copy of every saved version goes in `.volito-versions/` (the
 * newest 20 by default) to go back to.
 *
 *   import { createFsAdapter } from "@monarcpro/volito-sdk/adapters/fs";
 *   const g = editGraphic(json, { persist: createFsAdapter({ root: "./project" }), persistPath: "launch.volito.json" });
 */
import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import type { PersistAdapter } from "../persist.js";

export interface FsAdapterOptions {
  /** The folder every path is relative to. */
  root: string;
  /** How many saved versions of each file to keep (20); 0 keeps none. */
  versions?: number;
  /** Where versions go, under root (".volito-versions"). */
  versionsDir?: string;
}

export interface FsVersion {
  /** The version's name, oldest first when sorted. */
  id: string;
  /** When it was saved. */
  savedAt: Date;
}

export interface FsAdapter extends PersistAdapter {
  readonly root: string;
  /** The saved versions of a file, oldest first. */
  versions(path: string): Promise<FsVersion[]>;
  /** The text of one saved version. */
  readVersion(path: string, id: string): Promise<string>;
}

export function createFsAdapter(options: FsAdapterOptions): FsAdapter {
  const root = resolve(options.root);
  const keep = Math.max(0, Math.floor(options.versions ?? 20));
  const versionsDir = options.versionsDir ?? ".volito-versions";
  let seq = 0;

  const inside = (path: string): string => {
    if (typeof path !== "string" || !path || isAbsolute(path)) throw new Error(`"${path}" must be a path relative to ${root}`);
    const full = resolve(root, path);
    const rel = relative(root, full);
    if (!rel || rel.startsWith(`..${sep}`) || rel === ".." || isAbsolute(rel)) throw new Error(`"${path}" is outside ${root}`);
    return full;
  };
  const historyOf = (path: string) => join(root, versionsDir, relative(root, inside(path)).split(sep).join("__"));

  return {
    root,
    async read(path) {
      try {
        return await readFile(inside(path), "utf8");
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw err;
      }
    },
    async write(path, data) {
      const full = inside(path);
      await mkdir(dirname(full), { recursive: true });
      const tmp = `${full}.${process.pid}-${++seq}.tmp`;
      await writeFile(tmp, data, "utf8");
      await rename(tmp, full);
      if (!keep) return;
      const dir = historyOf(path);
      await mkdir(dir, { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      await writeFile(join(dir, `${stamp}-${String(seq).padStart(4, "0")}.json`), data, "utf8");
      const all = (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
      for (const old of all.slice(0, Math.max(0, all.length - keep))) await rm(join(dir, old), { force: true });
    },
    async versions(path) {
      try {
        const all = (await readdir(historyOf(path))).filter((f) => f.endsWith(".json")).sort();
        return all.map((f) => {
          const m = /^(\d{4}-\d{2}-\d{2}T\d{2})-(\d{2})-(\d{2})-(\d{3})Z/.exec(f);
          return { id: f.replace(/\.json$/, ""), savedAt: m ? new Date(`${m[1]}:${m[2]}:${m[3]}.${m[4]}Z`) : new Date(0) };
        });
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
        throw err;
      }
    },
    async readVersion(path, id) {
      if (!/^[\w.-]+$/.test(id)) throw new Error(`"${id}" is not a version id`);
      return readFile(join(historyOf(path), `${id}.json`), "utf8");
    },
  };
}
