const DAY_KEY = "kya-visit-day";
const SKIP_KEY = "kya-visit-skip";
const PRIVATE = /^\/(visitors|login|signup|dashboard|account|scans|layers|app|demo)(\/|$)/;

let sent = "";

export function countVisit(path: string) {
  if (location.hostname !== "knowyourai.live" || PRIVATE.test(path) || sent === path || window.top !== window) return;
  const landing = !sent;
  sent = path;
  try {
    if (localStorage.getItem(SKIP_KEY)) return;
    const today = new Date().toDateString();
    const first = localStorage.getItem(DAY_KEY) !== today;
    localStorage.setItem(DAY_KEY, today);
    const tagged = new URLSearchParams(location.search).get("utm_source");
    const host = document.referrer ? new URL(document.referrer).hostname : "";
    const from = landing ? tagged || (host.endsWith("knowyourai.live") ? "" : host) : "";
    navigator.sendBeacon("/visit-counts", JSON.stringify({ path, from, first }));
  } catch { /* storage or beacons are blocked: the visit just isn't counted */ }
}

export const skipThisBrowser = () => localStorage.setItem(SKIP_KEY, "1");
