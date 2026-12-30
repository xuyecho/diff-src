import { readFileSync, writeFileSync } from 'node:fs';
import { run } from './solve.js';
const cases = JSON.parse(readFileSync('/tmp/base-in/cases.json','utf8'));
let t0=performance.now();
run(cases[0].input);
console.log('warmup case0 ms', (performance.now()-t0).toFixed(1));
for(let r=0;r<5;r++){ t0=performance.now(); let tot=0; for(const c of cases) tot+=run(c.input).length; console.log(`run() all4 ${r}:`, (performance.now()-t0).toFixed(1),'ms'); }
const answers = cases.map(c=>run(c.input));
t0=performance.now(); const s = JSON.stringify(answers); console.log('stringify answers ms', (performance.now()-t0).toFixed(1), 'bytes', s.length);
t0=performance.now(); JSON.parse(readFileSync('/tmp/base-in/cases.json','utf8')); console.log('parse cases.json ms', (performance.now()-t0).toFixed(1));
