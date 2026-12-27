import { useEffect, useState } from "react";
import GoogleSignIn from "../components/GoogleSignIn";
import { useAuth } from "../hooks/useAuth";
import { skipThisBrowser } from "../lib/visits";
import NotFound from "./NotFound";

type Counts = Record<string, number>;
type Day = { date: string; views?: number; visitors?: number; pages?: Counts; landings?: Counts; sources?: Counts; devices?: Counts };
type Data = { today: string; days: Day[] };

const RANGES = [7, 30, 90];
const AI = /(^|\.)(chatgpt\.com|openai\.com|claude\.ai|perplexity\.ai|gemini\.google\.com|copilot\.microsoft\.com|grok\.com|you\.com|phind\.com)$/;

const shift = (date: string, days: number) => {
  const moved = new Date(`${date}T00:00:00Z`);
  moved.setUTCDate(moved.getUTCDate() + days);
  return moved.toISOString().slice(0, 10);
};
const short = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const sum = (days: Day[], key: "views" | "visitors") => days.reduce((total, day) => total + (day[key] ?? 0), 0);
const plural = (count: number, word: string) => `${count.toLocaleString()} ${word}${count === 1 ? "" : "s"}`;

function merge(days: Day[], key: "pages" | "landings" | "sources" | "devices"): [string, number][] {
  const total = new Map<string, number>();
  for (const day of days) for (const [name, count] of Object.entries(day[key] ?? {})) total.set(name, (total.get(name) ?? 0) + count);
  return [...total].sort((a, b) => b[1] - a[1]);
}

function Ranked({ title, hint, rows }: { title: string; hint: string; rows: [string, number][] }) {
  const top = rows.slice(0, 10);
  return <section className="panel gd-visits-list">
    <h2>{title}</h2><p>{hint}</p>
    {top.length ? <ol>{top.map(([name, count]) => <li key={name}>
      <span>{name}</span><strong>{count.toLocaleString()}</strong>
      <i style={{ width: `${(count / top[0][1]) * 100}%` }} aria-hidden="true" />
    </li>)}</ol> : <p>Nothing yet.</p>}
  </section>;
}

function VisitsReport({ data }: { data: Data }) {
  const [range, setRange] = useState(30);
  const [active, setActive] = useState<number | null>(null);
  const byDate = new Map(data.days.map((day) => [day.date, day]));
  const period = (length: number, end = 0): Day[] => Array.from({ length }, (_, i) => {
    const date = shift(data.today, i - length + 1 - end);
    return byDate.get(date) ?? { date };
  });
  const days = period(range);
  const max = Math.max(4, ...days.map((day) => day.visitors ?? 0));
  const sources = merge(days, "sources");
  const fromAi = sources.filter(([name]) => AI.test(name)).reduce((total, [, count]) => total + count, 0);
  const shown = active === null ? null : days[active];

  return <section className="section gd-visits">
    <header className="gd-visits-head">
      <div><p className="eyebrow">Private</p><h1>Visitors</h1></div>
      <div role="group" aria-label="Date range">{RANGES.map((option) => <button key={option} type="button" aria-pressed={option === range} onClick={() => { setRange(option); setActive(null); }}>{option} days</button>)}</div>
    </header>
    <dl className="gd-visits-stats">
      <div><dt>Today</dt><dd>{(byDate.get(data.today)?.visitors ?? 0).toLocaleString()}</dd></div>
      <div><dt>Last 7 days</dt><dd>{sum(period(7), "visitors").toLocaleString()}</dd><dd className="gd-visits-note">{sum(period(7, 7), "visitors").toLocaleString()} the week before</dd></div>
      <div><dt>Last {range} days</dt><dd>{sum(days, "visitors").toLocaleString()}</dd><dd className="gd-visits-note">{plural(sum(days, "views"), "page view")}</dd></div>
      <div><dt>From AI assistants</dt><dd>{fromAi.toLocaleString()}</dd><dd className="gd-visits-note">ChatGPT, Claude, Perplexity and others</dd></div>
    </dl>
    <section className="panel gd-visits-chart">
      <div className="gd-visits-chart-head"><h2>Visitors per day</h2><p aria-live="polite">{shown ? `${short(shown.date)}: ${plural(shown.visitors ?? 0, "visitor")}, ${plural(shown.views ?? 0, "page view")}` : "Point at a day to see its numbers"}</p></div>
      <div className="gd-visits-plot" onMouseLeave={() => setActive(null)}>
        <span className="gd-visits-max">{max}</span>
        {days.map((day, i) => <div key={day.date} className="gd-visits-day" data-active={i === active} onMouseEnter={() => setActive(i)} onClick={() => setActive(i)}>
          {(day.visitors ?? 0) > 0 && <i style={{ height: `${((day.visitors ?? 0) / max) * 100}%` }} />}
        </div>)}
      </div>
      <div className="gd-visits-axis"><span>{short(days[0].date)}</span><span>{short(days[days.length - 1].date)}</span></div>
      <details><summary>Show as a table</summary><div className="comparison-table-wrap"><table className="comparison-table"><thead><tr><th scope="col">Day</th><th scope="col">Visitors</th><th scope="col">Page views</th></tr></thead>
        <tbody>{[...days].reverse().map((day) => <tr key={day.date}><td>{short(day.date)}</td><td>{day.visitors ?? 0}</td><td>{day.views ?? 0}</td></tr>)}</tbody></table></div></details>
    </section>
    <div className="gd-visits-lists">
      <Ranked title="Where they came from" hint="Direct means a typed link, an app or a hidden source." rows={sources} />
      <Ranked title="First page they saw" hint="The pages that bring people in." rows={merge(days, "landings")} />
      <Ranked title="Most viewed pages" hint="All page views, CTF included." rows={merge(days, "pages")} />
      <Ranked title="Devices" hint="One per visitor per day." rows={merge(days, "devices")} />
    </div>
    <p className="gd-guide-meta">A visitor is one browser on one day, India time. Bots and this browser aren't counted. People who block scripts are missed.</p>
  </section>;
}

export default function Visitors() {
  const { user, loading, getToken } = useAuth();
  const [data, setData] = useState<Data | null>(null);
  const [state, setState] = useState<"wait" | "denied" | "failed">("wait");

  useEffect(() => {
    if (!user) return;
    void (async () => {
      try {
        const response = await fetch("/visit-counts", { headers: { Authorization: `Bearer ${await getToken()}` } });
        if (response.status === 404) { setState("denied"); return; }
        if (!response.ok) throw new Error();
        setData(await response.json());
        skipThisBrowser();
      } catch { setState("failed"); }
    })();
  }, [user]);

  if (data) return <VisitsReport data={data} />;
  if (state === "denied") return <NotFound />;
  if (!loading && !user) return <section className="section gd-visits-login"><div className="panel"><h1>Sign in</h1><GoogleSignIn label="Continue with Google" to="/visitors" /></div></section>;
  return <section className="section"><p role="status">{state === "failed" ? "The numbers didn't load. Reload the page to try again." : "Loading…"}</p></section>;
}
