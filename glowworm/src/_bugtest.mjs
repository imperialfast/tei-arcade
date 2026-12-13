
import { newWorld, startLevel, tick, autoWalk } from 'file:///C:/Users/Tei/Downloads/mmm/agent-earning/tei-arcade/glowworm/src/world.js';
const w = newWorld(7); startLevel(w, 0);
autoWalk(w, w.exit[0], w.exit[1]);
const x0 = w.player.x, y0 = w.player.y;
for (let i = 0; i < 200; i++) tick(w, 0.05, null);
console.log('moved:', w.player.x + ',' + w.player.y, 'from', x0 + ',' + y0, '| moving:', w.player.moving, '| path left:', w.player.path.length);
