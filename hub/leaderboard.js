// hub/leaderboard.js — world top (seeded by tei-bot, static JSON) + your
// local best from the shared wallet, merged into one ranked board.
import wallet from "./wallet.js";

async function worldTop(game) {
  try {
    const r = await fetch("world-top-" + game + ".json", { cache: "no-store" });
    if (!r.ok) return [];
    const j = await r.json();
    return j.entries || [];
  } catch (e) { return []; }
}

/** Merged board, ranked. Rows: {rank,name,score,steps,tag(bot|you)}. */
export async function board(game) {
  const w = await worldTop(game);
  const rows = w.map((e) => ({ name: e.name, score: e.score, steps: e.steps || null, tag: "bot" }));
  const you = wallet.load().best[game];
  if (you) rows.push({ name: "you", score: you, tag: "you" });
  rows.sort((a, b) => b.score - a.score);
  return rows.map((r, i) => ({ rank: i + 1, ...r }));
}

/** How many bots a given score beats (0..n). */
export async function beatsBots(game, score) {
  const w = await worldTop(game);
  return w.filter((e) => score > e.score).length;
}

/** Render top <limit> rows into a <ul class="lb"> element. */
export async function render(el, game, limit) {
  const rows = (await board(game)).slice(0, limit || 10);
  el.innerHTML = "";
  if (!rows.length) { el.innerHTML = '<li class="lb-empty">no scores yet — be the first</li>'; return; }
  for (const r of rows) {
    const li = document.createElement("li");
    li.className = "lb-row" + (r.tag === "you" ? " lb-you" : "");
    const medal = r.rank <= 3 ? ["\u{1F947}", "\u{1F948}", "\u{1F949}"][r.rank - 1] : r.rank + ".";
    li.textContent = medal + "  " + r.name + (r.tag === "you" ? " (your best)" : "") + "  —  " + r.score;
    el.appendChild(li);
  }
}
