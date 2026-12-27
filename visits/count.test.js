const test = require("node:test");
const assert = require("node:assert/strict");
const { addHit, day, isOwner, parseHit, MAX_KEYS } = require("./count");

const BROWSER = "Mozilla/5.0 (Macintosh) Chrome/143";
const SITE = "https://knowyourai.live";
const hit = (body, browser = BROWSER, origin = SITE) => parseHit(JSON.stringify(body), browser, origin);

test("reads a normal visit", () => {
  assert.deepEqual(hit({ path: "/tools/", from: "www.Google.com", first: true }), { path: "/tools", from: "google.com", first: true, device: "computer" });
  assert.equal(hit({ path: "/" }).path, "/");
  assert.equal(hit({ path: "/ctf/build-break/nn-neuron.html" }).path, "/ctf/build-break/nn-neuron");
});

test("ignores bots, other sites and junk", () => {
  assert.equal(hit({ path: "/" }, "GPTBot/1.0"), null);
  assert.equal(hit({ path: "/" }, ""), null);
  assert.equal(hit({ path: "/" }, BROWSER, "https://evil.example"), null);
  assert.equal(hit({ path: "/<script>" }), null);
  assert.equal(hit({ path: "/x?secret=1" }), null);
  assert.equal(parseHit("not json", BROWSER, SITE), null);
  assert.equal(parseHit("null", BROWSER, SITE), null);
  assert.equal(hit({ path: "/", from: "<b>x</b>" }).from, "");
});

test("counts views and visitors separately", () => {
  let total = addHit(undefined, hit({ path: "/", from: "chatgpt.com", first: true }));
  total = addHit(total, hit({ path: "/tools" }));
  total = addHit(total, hit({ path: "/", first: true }, "Mozilla/5.0 (iPhone) Mobile"));
  assert.deepEqual(total, { views: 3, visitors: 2, pages: { "/": 2, "/tools": 1 }, landings: { "/": 2 }, sources: { "chatgpt.com": 1, direct: 1 }, devices: { computer: 1, phone: 1 } });
});

test("a flood of made-up pages can't grow the record forever", () => {
  let total;
  for (let i = 0; i < MAX_KEYS + 50; i++) total = addHit(total, hit({ path: `/p${i}` }));
  assert.equal(Object.keys(total.pages).length, MAX_KEYS + 1);
  assert.equal(total.pages.other, 50);
});

test("odd names stay plain counters", () => {
  assert.equal(addHit(undefined, hit({ path: "/x", from: "constructor", first: true })).sources.constructor, 1);
});

test("only the verified owner gets in", () => {
  const owner = "owner@example.com";
  assert.equal(isOwner({ email: "Owner@example.com", email_verified: true }, owner), true);
  assert.equal(isOwner({ email: owner, email_verified: false }, owner), false);
  assert.equal(isOwner({ email: "other@example.com", email_verified: true }, owner), false);
  assert.equal(isOwner({ email_verified: true }, owner), false);
  assert.equal(isOwner({ email: "", email_verified: true }, ""), false);
});

test("days follow India time", () => assert.equal(day(new Date("2026-12-27T19:00:00Z")), "2026-12-28"));
