import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { publicRoutes, render, getControls, getStages, getBuilds, getPosts, markdownTwins } from "../dist-ssr/entry-server.js";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const template = readFileSync(join(dist, "index.html"), "utf8");
const site = "https://knowyourai.live";
const escape = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);

const twins = markdownTwins();
const twinRoutes = new Set(twins.map((twin) => twin.route));
const imagePath = (path) => `/og/${path === "/" ? "home" : path.slice(1).replaceAll("/", "-")}.png`;

function wrap(text, width) {
  return text.split(" ").reduce((lines, word) => {
    const last = lines.at(-1);
    if (last && `${last} ${word}`.length <= width) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
    return lines;
  }, []);
}

async function socialImage(seo) {
  const title = seo.path === "/" ? "Know your AI. Live." : seo.title.replace(/ \| KnowYourAI$/, "");
  const size = title.length > 42 ? 66 : 80;
  const lines = wrap(title, Math.floor(1950 / size)).slice(0, 4);
  const text = wrap(seo.description, 66).slice(0, 2);
  if (wrap(seo.description, 66).length > 2) text[1] = `${text[1].replace(/[.,]?$/, "")}…`;
  const font = 'font-family="Avenir Next, Helvetica Neue, Arial, sans-serif"';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#fbf9f4"/><rect width="1200" height="10" fill="#2563eb"/>
<text x="72" y="104" ${font} font-size="34" font-weight="600" fill="#1a1a1a">knowyour<tspan fill="#2563eb">ai</tspan></text>
${lines.map((line, i) => `<text x="70" y="${230 + i * size * 1.14}" ${font} font-size="${size}" font-weight="700" letter-spacing="-2" fill="#1a1a1a">${escape(line)}</text>`).join("")}
${lines.length < 4 ? text.map((line, i) => `<text x="72" y="${520 + i * 42}" ${font} font-size="31" fill="#62625f">${escape(line)}</text>`).join("") : ""}</svg>`;
  await sharp(Buffer.from(svg)).png({ palette: true }).toFile(join(dist, imagePath(seo.path)));
}

function head(seo) {
  const url = `${site}${seo.path}`;
  return [
    `<title>${escape(seo.title)}</title>`,
    `<meta name="description" content="${escape(seo.description)}">`,
    `<link rel="canonical" href="${escape(url)}">`,
    `<meta property="og:title" content="${escape(seo.title)}">`,
    `<meta property="og:description" content="${escape(seo.description)}">`,
    `<meta property="og:url" content="${escape(url)}">`,
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="KnowYourAI">',
    `<meta property="og:image" content="${site}${seo.noindex ? "/og-image.png" : imagePath(seo.path)}">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    `<meta property="og:image:alt" content="${escape(seo.title)}">`,
    ...(twinRoutes.has(seo.path) ? [`<link rel="alternate" type="text/markdown" href="${escape(url)}.md">`] : []),
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="robots" content="${seo.noindex ? "noindex" : "index, follow, max-image-preview:large"}">`,
    ...(seo.jsonLd ?? []).map((data) => `<script type="application/ld+json" data-gd-seo>${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`),
  ].join("\n");
}

async function page(route) {
  const result = await render(route).catch((error) => {
    throw new Error(`Prerender failed for ${route}`, { cause: error });
  });
  if (!result.seo) throw new Error(`Missing SEO metadata for ${route}`);
  return result;
}

if (!template.includes("<!--head-->") || !template.includes('<div id="root"></div>')) {
  throw new Error("The HTML template must contain <!--head--> and an empty #root");
}

const root = await page("/");
writeFileSync(join(dist, "app.html"), template.replace("<!--head-->", () => head({ ...root.seo, noindex: true })));
const records = [];

for (const route of publicRoutes()) {
  const result = route === "/" ? root : await page(route);
  const path = join(dist, route === "/" ? "index.html" : `${route.slice(1)}.html`);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, template.replace("<!--head-->", () => head(result.seo))
    .replace('<div id="root"></div>', () => `<div id="root">${result.html}</div>`));
  records.push({ route, ...result.seo });
  console.log(`Prerendered ${route}`);
}

const notFound = await page("/__404__");
writeFileSync(join(dist, "404.html"), template.replace("<!--head-->", () => head({ ...notFound.seo, noindex: true }))
  .replace('<div id="root"></div>', () => `<div id="root">${notFound.html}</div>`));

const indexable = records.filter((record) => !record.noindex);
mkdirSync(join(dist, "og"), { recursive: true });
await Promise.all(indexable.map(socialImage));
for (const { route, body } of twins) writeFileSync(join(dist, `${route.slice(1)}.md`), `${body}\n`);
const content = new Map([
  ...getControls().map((item) => [`/guide/controls/${item.slug}`, item]),
  ...getStages().map((item) => [`/guide/stage/${item.slug}`, item]),
  ...getBuilds().map((item) => [`/guide/build/${item.slug}`, item]),
  ...getPosts().map((item) => [`/blog/${item.slug}`, item]),
]);
const reviewedGuide = [...content].filter(([route, item]) => route.startsWith("/guide/") && item.meta.review === "reviewed");
for (const [route, item] of reviewedGuide) {
  const path = join(dist, `${route.slice(1)}.md`);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `# ${item.meta.title}\n\n${item.body}\n`);
}
writeFileSync(join(dist, "llms-full.txt"), ["# KnowYourAI", ...reviewedGuide.map(([route, item]) =>
  `# ${item.meta.title}\n\nSource: ${site}${route}\n\n${item.body}`),
  ...twins.map(({ route, body }) => body.replace("\n\n", `\n\nSource: ${site}${route}\n\n`))].join("\n\n") + "\n");

const agentDirectory = join(dist, "agent");
mkdirSync(agentDirectory, { recursive: true });
const rules = getControls().filter((item) => item.meta.review === "reviewed")
  .map((item) => `- ${item.meta.agent_rule.replace(/\s+/g, " ").trim()} (${site}/guide/controls/${item.slug})`);
const agentBody = `# AI safety rules (knowyourai.live)\n\n${rules.join("\n")}\n`;
const agentDescription = "Use when building or reviewing LLM features, agents, RAG, tool calls and MCP servers.";
writeFileSync(join(agentDirectory, "AGENTS.md"), agentBody);
writeFileSync(join(agentDirectory, "SKILL.md"), `---\nname: knowyourai-safe-ai\ndescription: ${agentDescription}\n---\n\n${agentBody}`);
writeFileSync(join(agentDirectory, "knowyourai.mdc"), `---\ndescription: ${agentDescription}\nalwaysApply: false\n---\n\n${agentBody}`);
const urls = indexable.map((record) => {
  const updated = content.get(record.route)?.meta.updated;
  return `  <url><loc>${escape(`${site}${record.route}`)}</loc>${updated ? `<lastmod>${escape(updated)}</lastmod>` : ""}</url>`;
});
writeFileSync(join(dist, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`);

const sections = [
  ["Answers", (route) => route.startsWith("/answers")],
  ["Guide", (route) => route.startsWith("/guide") || ["/checklist", "/agent"].includes(route)],
  ["Tools", (route) => route.startsWith("/tools") || ["/intentscan", "/enforce", "/trustmyrepo"].includes(route)],
  ["Research", (route) => route.startsWith("/case-studies") || route.startsWith("/blog") || route === "/research"],
];
const markdownTitle = (value) => value.replace(/[\[\]]/g, "\\$&");
writeFileSync(join(dist, "llms.txt"), [
  "# KnowYourAI",
  "> Free AI security tools, a free prompt injection CTF, and published research on real AI products. No signup needed for the tools below.",
  `## Start here\n\n- [Trust My Repo](${site}/trustmyrepo): paste a public GitHub repo and get an A to F grade for its AI agent setup (CLAUDE.md, AGENTS.md, MCP servers, Cursor, Copilot)\n- [Prompt Injection CTF](${site}/ctf): 65 free browser missions on LLM, agent and identity attacks\n- [Build & Break](${site}/ctf/build-break): 20 short levels on how neural networks, LLMs and agents work, and how each one is attacked\n- [Full text of the site](${site}/llms-full.txt): every answer, tool and case study in one file`,
  ...sections.map(([title, includes]) => `## ${title}\n\n${indexable.filter((record) => includes(record.route))
    .map((record) => `- [${markdownTitle(record.title)}](${site}${record.route}${twinRoutes.has(record.route) ? ".md" : ""}): ${record.description}`).join("\n")}`),
].join("\n\n") + "\n");
