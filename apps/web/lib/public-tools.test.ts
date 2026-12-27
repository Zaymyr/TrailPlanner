import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { PUBLIC_TOOLS, TOOLS_HUB_PATH, isPublicToolPath } from "./public-tools";

describe("public tools", () => {
  it("lists only tools that have a page", () => {
    const appDirectory = path.resolve(__dirname, "../app");
    for (const toolPath of [TOOLS_HUB_PATH, ...PUBLIC_TOOLS.map((tool) => tool.path)]) {
      expect(existsSync(path.join(appDirectory, toolPath, "page.tsx"))).toBe(true);
    }
  });

  it("keeps the menu entry active on the hub, the tools and their sub-pages only", () => {
    for (const pathname of ["/outils", "/calculateur-km-effort", "/calculateur-glucides-trail/integrer"]) {
      expect(isPublicToolPath(pathname)).toBe(true);
    }
    for (const pathname of ["/", "/race-planner", "/courses/outils", "/calculateur-km-effort-bis"]) {
      expect(isPublicToolPath(pathname)).toBe(false);
    }
  });
});
