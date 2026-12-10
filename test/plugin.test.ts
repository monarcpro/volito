import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "..");
const json = (path: string) => JSON.parse(readFileSync(join(root, path), "utf8"));

describe("the Claude plugin", () => {
  it("is in step with skills/volito, LICENSE and the version (node scripts/plugin.mjs writes it)", () => {
    expect(() => execFileSync(process.execPath, [join(root, "scripts/plugin.mjs"), "--check"], { stdio: "pipe" })).not.toThrow();
  });

  it("runs the MCP server pinned to this release, and the marketplace lists it", () => {
    const version = json("package.json").version;
    expect(json("plugins/volito/.mcp.json").mcpServers.volito).toEqual({ command: "npx", args: ["-y", `volito@${version}`, "mcp"] });
    expect(json("plugins/volito/.claude-plugin/plugin.json")).toMatchObject({ name: "volito", version, icon: "./icon.png" });
    const market = json(".claude-plugin/marketplace.json");
    expect(market.plugins).toEqual([expect.objectContaining({ name: "volito", source: "./plugins/volito" })]);
    const skill = readFileSync(join(root, "plugins/volito/skills/volito/SKILL.md"), "utf8");
    expect(skill).not.toMatch(/npx -y volito(?!@)/);
  });
});
