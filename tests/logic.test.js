// 실행: node --test tests/logic.test.js
const test = require("node:test"), assert = require("node:assert");
const L = require("../logic.js"), { TESTS, AREAS, STANDARDS } = require("../data.js");

test("문항: 영역별 개수, 정답·조각, 성취기준 연결", () => {
  assert.equal(Object.keys(STANDARDS).length, 40);
  for (const g of [3, 4, 5, 6]) {
    const it = TESTS[g].items;
    assert.equal(it.map(x => x.area).join(""), "LLLLLRRRRRWWWWWSSS");
    // 학년군: 3~5학년은 4영 중심(5학년 도전만 6영), 6학년은 6영
    it.forEach((x, i) => {
      const at = `${g}학년 ${i + 1}번`;
      assert.ok(STANDARDS[x.std], at); assert.equal(x.std.slice(2, 4), "LR".includes(x.area) ? "01" : "02", at);
      assert.equal(x.std[0], g === 6 || (g === 5 && x.lv === 3 && x.area !== "S") ? "6" : "4", at);
      assert.ok(AREAS[x.area] && [1, 2, 3].includes(x.lv) && x.skill && x.q, at);
      if (x.area === "L") assert.ok(x.say, at);
      if (x.type === "choice") assert.equal(new Set(x.opts).size, 4, at);
      if (x.type === "order") { // 정답이 되는 조각 조합은 하나뿐이어야 함
        const need = x.n || x.tiles.length, join = x.ans.includes(" ") ? " " : ""; let ways = new Set();
        const go = p => { if (p.length === need) { const s = p.map(k => x.tiles[k]).join(join); if (s === x.ans) ways.add([...p].sort().map(k => x.tiles[k]).join("|")); return; } x.tiles.forEach((_, k) => { if (!p.includes(k)) go([...p, k]); }); };
        go([]); assert.equal(ways.size, 1, at); assert.notEqual(x.tiles.slice(0, need).join(join), x.ans, at);
      }
      if (x.type === "type") x.ans.forEach(a => assert.ok(L.isCorrect(x, a), at));
      if (x.type === "speak") assert.ok(x.rub.length === 4 && x.model && x.sec && x.say, at);
    });
  }
});
test("쓰기 채점: 너그러운 문항과 대문자·부호를 보는 문항", () => {
  const zoo = TESTS[6].items[14], cap = TESTS[6].items[12];
  for (const a of ["I went to the zoo.", "i went to the zoo", "We went to the zoo!"]) assert.ok(L.isCorrect(zoo, a), a);
  for (const a of ["", "I go to the zoo.", undefined, -1, null]) assert.ok(!L.isCorrect(zoo, a), String(a));
  for (const a of ["What is your name?", " What  is your name ? "]) assert.ok(L.isCorrect(cap, a), a);
  for (const a of ["what is your name?", "What is your name", "What is your name.", null]) assert.ok(!L.isCorrect(cap, a), String(a));
});
test("네 영역 25점씩, 말하기 미채점이면 세 영역으로 환산", () => {
  const it = TESTS[4].items, all = "1".repeat(15);
  assert.equal(L.scoreOf(it, all, [3, 3, 3]).total, 100); assert.equal(L.scoreOf(it, all, [0, 0, 0]).total, 75);
  assert.equal(L.scoreOf(it, all, [3, null, 3]).total, 100); assert.equal(L.scoreOf(it, all, [3, null, 3]).S, null);
  assert.deepEqual(L.scoreOf(it, "111110000000000", [3, 0, 0]), { L: 100, R: 0, W: 0, S: 33, total: 33 });
});
test("결과 코드 왕복과 오타 감지", () => {
  const rnd = L.rngFrom(7), R = n => Math.floor(rnd() * n);
  let missed = 0;
  for (let i = 0; i < 3000; i++) {
    const r = { g: 3 + R(4), c: 1 + R(31), no: 1 + R(63), m: Array.from({ length: 15 }, () => R(2)).join(""), sv: [R(4), R(4), R(4)] };
    const code = L.encodeCode(r);
    assert.deepEqual(L.decodeCode(code.toLowerCase().replace("-", " ")), r);
    const p = [0, 1, 2, 3, 4, 6, 7, 8, 9, 10][R(10)], ch = code[p] === "K" ? "M" : "K";
    if (L.decodeCode(code.slice(0, p) + ch + code.slice(p + 1))) missed++;
  }
  assert.ok(missed < 15, `놓친 오타 ${missed}`);
  assert.equal(L.decodeCode("hello"), null);
});
const CFG = { mode: "rank", pTop: 20, pHi: 30, pLo: 20 };
const klass = (n, seed) => { const r = L.rngFrom(seed);
  return L.assignLevels(Array.from({ length: n }, (_, i) => ({ no: i + 1, total: Math.round(r() * 20) * 5, sex: i % 2 ? "남" : "여", front: i === 4 || i === 9 })), CFG); };
const overlap = room => new Set(room.desks.map(d => d.x + "," + d.y)).size !== room.desks.length || room.desks.some(d => d.x < 0 || d.y < 0 || d.x >= room.cols || d.y >= room.rows);

