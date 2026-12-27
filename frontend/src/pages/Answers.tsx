import { Link, useParams } from "react-router-dom";
import SEO from "../components/SEO";
import Section from "../components/Section";
import { answers } from "../data/answers";
import { breadcrumb, SITE } from "../data/seo";
import NotFound from "./NotFound";

export function AnswerIndex() {
  return <>
    <SEO title="AI security questions, answered plainly" description="Short, sourced answers on Claude Code, MCP servers, CLAUDE.md and prompt injection, each with a free tool you can use to check your own setup." path="/answers" jsonLd={[breadcrumb(["Answers", "/answers"])]} />
    <Section className="hero-section" eyebrow="Answers" title="AI security questions, answered plainly" description="Short answers first, then the detail and the sources.">
      <div className="card-grid two-col">{answers.map((item) => <article className="card" key={item.slug}>
        <h2 className="gd-answer-card"><Link to={`/answers/${item.slug}`}>{item.question}</Link></h2>
        <p className="card-description">{item.description}</p>
      </article>)}</div>
    </Section>
  </>;
}

export default function AnswerPage() {
  const { slug } = useParams();
  const answer = answers.find((item) => item.slug === slug);
  if (!answer) return <NotFound />;
  const path = `/answers/${answer.slug}`;
  const { action } = answer;
  return <section className="section gd-answer">
    <SEO title={answer.title} description={answer.description} path={path} jsonLd={[
      { "@context": "https://schema.org", "@type": "TechArticle", headline: answer.question, description: answer.description, datePublished: answer.updated, dateModified: answer.updated, mainEntityOfPage: `${SITE}${path}`, author: { "@type": "Organization", name: "KnowYourAI", url: SITE }, publisher: { "@type": "Organization", name: "KnowYourAI", url: SITE } },
      { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [{ "@type": "Question", name: answer.question, acceptedAnswer: { "@type": "Answer", text: answer.short } }] },
      breadcrumb(["Answers", "/answers"], [answer.question, path]),
    ]} />
    <nav aria-label="Breadcrumb"><Link to="/answers">Answers</Link></nav>
    <h1>{answer.question}</h1>
    <p className="gd-answer-short">{answer.short}</p>
    <aside className="gd-answer-action">
      <p>{action.text}</p>
      {action.href === "/ctf" ? <a href="/ctf" className="button-primary">{action.label}</a> : <Link to={action.href} className="button-primary">{action.label}</Link>}
    </aside>
    {answer.sections.map((section) => <section key={section.heading}>
      <h2>{section.heading}</h2>
      {section.text && <p>{section.text}</p>}
      {section.list && <ul>{section.list.map((item) => <li key={item}>{item}</li>)}</ul>}
      {section.code && <pre><code>{section.code}</code></pre>}
    </section>)}
    <section><h2>Sources</h2><ul>{answer.sources.map((source) => <li key={source.href}><a href={source.href} target="_blank" rel="noopener noreferrer">{source.label} ↗</a></li>)}</ul></section>
    <section><h2>Related questions</h2><ul>{answer.related.map((item) => <li key={item}><Link to={`/answers/${item}`}>{answers.find((other) => other.slug === item)!.question}</Link></li>)}</ul></section>
    <p className="gd-guide-meta">Updated {answer.updated}. <a href={`${path}.md`}>View as text</a></p>
  </section>;
}
