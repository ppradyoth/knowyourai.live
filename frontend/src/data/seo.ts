export const SITE = "https://knowyourai.live";

export const toolTitles: Record<string, string> = {
  "knowyourai": "knowyourai: check a local model is what it claims",
  "agentscan": "agentscan: scan MCP configs and CLAUDE.md for risks",
  "trustmyrepo": "Trust My Repo: how the AI agent setup grade works",
  "agent-supply-chain-guard": "Agent Supply Chain Guard: scan skills and MCP manifests",
  "jev-guard": "jev-guard: find AI guardrails that fail open",
  "agentinjectionbench": "AgentInjectionBench: test agents for prompt injection",
  "weighted-safety-refusal": "Weighted Safety Refusal: an LLM safety metric",
  "yolobench": "YOLOBench: does your coding agent ask first?",
  "intentscan": "IntentScan: test an AI endpoint for risky behaviour",
  "intentenforce": "IntentEnforce: intent policies for LLM prompts",
  "railproof": "Railproof: deny-by-default rules for agent tool calls",
  "prompt-injection-ctf": "Prompt Injection CTF: free AI hacking practice",
  "build-and-break": "Build & Break: learn how AI works by breaking it",
  "intent-drift-playbook": "Intent Drift Playbook: multi-turn jailbreaks explained",
  "ai-security-resources": "AI security resources: a curated learning list",
};

export const caseTitles: Record<string, string> = {
  "jack-and-jill": "Jack & Jill AI case study: RAG context spoofing",
  "notion-ai": "Notion AI prompt injection case study",
  "priceline-penny": "Priceline Penny case study: AI agent tool abuse",
  "brave-leo": "Brave Leo case study: memory injection",
  "claude-code": "Claude Code case study: a credential pushed to a repo",
  "reddit-answers": "Reddit Answers prompt injection case study",
  "harvey-labs": "Harvey Labs case study: hijacking an LLM judge",
  "hackerone-hai": "HackerOne Hai case study: model disclosure",
  "codeant-ai-benchmark": "CodeAnt AI benchmark: 11 of 16 patterns caught",
  "food-delivery-chatbot": "AI support chatbot claimed a credit it never gave",
};

export function brief(text: string, max = 158): string {
  let result = "";
  for (const sentence of text.match(/[^.!?]+[.!?]+(?=\s|$)|\S[^.!?]*$/g) ?? [text]) {
    const next = `${result} ${sentence.trim()}`.trim();
    if (next.length > max) break;
    result = next;
  }
  return result.length >= 80 || result.length === text.length ? result : `${text.slice(0, max - 1).replace(/[\s,;:]+\S*$/, "")}…`;
}

export const breadcrumb = (...trail: [name: string, path: string][]) => ({
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: [["Home", "/"], ...trail].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE}${path}` })),
});
