/* 채점 · 결과 코드 · 수준 구분 · 모둠/자리 배치 (화면과 분리된 계산만) */
(function (root) {
  "use strict";
  const N_AUTO = 15, N_SPEAK = 3; // 듣기 5 · 읽기 5 · 쓰기 5 는 자동 채점, 말하기 3 은 선생님 채점
  const autoItems = items => items.filter(it => it.type !== "speak"), speakItems = items => items.filter(it => it.type === "speak");

  /* ---------- 채점 ---------- */
  const normText = s => String(s || "").toLowerCase().replace(/[’‘`´]/g, "'")
    .replace(/\bit's\b/g, "it is").replace(/\btoday's\b/g, "today is")
    .replace(/[^a-z0-9' ]/g, " ").replace(/\s+/g, " ").trim();

  /* 답: choice → 보기 번호(정답 0, 모름 -1) · order/type → 문자열 */
  function isCorrect(item, ans) {
    if (item.type === "choice") return ans === 0;
    if (item.type === "order") return ans === item.ans;
    if (item.exact) { const f = s => String(s ?? "").replace(/[’‘`´]/g, "'").replace(/？/g, "?").replace(/\s+/g, " ").replace(/ ([?.!])/g, "$1").trim(); return item.ans.some(a => f(a) === f(ans)); }
    return item.ans.some(a => normText(a) === normText(ans));
  }
  const mark = (items, answers) => autoItems(items).map((it, i) => isCorrect(it, answers[i]) ? "1" : "0").join("");

  /* 네 영역 각 25점. 말하기(문항당 0~3점)가 아직 없으면 나머지 세 영역을 100점으로 환산 */
  function scoreOf(items, marks, speak) {
    const s = { L: [0, 0], R: [0, 0], W: [0, 0] };
    autoItems(items).forEach((it, i) => { s[it.area][1]++; if (marks[i] === "1") s[it.area][0]++; });
    const r = a => s[a][0] / s[a][1], pen = (r("L") + r("R") + r("W")) / 3;
    const ok = Array.isArray(speak) && speak.length === N_SPEAK && speak.every(v => v != null);
    const sp = ok ? speak.reduce((a, b) => a + b, 0) / (3 * N_SPEAK) : null, p = x => Math.round(100 * x);
    return { L: p(r("L")), R: p(r("R")), W: p(r("W")), S: ok ? p(sp) : null, total: ok ? p((pen * 3 + sp) / 4) : p(pen) };
  }

  /* ---------- 결과 코드 (전송 실패 때 손으로 옮기는 10글자) ---------- */
  const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 헷갈리는 I O 0 1 제외, 32글자
  const checksum = n => { let h = 5381n; while (n > 0n) { h = (h * 33n + (n & 31n)) % 65521n; n >>= 5n; } return h; };
  function encodeCode(r) {
    let n = BigInt(r.g - 3);
    n = (n << 5n) | BigInt(r.c);
    n = (n << 6n) | BigInt(r.no);
    n = (n << 15n) | BigInt("0b" + r.m);
    r.sv.forEach(v => { n = (n << 2n) | BigInt(v); });
    n = (n << 16n) | checksum(n);
    let s = "";
    for (let i = 0; i < 10; i++) { s = ABC[Number(n & 31n)] + s; n >>= 5n; }
    return s.slice(0, 5) + "-" + s.slice(5);
  }
  function decodeCode(text) {
    const s = String(text).toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (s.length !== 10) return null;
    let n = 0n;
    for (const ch of s) { const k = ABC.indexOf(ch); if (k < 0) return null; n = (n << 5n) | BigInt(k); }
    const chk = n & 65535n; n >>= 16n;
    if (checksum(n) !== chk) return null;
    const take = b => { const v = Number(n & ((1n << BigInt(b)) - 1n)); n >>= BigInt(b); return v; };
    const sv = [take(2), take(2), take(2)].reverse();
    const m = take(15).toString(2).padStart(N_AUTO, "0");
    const no = take(6), c = take(5), g = take(2) + 3;
    if (!no || !c) return null;
    return { g, c, no, m, sv };
  }

  /* ---------- 수준 구분 (4단계) ---------- */
  /* AI에 보내기 전 이름 가리기: 명단·입력 이름(성을 뺀 이름도)과 '제 이름은 …' 꼴 */
  function maskNames(text, names) {
    let t = String(text);
    const all = new Set();
    names.filter(Boolean).forEach(n => { n = n.trim(); if (n.length > 1) all.add(n); if (/^[가-힣]{3,4}$/.test(n)) all.add(n.slice(1)); });
    [...all].sort((a, b) => b.length - a.length).forEach(n => {
      const e = n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      t = t.replace(new RegExp(/[가-힣]/.test(n) ? e : `\\b${e}\\b`, "gi"), "NAME");
    });
    t = t.replace(/\b(name is|name's)\s+(?!NAME)[\w가-힣-]+(\s+[A-Z][\w-]+)*/gi, (m, a) => `${a} NAME`);
    t = t.replace(/\b((?:I'm|I am|This is|friend|mom|mother|dad|father|brother|sister),?)\s+(?!NAME\b|I\b)[A-Z][a-z]+(?:[ -][A-Z][a-z]+)*/g, "$1 NAME");
    return t;
  }

  const LEVELS = ["최상", "상", "중", "하"];
  function assignLevels(list, cfg) {
    const scored = list.filter(s => s.total != null);
    if (cfg.mode === "rank") {
      scored.forEach(s => {
        // 동점자는 같은 수준: 나보다 높은 학생 수로 판단
        const above = 100 * scored.filter(o => o.total > s.total).length / scored.length;
        s.auto = above < cfg.pTop ? "최상" : above < cfg.pTop + cfg.pHi ? "상" : above < 100 - cfg.pLo ? "중" : "하";
      });
    } else scored.forEach(s => { s.auto = s.total >= cfg.top ? "최상" : s.total >= cfg.hi ? "상" : s.total >= cfg.mid ? "중" : "하"; });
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
  const near = (a, b) => Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1;

  /* ---------- 교실 책상 배치. room = {cols, rows, desks:[{id, x, y, g}]}, y=0 이 칠판 쪽 ---------- */
  const SHAPES = {
    "2x2": { name: "4명 (2×2)", cells: [[0,0],[1,0],[0,1],[1,1]] },
    "3x2": { name: "6명 (가로 3×2)", cells: [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1]] },
    "2x3": { name: "6명 (세로 2×3)", cells: [[0,0],[1,0],[0,1],[1,1],[0,2],[1,2]] },
    "T5":  { name: "5명 (2×2+옆 1)", cells: [[0,0],[1,0],[0,1],[1,1],[2,0]] },
    "L3":  { name: "3명 (ㄱ자)", cells: [[0,0],[1,0],[1,1]] },
    "2x1": { name: "2명 (짝)", cells: [[0,0],[1,0]] },
    "4x1": { name: "4명 (한 줄)", cells: [[0,0],[1,0],[2,0],[3,0]] }
  };
  const MAX_SIDE = 20;
  const nextId = room => room.desks.reduce((m, d) => Math.max(m, d.id), 0) + 1;
  const nextGroup = room => { const u = new Set(room.desks.map(d => d.g)); let g = 1; while (u.has(g)) g++; return g; };
  const free = (room, cells, ignore) => cells.every(([x, y]) => x >= 0 && y >= 0 && x < room.cols && y < room.rows && !room.desks.some(d => d.x === x && d.y === y && !(ignore && ignore.has(d.id))));

  function addShape(room, shape) {
    const c = SHAPES[shape].cells, ring = (x, y) => c.flatMap(([a, b]) => [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => [x + a + i, y + b + j])))
      .filter(([a, b]) => a >= 0 && b >= 0 && a < room.cols && b < room.rows);
    for (const gap of [true, false]) for (let y = 0; y < room.rows; y++) for (let x = 0; x < room.cols; x++) {
      const cells = c.map(([a, b]) => [x + a, y + b]);
      if (!free(room, cells) || (gap && !free(room, ring(x, y)))) continue; // 먼저 통로가 남는 곳
      const g = nextGroup(room);
      cells.forEach(([a, b]) => room.desks.push({ id: nextId(room), x: a, y: b, g }));
      return g;
    }
    return null;
  }
  function preset(kind, n) {
    const room = { cols: 11, rows: 8, desks: [] };
    if (kind === "empty") return room;
    if (kind === "U") { // ㄷ자: 왼쪽 줄 → 뒷줄 → 오른쪽 줄, 네 명씩 한 모둠
      const back = Math.max(4, Math.min(12, Math.ceil(n / 3))), side = Math.max(1, Math.ceil((n - back) / 2)), path = [];
      for (let y = 0; y < side; y++) path.push([0, y]);
      for (let x = 0; x < back; x++) path.push([x + 1, side]);
      for (let y = side - 1; y >= 0; y--) path.push([back + 1, y]);
      room.cols = back + 2; room.rows = Math.max(6, side + 1);
      const G = Math.max(1, Math.round(path.length / 4));
      path.forEach(([x, y], i) => room.desks.push({ id: i + 1, x, y, g: Math.floor(i * G / path.length) + 1 }));
      return room;
    }
    const c = SHAPES[kind].cells, w = Math.max(...c.map(p => p[0])) + 1, h = Math.max(...c.map(p => p[1])) + 1;
    const per = Math.floor((room.cols + 1) / (w + 1)), dy = h === 1 ? 1 : h + 1, k = Math.ceil(n / c.length);
    for (let i = 0; i < k; i++) c.forEach(([x, y]) => room.desks.push({ id: nextId(room), x: x + (i % per) * (w + 1), y: y + Math.floor(i / per) * dy, g: i + 1 }));
    room.rows = Math.min(MAX_SIDE, Math.max(room.rows, ...room.desks.map(d => d.y + 1)));
    return room;
  }
  function moveDesks(room, ids, dx, dy) {
    const set = new Set(ids), ds = room.desks.filter(d => set.has(d.id));
    if (!free(room, ds.map(d => [d.x + dx, d.y + dy]), set)) return false;
    ds.forEach(d => { d.x += dx; d.y += dy; }); return true;
  }
  function rotateDesks(room, ids) {
    const set = new Set(ids), ds = room.desks.filter(d => set.has(d.id));
    const x0 = Math.min(...ds.map(d => d.x)), y0 = Math.min(...ds.map(d => d.y)), h = Math.max(...ds.map(d => d.y)) - y0;
    const to = ds.map(d => [x0 + h - (d.y - y0), y0 + (d.x - x0)]);
    // 제자리에서 안 되면 벽 안쪽으로 조금씩 옮겨 보기
    for (let s = 0; s < 6; s++) for (const [a, b] of [[-s, 0], [0, -s], [-s, -s]]) {
      const c = to.map(([x, y]) => [x + a, y + b]);
      if (free(room, c, set)) { ds.forEach((d, i) => { d.x = c[i][0]; d.y = c[i][1]; }); return true; }
    }
    return false;
  }
  /* 모둠 번호를 칠판 쪽 왼쪽부터 다시 매기기 */
  function renumber(room) {
    const top = new Map();
    room.desks.forEach(d => { const t = top.get(d.g); if (!t || d.y < t.y || (d.y === t.y && d.x < t.x)) top.set(d.g, d); });
    const order = [...top].sort((a, b) => a[1].y - b[1].y || a[1].x - b[1].x).map(e => e[0]);
    room.desks.forEach(d => { d.g = order.indexOf(d.g) + 1; });
  }

  /* ---------- 자동으로 앉히기: 고정한 학생은 두고, 모둠마다 수준·평균·성별을 고르게 ----------
     seats = {책상 id: 번호}. 돌려주는 값도 같은 모양 */
  function makeSeating(students, room, opt) {
    const rnd = rngFrom(opt.seed || 1), avoid = new Set((opt.avoid || []).map(p => pairKey(p[0], p[1])));
    const by = new Map(students.map(s => [s.no, s])), lock = new Set((opt.lock || []).map(Number)), fixed = {};
    room.desks.forEach(d => { const s = by.get(opt.seats?.[d.id]); if (s && lock.has(d.id)) fixed[d.id] = s; });
    const used = new Set(Object.values(fixed).map(s => s.no));
    // 자리가 모자라면 앞자리가 필요한 학생부터
    let rest = shuffle(students.filter(s => !used.has(s.no)), rnd).sort((a, b) => !!b.front - !!a.front);
    const groups = new Map(); room.desks.forEach(d => { if (!groups.has(d.g)) groups.set(d.g, []); groups.get(d.g).push(d); });
    // 쓸 책상 고르기: 모둠 인원이 비슷해지도록 한 명씩 채우고, 빈자리는 모둠의 뒤쪽에 남김
    const G = [...groups.values()].map(ds => ({ n: ds.filter(d => fixed[d.id]).length, open: ds.filter(d => !fixed[d.id]).sort((a, b) => a.y - b.y || a.x - b.x) }));
    const take = [];
    rest = rest.slice(0, G.reduce((a, g) => a + g.open.length, 0));
    while (take.length < rest.length) {
      const g = G.filter(x => x.open.length).reduce((a, b) => b.n < a.n ? b : a); take.push(g.open.shift()); g.n++;
    }
    const at = new Map(); Object.entries(fixed).forEach(([id, s]) => at.set(+id, s));
    take.forEach((d, i) => at.set(d.id, rest[i]));
    const all = [...at.values()], n = all.length;
    if (!n) return {};
    const scored = all.filter(s => s.total != null), fb = scored.length ? scored.reduce((a, s) => a + s.total, 0) / scored.length : 50;
    const val = s => s.total == null ? fb : s.total, mean = all.reduce((a, s) => a + val(s), 0) / n;
    const cats = [...LEVELS, null].map(l => ({ f: s => s.level === l, w: 14 }));
    if (opt.sex) ["남", "여"].forEach(x => cats.push({ f: s => s.sex === x, w: 5 }));
    cats.forEach(c => { c.p = all.filter(c.f).length / n; });
    const ys = [...new Set(room.desks.map(d => d.y))].sort((a, b) => a - b);
    const mates = new Map(room.desks.map(d => [d.id, room.desks.filter(o => o.id !== d.id && near(o, d))]));
    const deskIds = [...groups].map(([g, ds]) => [g, ds.map(d => d.id)]), idsOf = new Map(deskIds);
    const gCost = g => {
      const m = idsOf.get(g).map(id => at.get(id)).filter(Boolean); if (!m.length) return 0; let z = 0;
      for (const c of cats) { if (!c.p) continue; const d = m.filter(c.f).length - c.p * m.length; z += c.w * d * d; }
      const d = m.reduce((a, s) => a + val(s), 0) / m.length - mean; z += d * d / 12;
      for (let i = 0; i < m.length; i++) for (let j = i + 1; j < m.length; j++) if (avoid.has(pairKey(m[i].no, m[j].no))) z += 1000;
      return z;
    };
    const dCost = d => {
      const s = at.get(d.id); let z = s.front ? 90 * ys.indexOf(d.y) : 0;
      for (const o of mates.get(d.id)) { const t = at.get(o.id); if (!t) continue;
        if (avoid.has(pairKey(s.no, t.no))) z += 1000;
        if (o.g === d.g && o.y === d.y && s.level && s.level === t.level) z += 4; } // 옆자리는 되도록 다른 수준
      return z;
    };
    const T = take.length > 1 ? 14000 : 0;
    for (let t = 0; t < T; t++) {
      const a = take[Math.floor(rnd() * take.length)], b = take[Math.floor(rnd() * take.length)]; if (a === b) continue;
      const cost = () => dCost(a) + dCost(b) + (a.g === b.g ? 0 : gCost(a.g) + gCost(b.g));
      const swap = () => { const x = at.get(a.id); at.set(a.id, at.get(b.id)); at.set(b.id, x); };
      const c0 = cost(); swap(); const d = cost() - c0, temp = 14 * (1 - t / (T * 0.8));
      if (!(d <= 0 || (temp > 0 && rnd() < Math.exp(-d / temp)))) swap();
    }
    return Object.fromEntries([...at].map(([id, s]) => [id, s.no]));
  }

  /* 지켜지지 않은 조건 찾기 (직접 바꾼 뒤에도 확인) */
  function checkSeating(students, room, seats, avoid) {
    const desk = new Map(room.desks.filter(d => seats[d.id] != null).map(d => [seats[d.id], d])), out = [];
    const ys = [...new Set(room.desks.map(d => d.y))].sort((a, b) => a - b);
    (avoid || []).forEach(([a, b]) => { const x = desk.get(a), y = desk.get(b); if (!x || !y) return;
      if (x.g === y.g) out.push(`${a}번과 ${b}번이 같은 모둠입니다.`); else if (near(x, y)) out.push(`${a}번과 ${b}번이 가까운 자리입니다.`); });
    students.forEach(s => { const d = desk.get(s.no); if (s.front && d && ys.indexOf(d.y) > 1) out.push(`${s.no}번이 앞쪽 두 줄 안에 있지 않습니다.`); });
    return out;
  }

  const api = { maskNames, N_AUTO, N_SPEAK, autoItems, speakItems, LEVELS, SHAPES, MAX_SIDE, normText, isCorrect, mark, scoreOf, encodeCode, decodeCode, assignLevels, rngFrom, shuffle,
    free, nextId, nextGroup, addShape, preset, moveDesks, rotateDesks, renumber, makeSeating, checkSeating };
  if (typeof module !== "undefined") module.exports = api; else root.Logic = api;
})(this);
