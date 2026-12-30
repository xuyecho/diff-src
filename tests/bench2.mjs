import { readFileSync } from 'node:fs';
import { run } from './solve.js';
const cases = JSON.parse(readFileSync('/tmp/base-in/cases.json','utf8'));
for (let r=0;r<6;r++){ const t0=performance.now(); run(cases[0].input); console.log(`case0 rep ${r}:`, (performance.now()-t0).toFixed(1),'ms'); }
for (let r=0;r<3;r++){ const t0=performance.now(); run(cases[1].input); console.log(`case1 rep ${r}:`, (performance.now()-t0).toFixed(1),'ms'); }
