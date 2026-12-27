import { answers } from "../data/answers";
import { caseStudies, studies } from "../data/research";
import { toolStages } from "../data/tools";
import { SITE } from "../data/seo";

const list = (items: string[]) => items.map((item) => `- ${item}`).join("\n");
const url = (href: string) => (href.startsWith("/") ? `${SITE}${href}` : href);
const join = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join("\n\n");

export function markdownTwins(): { route: string; body: string }[] {
  return [
    ...answers.map((item) => ({ route: `/answers/${item.slug}`, body: join(
      `# ${item.question}`, item.short,
      ...item.sections.map((section) => join(`## ${section.heading}`, section.text, section.list && list(section.list), section.code && `\`\`\`json\n${section.code}\n\`\`\``)),
      `## Free tool\n\n[${item.action.label}](${url(item.action.href)}): ${item.action.text}`,
      `## Sources\n\n${list(item.sources.map((source) => `[${source.label}](${source.href})`))}`,
      `Updated ${item.updated}.`,
    ) })),
    ...toolStages.flatMap((stage) => stage.tools).map((tool) => ({ route: `/tools/${tool.slug}`, body: join(
      `# ${tool.name}`, tool.pitch, tool.problem, `Status: ${tool.status}${tool.license ? `. License: ${tool.license}` : ""}. Price: free.`,
      tool.command && `## Run it\n\n\`\`\`bash\n${tool.command}\n\`\`\``,
      `## What it does\n\n${list(tool.points)}`, `## Know the limit\n\n${tool.limit}`,
      `## Links\n\n${list(tool.links.map((link) => `[${link.label}](${url(link.href)})`))}`,
    ) })),
    ...caseStudies.map((item) => ({ route: `/case-studies/${item.slug}`, body: join(
      `# ${item.target}`, item.hook, item.summary, `Date: ${item.date}. Status: ${item.status}.`,
      item.chain && `## What happened\n\n${list(item.chain)}`, item.impact && `## Why it matters\n\n${item.impact}`,
      item.vendorResponse && `## Vendor response\n\n${item.vendorResponse}`, item.revisit && `## Follow-up\n\n${item.revisit}`, item.scope && `## Know the limit\n\n${item.scope}`,
    ) })),
    ...studies.map((item) => ({ route: `/case-studies/${item.slug}`, body: join(
      `# ${item.target}`, item.hook, item.summary, `Date: ${item.date}.`, `## Why it matters\n\n${item.impact}`, `## Know the limit\n\n${item.scope}`,
    ) })),
  ];
}
