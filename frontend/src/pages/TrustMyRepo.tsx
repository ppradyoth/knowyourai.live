import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import CopyButton from "../components/CopyButton";
import SEO from "../components/SEO";
import Section from "../components/Section";
import { encodePath, gradeDemo, gradeRepo, parseRepo, type Finding, type Report, type Severity } from "../lib/grader";

const PAGE = "https://knowyourai.live/trustmyrepo";
const LABEL: Record<Severity, string> = { CRITICAL: "Critical", HIGH: "High", MEDIUM: "Medium", LOW: "Low", INFO: "Note" };
const SHOWN = 6;

const checks = [
  { title: "Runs without asking", text: "Hooks, startup commands and editor tasks that fire when you open the folder." },
  { title: "Skips your approval", text: "Permission bypass flags, wildcard shell access and auto-approved tools." },
  { title: "Loads strangers' code", text: "MCP servers with no pinned version, or fetched over plain HTTP." },
  { title: "Hides instructions", text: "Invisible text and risky orders inside CLAUDE.md, AGENTS.md and rules files." },
  { title: "Leaks keys", text: "Tokens and passwords left behind in agent config files." },
  { title: "Reads every agent's config", text: "Claude Code, Cursor, Copilot, Codex, Gemini, Windsurf, Cline, Roo, VS Code and more." },
];

const scale = [
  { grade: "A", text: "No risky settings found." },
  { grade: "B", text: "One to three medium risks." },
  { grade: "C", text: "One or two high risks, or four or more medium ones." },
  { grade: "D", text: "Three or more high risks." },
  { grade: "F", text: "At least one critical risk, such as a leaked key or approvals switched off." },
];

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

function Findings({ findings, repo }: { findings: Finding[]; repo: string | null }) {
  const groups = new Map<string, Finding[]>();
  for (const finding of findings) {
    const key = finding.severity + finding.title;
    groups.set(key, [...(groups.get(key) ?? []), finding]);
  }
  return <ol className="gd-tmr-findings">{[...groups].map(([key, group]) => <li key={key}>
    <span className={`gd-tmr-severity gd-tmr-${group[0].severity.toLowerCase()}`}>{LABEL[group[0].severity]}</span>
    <div>
      <h3>{group[0].title}</h3>
      <p>{group[0].remediation}</p>
      <ul>
        {group.slice(0, SHOWN).map((finding, i) => {
          const where = `${finding.file}:${finding.line}`;
          return <li key={i}>
            {repo ? <a href={`https://github.com/${repo}/blob/HEAD/${encodePath(finding.file)}?plain=1#L${finding.line}`} target="_blank" rel="noopener noreferrer">{where}</a> : <span>{where}</span>}
            <code>{finding.evidence}</code>
          </li>;
        })}
        {group.length > SHOWN && <li>and {group.length - SHOWN} more</li>}
      </ul>
    </div>
  </li>)}</ol>;
}

function Badge({ repo, grade }: { repo: string; grade: string }) {
  const code = `[![AI agent setup: ${grade}](${PAGE}/badge/${grade}.svg)](${PAGE}?repo=${repo})`;
  const post = `${repo} got ${grade === "A" ? "an A" : "a B"} for its AI agent setup. What does yours get?`;
  return <div className="gd-tmr-badge">
    <div>
      <h3>Your repo? Show the grade.</h3>
      <p>Paste this into your README. Anyone who clicks the badge gets a fresh check, so an old grade can't hide a new problem.</p>
      <img src={`/trustmyrepo/badge/${grade}.svg`} alt={`AI agent setup: ${grade}`} width="132" height="20" />
      <div className="hero-actions">
        <a className="button-secondary" target="_blank" rel="noopener noreferrer" href={`https://x.com/intent/post?text=${encodeURIComponent(post)}&url=${encodeURIComponent(PAGE)}`}>Post on X ↗</a>
        <a className="button-secondary" target="_blank" rel="noopener noreferrer" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(PAGE)}`}>Share on LinkedIn ↗</a>
      </div>
    </div>
    <div className="terminal">
      <div className="terminal-bar"><span className="terminal-dots" aria-hidden="true"><i /><i /><i /></span><CopyButton text={code} label="Copy badge" /></div>
      <pre className="terminal-body"><code>{code}</code></pre>
    </div>
  </div>;
}

function ReportCard({ report }: { report: Report }) {
  const { repo, grade, findings } = report;
  const counted = findings.filter((finding) => finding.counts);
  const minor = findings.filter((finding) => !finding.counts);
  const partial = report.leftOut > 0 || report.truncated || report.unread > 0;
  const facts = [
    `${plural(report.files, "agent file")} checked`,
    report.leftOut > 0 && `${report.leftOut} skipped, over the limit`,
    report.samples > 0 && `${report.samples} in test or example folders not counted`,
    report.truncated && "GitHub only listed part of this very large repo",
    report.unread > 0 && `${report.unread} couldn't be read`,
  ].filter(Boolean);
  return <>
    <div className="gd-tmr-verdict">
      <span className="gd-tmr-letter" data-grade={grade} aria-label={grade === "-" ? "No grade" : `Grade ${grade}`}>{grade === "-" ? "–" : grade}</span>
      <div>
        <p className="gd-tmr-repo">{repo ?? "example/bad-repo (made up)"}</p>
        <h2>{report.truncated && grade === "-" ? "Too big for GitHub to list in full, and no agent files showed up in the part we got." : report.summary}</h2>
        <p className="gd-tmr-facts">{facts.join(" · ")}</p>
      </div>
    </div>
    {counted.length > 0 && <Findings findings={counted} repo={repo} />}
    {minor.length > 0 && <details className="gd-tmr-minor"><summary>{plural(minor.length, "smaller note")}, not counted in the grade</summary><Findings findings={minor} repo={repo} /></details>}
    {repo && !partial && (grade === "A" || grade === "B") && <Badge repo={repo} grade={grade} />}
  </>;
}

