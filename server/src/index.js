const express = require("express");
const cors = require("cors");
const path = require("path");
const https = require("https");
const db = require("./db");
const game = require("./game");

const app = express();
app.use(cors());
app.use(express.json());

// ── API ──────────────────────────────────────────────
app.get("/api/eras", (_req, res) => res.json(game.eras()));

app.post("/api/round", (req, res) => {
  const { era = "all", exclude = [] } = req.body || {};
  res.json(game.startRound(era, Array.isArray(exclude) ? exclude : []));
});

app.post("/api/round/:id/hint", (req, res) => {
  const out = game.hint(req.params.id);
  if (!out) return res.status(404).json({ error: "round not found" });
  res.json(out);
});

app.post("/api/round/:id/guess", (req, res) => {
  const { name } = req.body || {};
  if (!name) return res.status(400).json({ error: "name required" });
  const out = game.guess(req.params.id, String(name));
  if (!out) return res.status(404).json({ error: "round not found" });
  res.json(out);
});

app.post("/api/round/:id/reveal", (req, res) => {
  const out = game.reveal(req.params.id);
  if (!out) return res.status(404).json({ error: "round not found" });
  res.json(out);
});

app.get("/api/suggest", (req, res) => {
  res.json(game.suggest(String(req.query.q || ""), String(req.query.era || "all")));
});

// photo: resolve from Wikipedia once, cache in DB
app.get("/api/players/:id/photo", async (req, res) => {
  const p = db.prepare("SELECT id, name_en, wiki_title, photo_url FROM players WHERE id=?").get(req.params.id);
  if (!p) return res.status(404).json({ error: "not found" });
  if (p.photo_url) return res.json({ url: p.photo_url });
  const titles = [p.wiki_title || p.name_en];
  if (!p.wiki_title) titles.push(p.name_en + " (footballer)");
  for (const t of titles) {
    try {
      const data = await fetchJson("https://en.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(t.replace(/ /g, "_")));
      const url = data && data.thumbnail && data.thumbnail.source
        ? data.thumbnail.source.replace(/\/\d+px-/, "/500px-") : null;
      if (url) {
        db.prepare("UPDATE players SET photo_url=? WHERE id=?").run(url, p.id);
        return res.json({ url });
      }
    } catch (_) { /* try next */ }
  }
  res.json({ url: null });
});

function fetchJson(url, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { "user-agent": "sachkan-meragesh/1.0" }, timeout: timeoutMs }, (r) => {
      if (r.statusCode !== 200) { r.resume(); return resolve(null); }
      let body = "";
      r.on("data", (c) => (body += c));
      r.on("end", () => { try { resolve(JSON.parse(body)); } catch (e) { reject(e); } });
    });
    req.on("timeout", () => { req.destroy(new Error("timeout")); });
    req.on("error", reject);
  });
}

// ── serve built client in production ─────────────────
const dist = path.join(__dirname, "..", "..", "client", "dist");
app.use(express.static(dist));
app.get(/^\/(?!api).*/, (_req, res) => res.sendFile(path.join(dist, "index.html"), (err) => err && res.status(404).end()));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`⚽ server on http://localhost:${PORT}`));
