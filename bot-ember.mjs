// bot-ember.mjs — headless EMBERDECK runner: greedy damage bot, real runs, real scores.
import fs from 'node:fs';
import { newRun, enterFromTitle, startNextRoom, takeReward, restHeal, restSmith, doEvent, SCREEN } from './emberdeck/src/state.js';
import { playCard, endTurn, canPlay, intentOf } from './emberdeck/src/combat.js';
import { CARDS } from './emberdeck/src/config.js';

function pickReward(st) {
  const choices = st.rewardChoices || [];
  const val = (id) => {
    const e = CARDS[id].effect || {};
    let v = 0;
    if (e.dmg) v += e.dmg * (e.hits || 1) * 3;
    if (e.block) v += e.block * 1.2;
    if (e.heal) v += e.heal * 0.8;
    if (e.energy) v += 2;
    if (e.draw) v += 1.5;
    if (e.powerStr) v += 4;
    if (e.thorns) v += 3;
    if (e.weaken) v += 2;
    return v;
  };
  let best = -1, bi = 0;
  choices.forEach((id, i) => { const v = val(id); if (v > best) { best = v; bi = i; } });
  return bi;
}

function playTurn(st) {
  const pl = st.player;
  const cb = st.combat;
  if (!cb || cb.over) return;
  const enemyIntentDmg = () => cb.enemies.reduce((s, e) => {
    if (e.hp <= 0) return s;
    const it = intentOf(e);
    return s + (it.k === 'a' ? Math.max(1, it.n + e.strength) : 0);
  }, 0);
  for (let guard = 0; guard < 200; guard++) {
    // kindle first (free energy)
    let ki = pl.hand.findIndex((id) => id === 'kindle');
    if (ki >= 0 && canPlay(st, ki)) { playCard(st, ki, 0); continue; }
    // heal if hurt
    if (pl.hp < pl.maxHp * 0.45) {
      const hi = pl.hand.findIndex((id) => (CARDS[id].effect || {}).heal >= 5);
      if (hi >= 0 && canPlay(st, hi)) { playCard(st, hi, 0); continue; }
    }
    // damage: best total damage per card, target lowest-HP alive enemy
    let best = -1, bi = -1, bv = 0;
    pl.hand.forEach((id, i) => {
      if (!canPlay(st, i)) return;
      const e = CARDS[id].effect || {};
      if (!e.dmg) return;
      const v = (e.dmg * (e.hits || 1) + pl.strength * (e.hits || 1));
      if (v > bv) { bv = v; bi = i; best = id; }
    });
    if (bi >= 0) {
      const alive = cb.enemies.map((e, i) => e.hp > 0 ? i : -1).filter((i) => i >= 0);
      let tgt = 0;
      if (!CARDS[best].effect.aoe && alive.length) {
        tgt = alive.reduce((a, b) => cb.enemies[a].hp <= cb.enemies[b].hp ? a : b);
      }
      playCard(st, bi, tgt);
      continue;
    }
    // block if enemy hits are coming and we're exposed
    if (enemyIntentDmg() > pl.block + 6) {
      const ki2 = pl.hand.findIndex((id) => (CARDS[id].effect || {}).block >= 5 && canPlay(st, pl.hand.indexOf(id)));
      const bi2 = pl.hand.findIndex((id) => (CARDS[id].effect || {}).block >= 5);
      if (bi2 >= 0 && canPlay(st, bi2)) { playCard(st, bi2, 0); continue; }
    }
    // powers
    const pi = pl.hand.findIndex((id) => (CARDS[id].effect || {}).powerStr || (CARDS[id].effect || {}).thorns);
    if (pi >= 0 && canPlay(st, pi)) { playCard(st, pi, 0); continue; }
    break;
  }
  endTurn(st);
}

function run(seed) {
  const st = newRun(seed);
  enterFromTitle(st);
  let guard = 0; let fightTurns = 0; let lastKind = null;
  while (st.screen !== SCREEN.victory && st.screen !== SCREEN.defeat && guard < 5000) {
    guard++;
    if (st.screen === SCREEN.map) { fightTurns = 0; startNextRoom(st); }
    else if (st.screen === SCREEN.combat) {
      fightTurns += 1;
      if (fightTurns > 45) { st.screen = SCREEN.defeat; break; } // degenerate: deck lost its damage
      playTurn(st);
      if (st.combat && st.combat.over) {
        if (st.screen === SCREEN.reward) takeReward(st, pickReward(st));
        else if (st.screen === SCREEN.victory) break;
        else startNextRoom(st);
      }
    }
    else if (st.screen === SCREEN.reward) takeReward(st, pickReward(st));
    else if (st.screen === SCREEN.rest) (st.player.hp < st.player.maxHp * 0.7 ? restHeal : restSmith)(st);
    else if (st.screen === SCREEN.event) doEvent(st, st.player.hp < st.player.maxHp * 0.5 ? 'a' : 'b');
  }
  return {
    seed,
    won: st.screen === SCREEN.victory,
    score: st.stats.damageDealt,
    rooms: st.stats.rooms,
    turns: st.stats.turnsPlayed,
    cards: st.stats.cardsPlayed
  };
}

const N = Number(process.argv[2] || 60);
const wins = [];
let w = 0;
for (let seed = 11; seed < 11 + N; seed++) {
  const r = run(seed);
  if (r.won) { wins.push(r); w++; }
}
wins.sort((a, b) => b.score - a.score);
console.log(JSON.stringify({ played: N, wins: w, top: wins.slice(0, 10), median: wins.length ? wins[Math.floor(wins.length / 2)].score : 0 }, null, 1));
fs.writeFileSync(new URL('./bot-ember-results.json', import.meta.url), JSON.stringify({ N, w, wins }, null, 1));
