import { newTable, dealRound, riskFor } from './src/lib/engine.ts';
let maxNormal = 0;
for (let t = 0; t < 60; t++) {
  let table = newTable(4);
  for (let h = 1; h <= 25; h++) { table = dealRound(table); for (const s of table.seats) maxNormal = Math.max(maxNormal, riskFor(s).score); }
}
console.log('MAX SCORE ACROSS ALL-NORMAL TABLES:', maxNormal);
