const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|wget|python|node-fetch|axios/i;
const HOSTS = ["https://knowyourai.live", "https://www.knowyourai.live"];
const MAX_KEYS = 300;

const day = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(date);

function parseHit(raw, browser = "", origin = "") {
  if (!HOSTS.includes(origin) || !browser || BOT.test(browser) || raw.length > 600) return null;
  let body;
  try { body = JSON.parse(raw); } catch { return null; }
  if (!body || typeof body.path !== "string" || !/^\/[a-z0-9/_.-]{0,99}$/i.test(body.path)) return null;
  const from = typeof body.from === "string" && /^[a-z0-9.-]{1,60}$/i.test(body.from) ? body.from.toLowerCase().replace(/^www\./, "") : "";
  return {
    path: body.path.replace(/\.html$/, "").replace(/(.)\/$/, "$1"),
    from,
    first: body.first === true,
    device: /ipad|tablet/i.test(browser) ? "tablet" : /mobi|android|iphone/i.test(browser) ? "phone" : "computer",
  };
}

function bump(counts = {}, key) {
  const known = Object.hasOwn(counts, key);
  const name = known || Object.keys(counts).length < MAX_KEYS ? key : "other";
  return { ...counts, [name]: (Object.hasOwn(counts, name) ? counts[name] : 0) + 1 };
}

function addHit(total = {}, hit) {
  const next = { ...total, views: (total.views ?? 0) + 1, pages: bump(total.pages, hit.path) };
  if (hit.first) {
    next.visitors = (total.visitors ?? 0) + 1;
    next.devices = bump(total.devices, hit.device);
    next.landings = bump(total.landings, hit.path);
    next.sources = bump(total.sources, hit.from || "direct");
  }
  return next;
}

const isOwner = (token, owner) => Boolean(owner) && token.email_verified === true && token.email?.toLowerCase() === owner.toLowerCase();

module.exports = { addHit, day, isOwner, parseHit, MAX_KEYS };
