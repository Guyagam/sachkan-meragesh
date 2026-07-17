const j = (r) => r.json();
const post = (url, body) =>
  fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}) }).then(j);

export const api = {
  eras: () => fetch("/api/eras").then(j),
  newRound: (era, exclude) => post("/api/round", { era, exclude }),
  hint: (id) => post(`/api/round/${id}/hint`),
  guess: (id, name) => post(`/api/round/${id}/guess`, { name }),
  reveal: (id) => post(`/api/round/${id}/reveal`),
  suggest: (q, era) => fetch(`/api/suggest?q=${encodeURIComponent(q)}&era=${era}`).then(j),
  photo: (pid) => fetch(`/api/players/${pid}/photo`).then(j),
};
