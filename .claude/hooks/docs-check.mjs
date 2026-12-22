// Claude Code Stop hook: runs the related-docs check when Claude finishes a turn.
// Exit code 2 sends stderr back to Claude so it fixes the docs before stopping.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import process from "node:process";

const repositoryRoot = resolve(import.meta.dirname, "../..");

function readHookInput() {
  try {
    return JSON.parse(readFileSync(0, "utf8"));
  } catch {
    return {};
  }
}

function run(command, args) {
  return spawnSync(command, args, { cwd: repositoryRoot, encoding: "utf8" });
}

// Claude is already continuing because of this hook: never block twice in a row.
if (readHookInput().stop_hook_active) process.exit(0);

const hasMain = run("git", ["merge-base", "origin/main", "HEAD"]).status === 0;
const check = run(process.execPath, [
  resolve(repositoryRoot, "scripts/check-related-docs.mjs"),
  ...(hasMain ? ["--base", "origin/main", "--worktree"] : []),
]);

if (check.status === 1) {
  console.error(
    [
      check.stderr.trim(),
      "",
      "Update these docs as described in docs/AGENTS.md (Documentation Maintenance Protocol): re-read them, do not just bump the date.",
      "If the listed changes existed before this task, or the work is paused for the user's answer, leave them and say so.",
    ].join("\n"),
  );
  process.exit(2);
}