test("4단계: 점수 기준과 비율 기준, 동점자는 같은 수준", () => {
  const cut = L.assignLevels([100, 90, 89, 75, 74, 50, 49].map((total, no) => ({ no, total })), { mode: "cut", top: 90, hi: 75, mid: 50 });
  assert.deepEqual(cut.map(s => s.level), ["최상", "최상", "상", "상", "중", "중", "하"]);
  const rank = L.assignLevels([90, 90, 80, 70, 60, 50, 40, 30, 20, 10].map((total, no) => ({ no, total })), CFG);
  assert.deepEqual(rank.map(s => s.level), ["최상", "최상", "상", "상", "상", "중", "중", "중", "하", "하"]);
  const tie = L.assignLevels([80, 80, 80, 40].map((total, no) => ({ no, total })), CFG);
  assert.deepEqual(tie.map(s => s.level), ["최상", "최상", "최상", "중"]);
});
test("시작 모양: 겹치지 않고 책상 수가 모자라지 않음", () => {
  for (const k of ["2x2", "3x2", "2x3", "2x1", "U"]) for (let n = 1; n <= 40; n++) {
    const r = L.preset(k, n); assert.ok(!overlap(r), `${k} ${n}`); assert.ok(r.desks.length >= n && r.desks.length < n + 7, `${k} ${n} ${r.desks.length}`);
  }
});
test("책상 추가·이동·돌리기는 겹침과 벽을 막음", () => {
  const r = L.preset("empty"); let c = 0; while (L.addShape(r, "2x2")) c++;
  assert.ok(c >= 12); assert.ok(!overlap(r));
  const q = L.preset("empty"); L.addShape(q, "4x1"); L.addShape(q, "2x2");
  const one = q.desks.filter(d => d.g === 1).map(d => d.id);
  assert.equal(L.moveDesks(q, one, -1, 0), false); assert.equal(L.moveDesks(q, one, 5, 0), false);
  assert.equal(L.moveDesks(q, one, 0, 4), true); assert.equal(L.rotateDesks(q, one), true); assert.ok(!overlap(q));
  assert.equal(new Set(q.desks.filter(d => d.g === 1).map(d => d.x)).size, 1);
});
test("자동 배치: 전원 한 번씩, 4단계가 고르고, 조건을 지킴", () => {
  for (const kind of ["2x2", "3x2", "U"]) for (let n = 12; n <= 32; n += 4) for (let seed = 1; seed <= 2; seed++) {
    const st = klass(n, seed * 100 + n), by = new Map(st.map(s => [s.no, s])), room = L.preset(kind, n), avoid = [[1, 2], [3, 4]];
    const seats = L.makeSeating(st, room, { seed, sex: true, avoid });
    assert.deepEqual(Object.values(seats).sort((a, b) => a - b), st.map(s => s.no));
    assert.deepEqual(L.checkSeating(st, room, seats, avoid), [], `${kind} ${n}`);
    const g = new Map(); room.desks.forEach(d => { if (seats[d.id]) g.set(d.g, [...(g.get(d.g) || []), by.get(seats[d.id])]); });
    const sz = [...g.values()].map(x => x.length); assert.ok(Math.max(...sz) - Math.min(...sz) <= 1);
    for (const lv of L.LEVELS) { const c = [...g.values()].map(x => x.filter(s => s.level === lv).length); assert.ok(Math.max(...c) - Math.min(...c) <= 1, `${kind} ${n}명 ${lv} ${c}`); }
  }
});
test("고정한 학생은 그대로, 책상이 모자라면 앞자리 학생부터", () => {
  const st = klass(20, 5), room = L.preset("2x2", 20);
  const seats = L.makeSeating(st, room, { seed: 3, seats: { 7: 12, 20: 1, 3: 2 }, lock: [7, 20] });
  assert.equal(seats[7], 12); assert.equal(seats[20], 1); assert.equal(new Set(Object.values(seats)).size, 20);
  const small = L.makeSeating(st, L.preset("2x2", 4), { seed: 3 });
  assert.equal(Object.keys(small).length, 4); assert.ok([5, 10].every(n => Object.values(small).includes(n)));
  assert.deepEqual(L.makeSeating([], room, {}), {}); assert.deepEqual(L.makeSeating(st, L.preset("empty"), {}), {});
});
test("AI에 보내기 전 이름 가리기", () => {
  const n = ["김하늘", "Minho", "", undefined];
  assert.equal(L.maskNames("Hello! My name is Haneul Kim.", n), "Hello! My name is NAME.");
  assert.equal(L.maskNames("I'm minho", n), "I'm NAME");
  assert.equal(L.maskNames("my name is 하늘", n), "my name is NAME");
  assert.equal(L.maskNames("This is my friend, Jisu. She is tall.", n), "This is my friend, NAME. She is tall.");
  for (const s of ["I'm ten years old. I like soccer.", "It's a banana. It's yellow.", "I went to the park with my family. It was fun.", "This is my friend. She is tall."]) assert.equal(L.maskNames(s, n), s);
});