export default function TrustMyRepo() {
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState("");
  const [step, setStep] = useState("");
  const [error, setError] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const busy = useRef(false);
  const card = useRef<HTMLElement>(null);

  const check = async (work: (onStep: (step: string) => void) => Promise<Report>) => {
    if (busy.current) return;
    busy.current = true;
    setError("");
    setReport(null);
    try { setReport(await work(setStep)); }
    catch (problem) { setError(problem instanceof TypeError ? "Couldn't connect. Check your internet and try again." : (problem as Error).message); }
    finally { busy.current = false; setStep(""); }
  };

  useEffect(() => {
    const linked = parseRepo(params.get("repo") ?? "");
    if (!linked) return;
    setText(linked);
    check((onStep) => gradeRepo(linked, onStep));
  }, []);

  useEffect(() => {
    if (!report) return;
    card.current?.focus({ preventScroll: true });
    card.current?.scrollIntoView({ behavior: "instant", block: "start" });
  }, [report]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy.current) return;
    const repo = parseRepo(text);
    if (!repo) { setReport(null); setError("That doesn't look like a GitHub repo. Try owner/repo."); return; }
    setParams({ repo }, { replace: true, preventScrollReset: true });
    check((onStep) => gradeRepo(repo, onStep));
  };

  return <>
    <SEO
      title="Trust My Repo: grade a repo's AI agent setup"
      description="Paste a public GitHub repo and get an A to F grade for its AI agent setup: CLAUDE.md, AGENTS.md, MCP servers, Cursor and Copilot. Free, in your browser."
      path="/trustmyrepo"
      jsonLd={[{ "@context": "https://schema.org", "@type": "WebApplication", name: "Trust My Repo", url: PAGE, applicationCategory: "SecurityApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: 0, priceCurrency: "USD" } }]}
    />
    <section className="section gd-tmr-hero">
      <div>
        <p className="eyebrow">Trust My Repo · Free</p>
        <h1>Trust my repo? <span>Prove it.</span></h1>
        <p className="gd-tmr-lede">Repos now ship settings that tell Claude Code, Cursor and Copilot what to run. Paste one and see how safe those settings are, graded A to F.</p>
        <form onSubmit={submit} className="gd-tmr-form">
          <label htmlFor="gd-tmr-repo">Public GitHub repo</label>
          <div>
            <input id="gd-tmr-repo" value={text} onChange={(event) => setText(event.target.value)} placeholder="owner/repo or a GitHub link" autoComplete="off" autoCapitalize="off" spellCheck={false} required />
            <button type="submit" className="button-primary" disabled={!!step}>{step ? "Grading…" : "Grade it"}</button>
          </div>
        </form>
        <p className={error ? "gd-tmr-status gd-tmr-error" : "gd-tmr-status"} role="status" aria-live="polite">{error || (step && `${step}…`)}</p>
        <p className="field-hint">No signup. It runs in your browser, and only you see the grade.</p>
      </div>
      <div className="gd-tmr-sample">
        <div className="gd-tmr-sample-top"><span className="gd-tmr-letter" data-grade="F" aria-hidden="true">F</span><div><p className="gd-tmr-repo">example/bad-repo</p><strong>Don't open this with an agent.</strong></div></div>
        <ul>
          <li><span className="gd-tmr-severity gd-tmr-critical">Critical</span>Approval prompts switched off</li>
          <li><span className="gd-tmr-severity gd-tmr-high">High</span>A task runs when the folder opens</li>
          <li><span className="gd-tmr-severity gd-tmr-medium">Medium</span>MCP server with no pinned version</li>
        </ul>
        <button type="button" className="button-secondary" disabled={!!step} onClick={() => check(gradeDemo)}>See the full report</button>
      </div>
    </section>

    {report && <section ref={card} tabIndex={-1} className="section gd-tmr-report" aria-label="Report"><div className="panel"><ReportCard report={report} /></div></section>}

    <Section heading="h2" eyebrow="What it checks" title="The settings nobody reads before opening the folder">
      <div className="card-grid three-col">{checks.map((item) => <article className="card" key={item.title}><h3>{item.title}</h3><p className="card-description">{item.text}</p></article>)}</div>
    </Section>

    <Section heading="h2" eyebrow="How grades work" title="One critical problem is enough to fail">
      <dl className="gd-tmr-scale">{scale.map((item) => <div key={item.grade}><dt><span className="gd-tmr-letter" data-grade={item.grade}>{item.grade}</span></dt><dd>{item.text}</dd></div>)}</dl>
      <div className="tool-limit"><strong>Know the limit.</strong> A grade covers the AI agent settings, not the code. An A is not a promise that a repo is safe. Test and example folders aren't counted.</div>
    </Section>

    <Section heading="h2" eyebrow="Privacy" title="We never see what you check" description="Your browser reads the repo straight from GitHub and runs the scanner on your machine. We don't store grades, and there is no public list of who got what.">
      <div className="hero-actions">
        <a href="https://github.com/ppradyoth/trustmyrepo" target="_blank" rel="noopener noreferrer" className="button-primary">Read the code ↗</a>
        <Link to="/tools/agentscan" className="button-secondary">Scan your own machine with agentscan</Link>
      </div>
    </Section>
  </>;
}
