// Resolves every player's Wikipedia thumbnail once and writes
// client/src/data/photos.json, which gets bundled into the static site.
// Re-run after adding players:  node scripts/fetch-photos.js [--force]
//
// Uses the MediaWiki Action API, which takes up to 50 titles per request —
// ~11 calls for the whole roster instead of one per player (which gets throttled).
const fs = require("fs");
const path = require("path");
const players = require("../client/src/data/players.json");

const OUT = path.join(__dirname, "..", "client", "src", "data", "photos.json");
const BATCH = 50;
const THUMB = 500;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const cache = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};
const force = process.argv.includes("--force");

async function request(url) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const r = await fetch(url, { headers: { "user-agent": "sachkan-meragesh/1.0 (photo prefetch)" } });
      if (r.ok) return await r.json();
      if (r.status !== 429 && r.status < 500) return null;
    } catch (_) { /* network hiccup — retry */ }
    await sleep(700 * (attempt + 1));
  }
  return null;
}

// Wikipedia normalizes/redirects titles; follow both to find the page we got back.
// PageImages only fills in a slice of the batch per response and hands back a
// `continue` token for the rest — keep asking until the batch is complete.
async function lookup(titles) {
  const base =
    "https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2" +
    "&prop=pageimages&piprop=thumbnail&pithumbsize=" + THUMB +
    "&pilimit=max&redirects=1&titles=" + encodeURIComponent(titles.join("|"));

  const normalized = [], redirects = [], pages = new Map();
  let cont = null;

  for (let hop = 0; hop < 12; hop++) {
    const url = base + (cont
      ? Object.entries(cont).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join("")
      : "");
    const data = await request(url);
    if (!data) break;
    const q = data.query || {};
    normalized.push(...(q.normalized || []));
    redirects.push(...(q.redirects || []));
    for (const p of q.pages || []) {
      const prev = pages.get(p.title);
      if (!prev) pages.set(p.title, p);
      else if (p.thumbnail && !prev.thumbnail) prev.thumbnail = p.thumbnail;
    }
    if (!data.continue) break;
    cont = data.continue;
    await sleep(150);
  }
  return { query: { normalized, redirects, pages: [...pages.values()] } };
}

function indexResponse(data) {
  const q = (data && data.query) || {};
  const alias = new Map();
  for (const n of q.normalized || []) alias.set(n.from, n.to);
  for (const r of q.redirects || []) alias.set(r.from, r.to);
  const byTitle = new Map();
  for (const p of q.pages || []) byTitle.set(p.title, p.thumbnail ? p.thumbnail.source : null);

  return (requested) => {
    let t = requested;
    for (let hop = 0; hop < 4 && alias.has(t); hop++) t = alias.get(t);
    return byTitle.has(t) ? byTitle.get(t) : null;
  };
}

(async () => {
  // A player may need a second attempt under a disambiguated title.
  const todo = players
    .map((p, i) => ({ p, id: String(i + 1) }))
    .filter(({ id }) => force || !cache[id]);

  if (!todo.length) return console.log("nothing to do — every player already has a photo");
  console.log(`resolving ${todo.length} of ${players.length} players…`);

  const pass = async (items, title) => {
    const left = [];
    for (let i = 0; i < items.length; i += BATCH) {
      const chunk = items.slice(i, i + BATCH);
      const data = await lookup(chunk.map(({ p }) => title(p)));
      const find = data ? indexResponse(data) : () => null;
      for (const it of chunk) {
        const url = find(title(it.p));
        if (url) cache[it.id] = url;
        else left.push(it);
      }
      process.stdout.write(`  … ${Math.min(i + BATCH, items.length)}/${items.length}\r`);
      await sleep(200);
    }
    console.log("");
    return left;
  };

  // pass 1: explicit wiki title, else the plain English name
  let left = await pass(todo, (p) => p.w || p.e);
  // pass 2: the classic "(footballer)" disambiguation for whoever is left
  if (left.length) {
    console.log(`retrying ${left.length} with "(footballer)"…`);
    left = await pass(left.filter(({ p }) => !p.w), (p) => `${p.e} (footballer)`);
  }
  // Deliberately no search-based fallback: Wikipedia's search happily returns a
  // different player with a similar name (it offered Bergomi for Signori), and a
  // wrong face is worse than none when the photo IS the answer. Anyone still
  // unresolved needs an explicit "w" wiki title in players.json.
  for (const { id } of left) if (cache[id] === undefined) cache[id] = null;

  const ordered = {};
  players.forEach((_, i) => {
    const id = String(i + 1);
    if (cache[id] !== undefined) ordered[id] = cache[id];
  });
  fs.writeFileSync(OUT, JSON.stringify(ordered, null, 0), "utf8");

  const missing = Object.entries(ordered).filter(([, v]) => !v);
  console.log(`✔ ${players.length - missing.length}/${players.length} players have a photo`);
  if (missing.length) {
    console.log("   still missing:", missing.map(([id]) => players[Number(id) - 1].e).join(", "));
  }
})();
