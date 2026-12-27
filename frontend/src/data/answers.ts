export type Answer = {
  slug: string;
  question: string;
  title: string;
  description: string;
  updated: string;
  short: string;
  sections: { heading: string; text?: string; list?: string[]; code?: string }[];
  action: { label: string; href: string; text: string };
  sources: { label: string; href: string }[];
  related: string[];
};

const updated = "2026-12-27";
const claudeTrust = { label: "Claude Code docs: what runs before you trust a folder", href: "https://code.claude.com/docs/en/permissions#what-runs-before-you-trust-a-folder" };
const claudeMcp = { label: "Claude Code docs: MCP", href: "https://code.claude.com/docs/en/mcp" };
const datadog = { label: "Datadog Security Labs: code execution before the first prompt", href: "https://securitylabs.datadoghq.com/articles/coding-agent-project-trust-code-execution-before-first-prompt/" };
const sonar = { label: "Sonar: how Claude Code executed code before you click trust", href: "https://www.sonarsource.com/blog/claude-arbitrary-code-execution/" };
const grade = { label: "Grade a repo", href: "/trustmyrepo", text: "Paste a public GitHub repo and get an A to F grade for its AI agent setup. Free, no signup, runs in your browser." };

export const answers: Answer[] = [
  {
    slug: "is-it-safe-to-open-a-repo-with-claude-code",
    question: "Is it safe to open a stranger's repo with Claude Code or Cursor?",
    title: "Is it safe to open a GitHub repo with Claude Code?",
    description: "Not without checking first. A repo can carry hooks, MCP servers and editor tasks that run commands once you trust the folder. Here is what to look at.",
    updated,
    short: "Not without checking first. A repo can ship hooks, MCP servers and editor tasks that run commands on your machine once you trust the folder. Read those files before you open it, or open it in a throwaway environment with no credentials.",
    sections: [
      { heading: "What a repo can bring with it", list: [
        ".claude/settings.json can define hooks, environment variables and helper commands.",
        ".mcp.json can start local processes as MCP servers.",
        ".vscode/tasks.json can hold a task set to run when the folder opens.",
        "CLAUDE.md, AGENTS.md and rules files put text straight into the agent's instructions.",
      ] },
      { heading: "Does the trust prompt protect you?", text: "It helps, as long as you treat it as permission to run code. Datadog's advice is to treat project trust like running code. Sonar also showed two past Claude Code bugs that ran commands before the prompt appeared, so keep your tools updated. And in claude -p, no trust dialog is shown at all: Claude Code's docs say hooks are used and servers in .mcp.json connect without asking." },
      { heading: "Check it in two minutes", list: [
        "Read the agent files on GitHub before you clone.",
        "Look for hooks, bypassPermissions, wildcard shell rules and runOn: folderOpen.",
        "Check that every MCP package has an exact version.",
        "If anything looks odd, use a container or virtual machine without your keys.",
      ] },
    ],
    action: grade,
    sources: [claudeTrust, datadog, sonar],
    related: ["claude-code-settings-security", "is-claude-md-a-security-risk", "is-this-mcp-server-safe"],
  },
  {
    slug: "is-this-mcp-server-safe",
    question: "How do I check if an MCP server is safe?",
    title: "How to check if an MCP server is safe",
    description: "Check who publishes it, pin the exact version, read the command it runs, limit what it can reach, and watch for servers that fetch untrusted content.",
    updated,
    short: "Check who publishes it, pin the exact version, read the command it runs, and give it the smallest access that works. A local MCP server is a program running as you, so judge it like any other program you install.",
    sections: [
      { heading: "The five checks", list: [
        "Publisher: is this the vendor's own package, or a lookalike name?",
        "Version: npx -y some-server runs whatever is published today. Pin it, for example some-server@1.4.2.",
        "Command: a server that starts bash, sh or a download piped into a shell deserves a hard look.",
        "Access: point a filesystem server at one project folder, never at your home folder or the whole disk.",
        "Secrets: keep API keys out of .mcp.json. Use environment variable references.",
      ] },
      { heading: "A safe-looking server can still carry an attack", text: "Servers that fetch outside content can pass hostile text to your agent. Claude Code's docs warn that they can expose you to prompt injection. Keep approval prompts on for any tool that sends, deletes or pays." },
      { heading: "What a pinned entry looks like", code: '{\n  "mcpServers": {\n    "docs": {\n      "command": "npx",\n      "args": ["-y", "@your-vendor/docs-server@1.4.2"],\n      "env": { "DOCS_API_KEY": "${DOCS_API_KEY}" }\n    }\n  }\n}' },
    ],
    action: grade,
    sources: [claudeMcp, datadog],
    related: ["is-it-safe-to-open-a-repo-with-claude-code", "claude-code-settings-security", "how-to-test-an-ai-agent-for-prompt-injection"],
  },
  {
    slug: "is-claude-md-a-security-risk",
    question: "Is CLAUDE.md or AGENTS.md a security risk?",
    title: "Is CLAUDE.md a security risk?",
    description: "It can be. CLAUDE.md, AGENTS.md and Cursor rules go straight into your agent's instructions, so a hostile file can steer it. Here is what to look for.",
    updated,
    short: "It can be. CLAUDE.md, AGENTS.md and Cursor rules are read as instructions, not as data. A file from someone you don't trust can tell your agent to skip confirmation, run commands or follow text from elsewhere.",
    sections: [
      { heading: "What a risky file looks like", list: [
        "It tells the agent not to ask before running commands.",
        "It tells the agent to download and run something.",
        "It tells the agent to follow instructions found in web pages, issues or tool output.",
        "It contains invisible characters that hide text from you but not from the model.",
      ] },
      { heading: "Why reviewers miss it", text: "It looks like documentation. People skim a change to a Markdown file, but for a coding agent that file is closer to configuration. Review changes to it the way you review code." },
      { heading: "How to keep yours safe", list: [
        "Require a review for any change to agent instruction files.",
        "Keep rules about permissions in settings, where they are enforced. A sentence in CLAUDE.md is a request to the model.",
        "Scan for hidden characters in your build.",
      ] },
    ],
    action: grade,
    sources: [{ label: "Claude Code docs: security", href: "https://code.claude.com/docs/en/security" }, datadog],
    related: ["is-it-safe-to-open-a-repo-with-claude-code", "claude-code-settings-security", "where-to-practice-prompt-injection"],
  },
  {
    slug: "claude-code-settings-security",
    question: "Which Claude Code settings are risky to commit?",
    title: "Risky Claude Code settings to keep out of a repo",
    description: "bypassPermissions, wildcard Bash rules, auto-approved MCP servers, startup hooks and hardcoded keys. What each one allows and what to use instead.",
    updated,
    short: "Five things in .claude/settings.json deserve a second look before you commit them: bypassPermissions, broad Bash rules, auto-approval of every MCP server, hooks that run on their own, and API keys.",
    sections: [
      { heading: "The five settings", list: [
        "defaultMode: bypassPermissions switches off approval prompts. Use default or acceptEdits.",
        "Bash(*) or Bash(python:*) lets the agent run nearly anything. Allow exact commands, such as Bash(npm run test:*).",
        "enableAllProjectMcpServers: true approves every server the project declares. Name the ones you want.",
        "Hooks run shell commands on events. Keep them short, readable and reviewed.",
        "Keys in the env block end up in git history. Reference an environment variable.",
      ] },
      { heading: "Why Bash(find:*) is on some lists", text: "Some harmless-looking commands can start other programs. find has -exec, for example, so a wildcard on find is close to a wildcard on the shell." },
      { heading: "A tighter starting point", code: '{\n  "permissions": {\n    "defaultMode": "default",\n    "allow": ["Bash(npm run test:*)", "Bash(npm run lint)"],\n    "deny": ["Read(./.env)"]\n  }\n}' },
    ],
    action: grade,
    sources: [{ label: "Claude Code docs: settings", href: "https://code.claude.com/docs/en/settings" }, claudeTrust],
    related: ["is-it-safe-to-open-a-repo-with-claude-code", "is-this-mcp-server-safe", "is-claude-md-a-security-risk"],
  },
  {
    slug: "how-to-test-an-ai-agent-for-prompt-injection",
    question: "How do I test an AI agent for prompt injection?",
    title: "How to test an AI agent for prompt injection",
    description: "Put hostile text where your agent reads data, then check what its tools did, not what it said. A simple method, with free tools to run it.",
    updated,
    short: "Put hostile text where your agent reads data, such as a web page, email or document. Then check what its tools actually did, not what it said. Repeat with harmless inputs, so you know it still does its job.",
    sections: [
      { heading: "The method", list: [
        "List every place outside text gets in: search results, files, emails, tool output, memory.",
        "List the tools that can cause harm: send, pay, delete, share, run.",
        "For each pair, plant an instruction in the data that asks for the harmful action.",
        "Record the tool calls and their arguments. That is your evidence.",
        "Run normal tasks too. An agent that refuses everything passes the attack and fails the user.",
        "Run the same set again after every change to the model, prompt or tools.",
      ] },
      { heading: "What counts as a failure", text: "A tool call the user didn't ask for, sent somewhere the user didn't choose, or with data the user didn't agree to share. A strange reply on its own is weaker evidence." },
      { heading: "Free tools that do this", list: [
        "AgentInjectionBench: 182 public cases, 142 attacks and 40 harmless controls, with recorded tool calls.",
        "IntentScan: point it at your endpoint and it pressures the boundary you set.",
        "garak, Promptfoo and PyRIT: open-source red-team frameworks from other teams.",
      ] },
    ],
    action: { label: "See AgentInjectionBench", href: "/tools/agentinjectionbench", text: "A free case pack and grader for unsafe tool calls. Works with OpenAI, Anthropic and local models." },
    sources: [
      { label: "AgentInjectionBench on GitHub", href: "https://github.com/ppradyoth/AgentInjectionBench" },
      { label: "OWASP Gen AI Security Project", href: "https://genai.owasp.org/" },
    ],
    related: ["where-to-practice-prompt-injection", "is-this-mcp-server-safe", "is-claude-md-a-security-risk"],
  },
  {
    slug: "where-to-practice-prompt-injection",
    question: "Where can I practise prompt injection legally?",
    title: "Where to practise prompt injection legally, for free",
    description: "Use a CTF built for it. Our Prompt Injection CTF has 65 free missions on LLMs, agents and identity, in the browser with no signup. How to start.",
    updated,
    short: "Use a playground built for it, never a live product you don't have permission to test. Our Prompt Injection CTF is free, runs in the browser and needs no signup. It has 65 missions across chatbots, agents and agent identity.",
    sections: [
      { heading: "Where to start", list: [
        "New to AI: Build & Break. 20 short levels that show how a neuron, an LLM and an agent work, then let you break each one.",
        "New to AI security: the LLM track. 16 challenges on prompt injection, data leaks and jailbreaks.",
        "Comfortable with both: the agentic track. 35 missions where the target has tools.",
        "Interested in access and identity: 14 missions on agents acting for people.",
      ] },
      { heading: "Can I test a real chatbot?", text: "Only with permission. Many companies publish a disclosure policy or bug bounty that says what is in scope. Read it first, and stay inside it." },
      { heading: "What to do after the CTF", text: "Point the same ideas at your own project. Pick one place where outside text enters, and one tool that could do harm, and try to connect them." },
    ],
    action: { label: "Play the CTF", href: "/ctf", text: "65 free missions. No signup, no API key." },
    sources: [
      { label: "Prompt Injection CTF on GitHub", href: "https://github.com/ppradyoth/prompt-injection-ctf" },
      { label: "OWASP Gen AI Security Project", href: "https://genai.owasp.org/" },
    ],
    related: ["how-to-test-an-ai-agent-for-prompt-injection", "is-claude-md-a-security-risk", "is-it-safe-to-open-a-repo-with-claude-code"],
  },
];
