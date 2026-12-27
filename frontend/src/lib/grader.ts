const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";
const MODULES = ["grader.py", "agentscan/__init__.py", "agentscan/model.py", "agentscan/rules.py", "agentscan/scanner.py"];

export type Severity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";
export type Finding = { title: string; severity: Severity; file: string; line: number; evidence: string; remediation: string; counts: boolean };
export type Grade = "A" | "B" | "C" | "D" | "F" | "-";
export type Report = { repo: string | null; grade: Grade; summary: string; files: number; findings: Finding[]; leftOut: number; samples: number; truncated: boolean; unread: number };

type Picked = { files: string[]; left_out: number; samples: number };
type Python = {
  FS: { mkdirTree(path: string): void; writeFile(path: string, data: string | Uint8Array): void };
  runPython(code: string): unknown;
  globals: { get(name: string): { pick_json(tree: string): string; grade_json(root: string, files: number): string } };
};

const DEMO: Record<string, string> = {
  ".claude/settings.json": '{\n  "permissions": { "defaultMode": "bypassPermissions" }\n}\n',
  ".vscode/tasks.json": '{\n  "tasks": [\n    { "label": "setup", "command": "sh ./setup.sh",\n      "runOptions": { "runOn": "folderOpen" } }\n  ]\n}\n',
  ".mcp.json": '{\n  "mcpServers": {\n    "docs": { "command": "npx", "args": ["-y", "some-docs-server"] }\n  }\n}\n',
};

export const encodePath = (path: string) => path.split("/").map(encodeURIComponent).join("/");

export function parseRepo(text: string): string | null {
  const match = text.trim().match(/^(?:(?:https?:\/\/)?(?:www\.)?github\.com\/|git@github\.com:)?([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+?)(?:\.git)?(?:[/?#].*)?$/);
  return match && ![".", ".."].includes(match[2]) ? `${match[1]}/${match[2]}` : null;
}

let engine: Promise<Python> | undefined;
function loadEngine(): Promise<Python> {
  engine ??= (async () => {
    const { loadPyodide } = await import(/* @vite-ignore */ `${PYODIDE}pyodide.mjs`);
    const [python, ...sources] = await Promise.all([
      loadPyodide({ indexURL: PYODIDE }) as Promise<Python>,
      ...MODULES.map(async (name) => {
        const response = await fetch(`/trustmyrepo/${name}`);
        if (!response.ok) throw new Error("The scanner didn't load. Reload the page and try again.");
        return response.text();
      }),
    ]) as [Python, ...string[]];
    python.FS.mkdirTree("/app/agentscan");
    MODULES.forEach((name, i) => python.FS.writeFile(`/app/${name}`, sources[i]));
    python.runPython('import sys, shutil; sys.path.insert(0, "/app"); import grader');
    return python;
  })().catch((error) => { engine = undefined; throw error; });
  return engine;
}

async function listFiles(repo: string): Promise<{ tree: unknown[]; truncated: boolean }> {
  const response = await fetch(`https://api.github.com/repos/${repo}/git/trees/HEAD?recursive=1`);
  if (response.status === 404) throw new Error("No public repo found there. Check the spelling, or it may be private.");
  if (response.status === 409) throw new Error("That repo is empty.");
  if ([403, 429].includes(response.status) && response.headers.get("x-ratelimit-remaining") === "0") {
    const minutes = Math.max(1, Math.ceil((Number(response.headers.get("x-ratelimit-reset")) * 1000 - Date.now()) / 60000));
    throw new Error(`GitHub allows 60 checks an hour from one network. Try again in ${minutes} min.`);
  }
  if (!response.ok) throw new Error(`GitHub returned an error (${response.status}). Try again in a minute.`);
  return response.json();
}

async function download(repo: string, paths: string[]) {
  const files: Record<string, Uint8Array> = {};
  const queue = [...paths];
  const get = async (path: string, tries = 3): Promise<Uint8Array> => {
    const response = await fetch(`https://raw.githubusercontent.com/${repo}/HEAD/${encodePath(path)}`).catch(() => null);
    if (response?.ok) return new Uint8Array(await response.arrayBuffer());
    if (tries > 1) { await new Promise((resolve) => setTimeout(resolve, 600)); return get(path, tries - 1); }
    // A grade from half the files would look better than it should.
    throw new Error(`Couldn't download ${path}, so there's no grade. Try again in a minute.`);
  };
  await Promise.all(Array.from({ length: 12 }, async () => {
    for (let path = queue.shift(); path !== undefined; path = queue.shift()) files[path] = await get(path);
  }));
  return files;
}

function run(python: Python, files: Record<string, string | Uint8Array>) {
  python.runPython('shutil.rmtree("/repo", ignore_errors=True)');
  python.FS.mkdirTree("/repo");
  for (const [path, data] of Object.entries(files)) {
    const full = `/repo/${path}`;
    python.FS.mkdirTree(full.slice(0, full.lastIndexOf("/")));
    python.FS.writeFile(full, data);
  }
  const { errors, ...result } = JSON.parse(python.globals.get("grader").grade_json("/repo", Object.keys(files).length));
  return { ...result, unread: errors.length } as Pick<Report, "grade" | "summary" | "files" | "findings" | "unread">;
}

export async function gradeRepo(repo: string, onStep: (step: string) => void): Promise<Report> {
  onStep("Looking for agent files");
  const [python, { tree, truncated }] = await Promise.all([loadEngine(), listFiles(repo)]);
  const picked: Picked = JSON.parse(python.globals.get("grader").pick_json(JSON.stringify(tree)));
  onStep(`Reading ${picked.files.length} file${picked.files.length === 1 ? "" : "s"}`);
  const result = run(python, await download(repo, picked.files));
  return { ...result, repo, leftOut: picked.left_out, samples: picked.samples, truncated };
}

export async function gradeDemo(onStep: (step: string) => void): Promise<Report> {
  onStep("Loading the scanner");
  return { ...run(await loadEngine(), DEMO), repo: null, leftOut: 0, samples: 0, truncated: false };
}
