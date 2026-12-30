/* 채점 · 결과 코드 · 수준 구분 · 모둠/자리 배치 (화면과 분리된 계산만) */
(function (root) {
  "use strict";
  const N_ITEMS = 20;

  /* ---------- 채점 ---------- */
  const normText = s => String(s || "").toLowerCase().replace(/[’‘`´]/g, "'")
    .replace(/\bit's\b/g, "it is").replace(/\btoday's\b/g, "today is")
    .replace(/[^a-z0-9' ]/g, " ").replace(/\s+/g, " ").trim();

  /* 답: choice → 보기 번호(정답 0, 모름 -1) · order/type → 문자열 */
  function isCorrect(item, ans) {
    if (item.type === "choice") return ans === 0;
    if (item.type === "order") return ans === item.ans;
    return item.ans.some(a => normText(a) === normText(ans));
  }
  const mark = (items, answers) => items.map((it, i) => isCorrect(it, answers[i]) ? "1" : "0").join("");

  function scoreOf(items, marks) {
    const s = { L: [0, 0], R: [0, 0], W: [0, 0] };
    let sum = 0;
    items.forEach((it, i) => { s[it.area][1]++; if (marks[i] === "1") { s[it.area][0]++; sum++; } });
    const pct = a => Math.round(100 * s[a][0] / s[a][1]);
    return { total: Math.round(100 * sum / items.length), L: pct("L"), R: pct("R"), W: pct("W") };
  }

  /* ---------- 결과 코드 (전송 실패 때 손으로 옮기는 10글자) ---------- */
  const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 헷갈리는 I O 0 1 제외, 32글자
  const checksum = n => { let h = 5381n; while (n > 0n) { h = (h * 33n + (n & 31n)) % 2039n; n >>= 5n; } return h; };
  function encodeCode(r) {
    let n = BigInt(r.g - 3);
    n = (n << 5n) | BigInt(r.c);
    n = (n << 6n) | BigInt(r.no);
    n = (n << 20n) | BigInt("0b" + r.m);
    r.sv.forEach(v => { n = (n << 2n) | BigInt(v); });
    n = (n << 11n) | checksum(n);
    let s = "";
    for (let i = 0; i < 10; i++) { s = ABC[Number(n & 31n)] + s; n >>= 5n; }
    return s.slice(0, 5) + "-" + s.slice(5);
  }
  function decodeCode(text) {
    const s = String(text).toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (s.length !== 10) return null;
    let n = 0n;
    for (const ch of s) { const k = ABC.indexOf(ch); if (k < 0) return null; n = (n << 5n) | BigInt(k); }
    const chk = n & 2047n; n >>= 11n;
    if (checksum(n) !== chk) return null;
    const take = b => { const v = Number(n & ((1n << BigInt(b)) - 1n)); n >>= BigInt(b); return v; };
    const sv = [take(2), take(2), take(2)].reverse();
    const m = take(20).toString(2).padStart(N_ITEMS, "0");
    const no = take(6), c = take(5), g = take(2) + 3;
    if (!no || !c) return null;
    return { g, c, no, m, sv };
  }

  /* ---------- 수준 구분 ---------- */
  function assignLevels(list, cfg) {
    const scored = list.filter(s => s.total != null);
    if (cfg.mode === "rank") {
      scored.forEach(s => {
        // 동점자는 같은 수준: 나보다 높은 학생 수로 판단
        const above = 100 * scored.filter(o => o.total > s.total).length / scored.length;
        s.auto = above < cfg.pHi ? "상" : above < 100 - cfg.pLo ? "중" : "하";
      });
    } else scored.forEach(s => { s.auto = s.total >= cfg.hi ? "상" : s.total >= cfg.mid ? "중" : "하"; });
    list.forEach(s => { s.level = s.override || s.auto || null; });
    return list;
  }

  /* ---------- 배치 공통 ---------- */
  function rngFrom(seed) { // mulberry32
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function shuffle(arr, rnd) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const pairKey = (a, b) => a < b ? a + "-" + b : b + "-" + a;
  const pts = s => s.level === "상" ? 2 : s.level === "하" ? 0 : 1;
  const pairCost = (a, b, how) => {
    const x = pts(a), y = pts(b);
    if (x === y) return x === 1 ? 1 : 8;
    const far = Math.abs(x - y) === 2;
    return how === "far" ? (far ? 0 : 2) : (far ? 4 : 0);
  };
  const fallbackTotal = list => { const t = list.filter(s => s.total != null); return t.length ? t.reduce((a, s) => a + s.total, 0) / t.length : 50; };

  /* ---------- 모둠: 수준·평균·성별이 고르게, 떨어질 학생은 따로 ---------- */
  function makeGroups(students, opt) {
    const rnd = rngFrom(opt.seed || 1), n = students.length;
    if (!n) return [];
    const k = Math.max(1, Math.min(n, opt.count)), avoid = new Set((opt.avoid || []).map(p => pairKey(p[0], p[1])));
    const fb = fallbackTotal(students), val = s => s.total == null ? fb : s.total;
    const mean = students.reduce((a, s) => a + val(s), 0) / n;
    const cats = ["상", "중", "하", null].map(l => ({ f: s => s.level === l, w: 12 }));
    if (opt.sex) ["남", "여"].forEach(x => cats.push({ f: s => s.sex === x, w: 5 }));
    cats.forEach(c => { c.p = students.filter(c.f).length / n; });
    const cost = g => {
      let z = 0;
      for (const c of cats) { if (!c.p) continue; const d = g.filter(c.f).length - c.p * g.length; z += c.w * d * d; }
      const d = g.reduce((a, s) => a + val(s), 0) / g.length - mean; z += d * d / 12;
      for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) if (avoid.has(pairKey(g[i].no, g[j].no))) z += 1000;
      return z;
    };
    // 점수 순으로 지그재그 배정한 뒤, 맞바꾸기로 다듬기
    const order = shuffle(students, rnd).sort((a, b) => pts(b) - pts(a) || val(b) - val(a));
    const groups = Array.from({ length: k }, () => []);
    order.forEach((s, i) => { const r = Math.floor(i / k), c = i % k; groups[r % 2 ? k - 1 - c : c].push(s); });
    if (k > 1) {
      const cs = groups.map(cost), T = 9000;
      for (let t = 0; t < T; t++) {
        const a = Math.floor(rnd() * k); let b = Math.floor(rnd() * (k - 1)); if (b >= a) b++;
        const i = Math.floor(rnd() * groups[a].length), j = Math.floor(rnd() * groups[b].length);
        const swap = () => { const x = groups[a][i]; groups[a][i] = groups[b][j]; groups[b][j] = x; };
        swap();
        const ca = cost(groups[a]), cb = cost(groups[b]), d = ca + cb - cs[a] - cs[b];
        const temp = 12 * (1 - t / (T * 0.8));
        if (d <= 0 || (temp > 0 && rnd() < Math.exp(-d / temp))) { cs[a] = ca; cs[b] = cb; } else swap();
      }
    }
    // 모둠 안 자리: 옆자리 짝 → 앞자리 필요한 학생을 앞줄로
    const seated = groups.map(g => {
      const s = g.slice().sort((a, b) => val(b) - val(a)), rows = [];
      const h = Math.ceil(s.length / 2);
      for (let i = 0; i < h; i++) {
        const j = opt.pair === "far" ? s.length - 1 - i : i + h;
        rows.push(j < s.length && j !== i ? [s[i], s[j]] : [s[i]]);
      }
      rows.sort((a, b) => b.length - a.length);
      const front = rows.findIndex(r => r.some(x => x.front));
      if (front > 0) rows.unshift(rows.splice(front, 1)[0]);
      return rows.flat();
    });
    const mixed = shuffle(seated, rnd);
    return mixed.filter(g => g.some(s => s.front)).concat(mixed.filter(g => !g.some(s => s.front))).map(g => g.map(s => s.no));
  }

  /* ---------- 짝 줄: 두 명씩 앉는 자리. 결과는 앞줄 왼쪽부터 번호 배열 ---------- */
  function makeRows(students, opt) {
    const rnd = rngFrom(opt.seed || 1), W = opt.pairs * 2, n = students.length;
    const avoid = new Set((opt.avoid || []).map(p => pairKey(p[0], p[1])));
    const seat = shuffle(students, rnd);
    const at = (r, c) => c < 0 || c >= W || r < 0 ? undefined : seat[r * W + c];
    // 한 자리가 만드는 비용. 이웃 관계는 양쪽에서 세어지지만 비교에는 영향 없음
    const cost = i => {
      const s = seat[i], r = Math.floor(i / W), c = i % W; let z = 0;
      if (s.front) z += 300 * r;
      const mate = at(r, c ^ 1);
      if (mate) { z += pairCost(s, mate, opt.pair) * 5; if (opt.sex && s.sex && s.sex === mate.sex) z += 12; }
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const o = (dr || dc) && at(r + dr, c + dc);
        if (o && avoid.has(pairKey(s.no, o.no))) z += 1000;
      }
      return z;
    };
    const all = () => { let z = 0; for (let i = 0; i < n; i++) z += cost(i); return z; };
    let cur = all(); const T = 14000;
    let best = cur, keep = seat.slice();
    for (let t = 0; t < T && n > 1; t++) {
      const i = Math.floor(rnd() * n); let j = Math.floor(rnd() * (n - 1)); if (j >= i) j++;
      const swap = () => { const x = seat[i]; seat[i] = seat[j]; seat[j] = x; };
      swap();
      const z = all(), d = z - cur, temp = 40 * (1 - t / (T * 0.8));
      if (d <= 0 || (temp > 0 && rnd() < Math.exp(-d / temp))) { cur = z; if (z < best) { best = z; keep = seat.slice(); } } else swap();
    }
    return keep.map(s => s.no);
  }

  /* 지켜지지 않은 조건 찾기 (직접 바꾼 뒤에도 확인) */
  function checkPlan(plan, layout, students, avoid, pairs) {
    const by = new Map(students.map(s => [s.no, s])), out = [], W = pairs * 2;
    (avoid || []).forEach(([a, b]) => {
      let bad;
      if (layout === "pods") bad = plan.some(g => g.includes(a) && g.includes(b));
      else { const i = plan.indexOf(a), j = plan.indexOf(b);
        bad = i >= 0 && j >= 0 && Math.abs(Math.floor(i / W) - Math.floor(j / W)) <= 1 && Math.abs(i % W - j % W) <= 1; }
      if (bad) out.push(`${a}번과 ${b}번이 ${layout === "pods" ? "같은 모둠" : "가까운 자리"}입니다.`);
    });
    if (layout === "rows") plan.forEach((no, i) => { const s = by.get(no); if (s && s.front && i >= W) out.push(`${no}번이 첫 줄이 아닙니다.`); });
    return out;
  }

  const api = { N_ITEMS, normText, isCorrect, mark, scoreOf, encodeCode, decodeCode, assignLevels, makeGroups, makeRows, checkPlan, rngFrom, shuffle };
  if (typeof module !== "undefined") module.exports = api; else root.Logic = api;
})(this);
