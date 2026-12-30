import { run } from '../solve.js';
import * as lib from '../../diff-speed-01-run-20261126-kit/baselines/makefun-diff/vendor/makefun-diff/index.js';
const ref = lib.diffPatch;
let s = 12345;
const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const words = ['a','b','c','', '}','x y','foo;','bar,','  }','end','\r','q'];
function randText(n, crlf) {
  const lines = [];
  for (let i=0;i<n;i++) lines.push(words[Math.floor(rnd()*words.length)] + (crlf && rnd()<0.9 ? '\r' : ''));
  let t = lines.join('\n');
  if (rnd()<0.7 && n>0) t += '\n';
  return t;
}
function mutate(t) {
  let lines = t.split('\n');
  const ops = 1+Math.floor(rnd()*4);
  for (let k=0;k<ops;k++) {
    const i = Math.floor(rnd()*Math.max(1,lines.length));
    const op = rnd();
    if (op<0.4) lines.splice(i,0,words[Math.floor(rnd()*words.length)]);
    else if (op<0.7 && lines.length) lines.splice(i,1);
    else if (lines.length) lines[i]=words[Math.floor(rnd()*words.length)];
  }
  return lines.join('\n');
}
let bad=0;
for (let trial=0; trial<3000; trial++) {
  const n = Math.floor(rnd()*12);
  const old = randText(n, rnd()<0.3);
  let neu = mutate(old);
  if (rnd()<0.3) neu = neu.endsWith('\n') ? neu.slice(0,-1) : neu+'\n';
  const inp = {old, new: neu};
  const a = run(inp), b = ref(inp);
  if (a!==b) { console.log('MISMATCH trial', trial, JSON.stringify(inp)); console.log('mine:', JSON.stringify(a)); console.log('ref :', JSON.stringify(b)); bad++; if (bad>2) break; }
}
// edge cases: empty, single line, no trailing newline, identical, CRLF
const edges = [
  {old:'', new:''}, {old:'', new:'a\n'}, {old:'a', new:''}, {old:'a', new:'a'},
  {old:'a\n', new:'a'}, {old:'a', new:'a\n'}, {old:'\n', new:''}, {old:'', new:'\n'},
  {old:'x\r\ny\r\n', new:'x\ny\r\n'}, {old:'a\nb\nc\n', new:'a\nc\n'},
  {old:'a\na\na\n', new:'a\na\n'}, {old:'a\n', new:'a\na\n'},
];
for (const inp of edges) {
  const a = run(inp), b = ref(inp);
  if (a!==b) { console.log('EDGE MISMATCH', JSON.stringify(inp), JSON.stringify(a), JSON.stringify(b)); bad++; }
}
console.log('fuzz done, bad =', bad);
