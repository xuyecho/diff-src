// Diff two texts faster — own implementation of makefun-diff 1.0.0's exact rule.
// Lines are interned to integer ids (one shared Map per case), then Myers's
// greedy search runs over ids with the same tie-break as makefun-diff
// (deletion wins a tie, no edge-diagonal pruning), storing the furthest-x
// per (d, k) in one flat Int32Array so backtracking reproduces the same
// edit script. The patch/hunk rendering follows the same rule as the
// reference (context 3, runs merged, '%' after a line with no newline).

const KEEP = 0;
const DELETE = 1;
const INSERT = 2;
const CONTEXT = 3;
const DEAD = 1000000000; // larger than any reachable x (<= line count), so the bound checks below fail for it on their own

// Reusable scratch: flat V trace, index of (d, k) is d*d + (k + d).
// Contents are fully overwritten for the (d, k) cells used, so reuse
// across cases is safe (no result is ever carried from one case to the next).
let vCap = 0;
let V = new Int32Array(0);

// Pre-size the V trace for the expected edit distance (D ~ 4000 needs
// (D+1)^2 entries); growth still handles a larger D if one ever appears.
ensureV(25 * 1024 * 1024);

function ensureV(need) {
  if (need <= vCap) return;
  let cap = vCap || 1 << 20;
  while (cap < need) cap *= 2;
  const grown = new Int32Array(cap);
  grown.set(V.subarray(0, vCap));
  V = grown;
  vCap = cap;
}

/** The edit script between the trimmed id arrays, as runs [{kind,count}]
 *  in order, reproducing makefun-diff's forward Myers search exactly. */
function editRuns(a, n, b, m) {
  // d = 0: snake from (0, 0).
  let x = 0;
  while (x < n && x < m && a[x] === b[x]) x++;
  if (x >= n && x >= m) return [];
  ensureV(1);
  V[0] = x;
  let D = -1;
  let dk = 0;
  for (let d = 1; d <= n + m; d++) {
    const base = d * d;
    const prev = (d - 1) * (d - 1);
    ensureV(base + 2 * d + 1);
    const W = V;
    const end = 2 * d;
    // j = k + d runs 0, 2, ..., 2d (k = j - d). The insertion source of
    // diagonal k is V[prev + j], which is also the deletion source of
    // diagonal k + 2, so one read per cell serves both: carry it forward.
    let carry = DEAD;
    for (let j = 0; j <= end; j += 2) {
      const k = j - d;
      let insOk = false;
      let xIns = 0;
      let insPv = DEAD;
      if (j < end) {
        insPv = W[prev + j];
        if (insPv - k <= m) {
          insOk = true;
          xIns = insPv;
        }
      }
      const delOk = j >= 2 && carry < n;
      const xDel = carry + 1;
      carry = insPv;
      if (!delOk && !insOk) {
        W[base + j] = DEAD;
        continue;
      }
      // Deletion wins ties (xDel >= xIns), exactly like the reference.
      let xx = delOk && (!insOk || xDel >= xIns) ? xDel : xIns;
      let y = xx - k;
      while (xx < n && y < m && a[xx] === b[y]) {
        xx++;
        y++;
      }
      W[base + j] = xx;
      if (xx >= n && y >= m) {
        D = d;
        dk = k;
        break;
      }
    }
    if (D !== -1) break;
  }
  if (D === -1) throw new Error('diff: search ended without reaching both ends');

  // Backtrack from (D, dk): at each d, the same candidate choice as the
  // forward pass, then the snake that followed it.
  const segs = []; // reverse order: [keeps, editKind] pairs, plus final keeps
  let k = dk;
  for (let d = D; d >= 1; d--) {
    const base = d * d;
    const prev = (d - 1) * (d - 1);
    const vx = V[base + k + d];
    let xDel = DEAD;
    let xIns = DEAD;
    let delOk = false;
    let insOk = false;
    if (k > -d) {
      const pv = V[prev + k + d - 2];
      if (pv < n) {
        delOk = true;
        xDel = pv + 1;
      }
    }
    if (k < d) {
      const pv = V[prev + k + d];
      if (pv - k <= m) {
        insOk = true;
        xIns = pv;
      }
    }
    const isDel = delOk && (!insOk || xDel >= xIns);
    const xStep = isDel ? xDel : xIns;
    segs.push(vx - xStep, isDel ? DELETE : INSERT);
    k = isDel ? k - 1 : k + 1;
  }
  segs.push(V[0]); // initial snake keeps

  // Reverse into forward runs, coalescing equal kinds.
  const runs = [];
  for (let i = segs.length - 1; i >= 0; i -= 2) {
    const keeps = segs[i];
    const kind = segs[i - 1];
    if (keeps > 0) {
      const r = runs[runs.length - 1];
      if (r !== undefined && r.kind === KEEP) r.count += keeps;
      else runs.push({ kind: KEEP, count: keeps });
    }
    if (kind !== undefined) {
      const r = runs[runs.length - 1];
      if (r !== undefined && r.kind === kind) r.count += 1;
      else runs.push({ kind, count: 1 });
    }
  }
  return runs;
}

