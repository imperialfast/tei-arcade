/* TEI Arcade shared virtual wallet (v1: localStorage, same-origin).
   Earn: win a run = +25 coins, best-score record = +10 bonus. Spend: unlock packs (50 coins each). */
const W_KEY = "tei-arcade-wallet-v1";
function load() {
  try { return JSON.parse(localStorage.getItem(W_KEY)) || { coins: 0, wins: 0, unlocks: [], best: {} }; }
  catch { return { coins: 0, wins: 0, unlocks: [], best: {} }; }
}
function save(w) { localStorage.setItem(W_KEY, JSON.stringify(w)); }
export function onRunEnd(game, { won, score }) {
  const w = load();
  let earned = 0;
  if (won) { w.wins += 1; earned += 25; }
  if (!w.best[game] || (score || 0) > w.best[game]) {
    if (w.best[game]) earned += 10;
    w.best[game] = score || 0;
  }
  w.coins += earned;
  save(w);
  return earned;
}
export function unlock(id, cost) {
  const w = load();
  if (w.coins >= cost && !w.unlocks.includes(id)) { w.coins -= cost; w.unlocks.push(id); save(w); return true; }
  return false;
}
export default { load, onRunEnd, unlock };
