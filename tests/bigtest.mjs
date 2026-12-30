import { run } from '../solve.js';
import * as lib from '../../diff-speed-01-run-20261126-kit/baselines/makefun-diff/vendor/makefun-diff/index.js';
let s = 987654321;
const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const W = ['alpha','beta','gamma','delta','eps','zeta','eta','theta'];
const REP = ['', '}', '  }', 'end'];
function freshLine() {
  if (rnd() < 0.25) return REP[Math.floor(rnd()*REP.length)];
  let t = '  '.repeat(Math.floor(rnd()*4)) + W[Math.floor(rnd()*W.length)];
  const n = 2+Math.floor(rnd()*7);
  for (let i=1;i<n;i++) t += ' ' + W[Math.floor(rnd()*W.length)];
  return t + ';';
}
const N = 30000;
const old = [];
for (let i=0;i<N;i++) old.push(freshLine());
const neu = old.slice();
// ~1500 point edits
for (let e=0;e<1500;e++) {
  const i = Math.floor(rnd()*neu.length);
  const op = rnd();
  if (op<0.4) neu[i]=freshLine();
  else if (op<0.6) neu.splice(i,1);
  else if (op<0.85) neu.splice(i,0,freshLine());
  else neu.splice(i,0,neu[i]);
}
// moved blocks
for (let b=0;b<12;b++) {
  const len = 4+Math.floor(rnd()*26);
  const from = Math.floor(rnd()*(neu.length-len));
  const block = neu.splice(from,len);
  const to = Math.max(0, Math.min(neu.length, from + (rnd()<0.5?-1:1)*Math.floor(rnd()*1500)));
  neu.splice(to,0,...block);
}
const crlf = rnd()<0.5;
const oldT = old.map(l=>l+(crlf?'\r':'')).join('\n')+'\n';
let newT = neu.map(l=>l+(crlf?'\r':'')).join('\n');
// bare ending on new
const inp = { old: oldT, new: newT };
let t0=performance.now(); const a = run(inp); const tMine=performance.now()-t0;
t0=performance.now(); const b = lib.diffPatch(inp); const tBase=performance.now()-t0;
console.log('big synthetic: identical =', a===b, '| mine ms', tMine.toFixed(1), '| baseline ms', tBase.toFixed(1), '| speedup', (tBase/tMine).toFixed(2)+'x');
console.log('header:', a.split('\n')[0]);