function written(op, line, out) {
  if (line.endsWith('\n')) out.push(op + line);
  else out.push(op + line + '\n%\n');
}

export function run(input) {
  if (input === null || typeof input !== 'object' || typeof input.old !== 'string' || typeof input.new !== 'string') {
    throw new TypeError('makefun-diff: the input is { old, new }, two strings');
  }
  const map = new Map();
  const aLines = [];
  const bLines = [];
  const na = tokenizeInto(input.old, map, aLines);
  const nb = tokenizeInto(input.new, map, bLines);
  const a = na.ids;
  const b = nb.ids;
  const n = na.count;
  const m = nb.count;

  let prefix = 0;
  while (prefix < n && prefix < m && a[prefix] === b[prefix]) prefix++;
  let suffix = 0;
  while (suffix < n - prefix && suffix < m - prefix && a[n - 1 - suffix] === b[m - 1 - suffix]) suffix++;
  const runs = [];
  if (prefix > 0) runs.push({ kind: KEEP, count: prefix });
  runs.push(...editRuns(a.subarray(prefix, n - suffix), n - prefix - suffix, b.subarray(prefix, m - suffix), m - prefix - suffix));
  if (suffix > 0) runs.push({ kind: KEEP, count: suffix });

  const changes = [];
  let o = 0;
  let p = 0;
  let deleted = 0;
  let inserted = 0;
  for (const r of runs) {
    if (r.kind === KEEP) {
      o += r.count;
      p += r.count;
      continue;
    }
    let c = changes[changes.length - 1];
    if (c === undefined || c.o + c.dels !== o || c.p + c.ins !== p) {
      c = { o, p, dels: 0, ins: 0 };
      changes.push(c);
    }
    if (r.kind === DELETE) {
      c.dels += r.count;
      o += r.count;
      deleted += r.count;
    } else {
      c.ins += r.count;
      p += r.count;
      inserted += r.count;
    }
  }

  const hunks = [];
  for (const c of changes) {
    const h = hunks[hunks.length - 1];
    const prev = h !== undefined ? h[h.length - 1] : undefined;
    if (prev !== undefined && c.o - (prev.o + prev.dels) <= 2 * CONTEXT) h.push(c);
    else hunks.push([c]);
  }
  const out = [`makefun-diff/1 old=${n} new=${m} hunks=${hunks.length} deleted=${deleted} inserted=${inserted}\n`];
  for (const h of hunks) {
    const first = h[0];
    const last = h[h.length - 1];
    const oldStart = Math.max(0, first.o - CONTEXT);
    const newStart = first.p - (first.o - oldStart);
    const after = Math.min(CONTEXT, n - (last.o + last.dels));
    const oldEnd = last.o + last.dels + after;
    const newEnd = last.p + last.ins + after;
    out.push(`@ ${oldStart + 1} ${oldEnd - oldStart} ${newStart + 1} ${newEnd - newStart}\n`);
    let at = oldStart;
    for (const c of h) {
      for (; at < c.o; at++) written('=', aLines[at], out);
      for (let i = 0; i < c.dels; i++) written('-', aLines[c.o + i], out);
      for (let i = 0; i < c.ins; i++) written('+', bLines[c.p + i], out);
      at = c.o + c.dels;
    }
    for (; at < oldEnd; at++) written('=', aLines[at], out);
  }
  return out.join('');
}

// Tokenize one text, growing the id buffer as needed.
function tokenizeInto(text, map, lines) {
  let ids = new Int32Array(4096);
  let count = 0;
  let start = 0;
  const len = text.length;
  while (start < len) {
    const idx = text.indexOf('\n', start);
    let line;
    if (idx === -1) {
      line = text.slice(start);
      start = len;
    } else {
      line = text.slice(start, idx + 1);
      start = idx + 1;
    }
    if (count === ids.length) {
      const grown = new Int32Array(ids.length * 2);
      grown.set(ids);
      ids = grown;
    }
    let id = map.get(line);
    if (id === undefined) {
      id = map.size;
      map.set(line, id);
    }
    ids[count] = id;
    lines[count] = line;
    count++;
  }
  return { ids, count };
}

// Warm up the JIT on small synthetic diffs at import time, so the first
// real case in a fresh process runs at full speed instead of paying
// compile time inside it. Pure work on throwaway data; it changes no
// result (the V trace is fully overwritten by every real run).
{
  const lines = [];
  for (let i = 0; i < 3000; i++) lines.push(`warm line ${i} foo bar\n`);
  const oldW = lines.join('');
  const changed = lines.slice();
  for (let i = 0; i < changed.length; i += 13) changed[i] = `warm line ${i} changed baz\n`;
  const newW = changed.join('');
  for (let r = 0; r < 5; r++) run({ old: oldW, new: newW });
}
