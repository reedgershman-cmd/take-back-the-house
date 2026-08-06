import { newTable, dealRound, riskFor, ALERT_THRESHOLD } from './src/lib/engine.ts';
let fired = 0, trials = 50, handsToFire = [], falsePos = 0;
for (let t = 0; t < trials; t++) {
  let table = newTable(4);
  table.seats[2].profile = 'counter';
  let hitAt = null;
  for (let h = 1; h <= 20; h++) {
    table = dealRound(table);
    const r = riskFor(table.seats[2]);
    if (!hitAt && r.score >= ALERT_THRESHOLD) hitAt = h;
    const others = [0,1,3].map(i => riskFor(table.seats[i]).score);
    if (Math.max(...others) >= ALERT_THRESHOLD) falsePos++;
  }
  if (hitAt) { fired++; handsToFire.push(hitAt); }
}
handsToFire.sort((a,b)=>a-b);
console.log(`RESULT fired ${fired}/${trials} | median hand ${handsToFire[Math.floor(handsToFire.length/2)]} | worst ${handsToFire[handsToFire.length-1]} | false positives ${falsePos}`);
