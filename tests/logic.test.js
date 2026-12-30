// 실행: node --test tests/logic.test.js
const test = require("node:test"), assert = require("node:assert");
const L = require("../logic.js"), { TESTS, AREAS } = require("../data.js");

test("문항: 학년별 20개, 정답·보기·조각이 올바름", () => {
  for (const g of [3, 4, 5, 6]) {
    const it = TESTS[g].items;
    assert.equal(it.length, 20);
    assert.deepEqual(["L", "R", "W"].map(a => it.filter(x => x.area === a).length), [8, 7, 5]);
    it.forEach((x, i) => {
      const at = `${g}학년 ${i + 1}번`;
      assert.ok(AREAS[x.area] && [1, 2, 3].includes(x.lv) && x.skill && x.q, at);
      if (x.area === "L") assert.ok(x.say, at);
      if (x.type === "choice") { assert.equal(x.opts.length, 4, at); assert.equal(new Set(x.opts).size, 4, at); }
      if (x.type === "order") {
        const join = x.ans.includes(" ") ? " " : "";
        // 조각으로 정답을 만들 수 있고, 처음 순서가 정답이 아니어야 함
        assert.notEqual(x.tiles.join(join), x.ans, at);
        const flat = s => s.replace(/ /g, "").split("").sort().join("");
        assert.equal(flat(x.tiles.join("")), flat(x.ans), at);
      }
      if (x.type === "type") assert.ok(L.isCorrect(x, x.ans[0]), at);
    });
  }
});
test("쓰기 채점은 대소문자·문장부호·줄임말을 너그럽게", () => {
  const it = TESTS[5].items[19];
  for (const a of ["It's Monday.", "it’s monday", "IT IS MONDAY!", "Today's Monday"]) assert.ok(L.isCorrect(it, a), a);
  for (const a of ["", "Monday", "It's Sunday", undefined, -1]) assert.ok(!L.isCorrect(it, a), a);
});
test("결과 코드 왕복과 오타 감지", () => {
  const rnd = L.rngFrom(7), R = n => Math.floor(rnd() * n);
  let missed = 0;
  for (let i = 0; i < 3000; i++) {
    const r = { g: 3 + R(4), c: 1 + R(31), no: 1 + R(63), m: Array.from({ length: 20 }, () => R(2)).join(""), sv: [R(4), R(4), R(4)] };
    const code = L.encodeCode(r);
    assert.deepEqual(L.decodeCode(code.toLowerCase().replace("-", " ")), r);
    const p = [0, 1, 2, 3, 4, 6, 7, 8, 9, 10][R(10)], ch = code[p] === "K" ? "M" : "K";
    if (L.decodeCode(code.slice(0, p) + ch + code.slice(p + 1))) missed++;
  }
  assert.ok(missed < 15, `놓친 오타 ${missed}`);
  assert.equal(L.decodeCode("hello"), null);
});
const klass = (n, seed) => { const r = L.rngFrom(seed);
  return L.assignLevels(Array.from({ length: n }, (_, i) => ({ no: i + 1, total: Math.round(r() * 20) * 5, sex: i % 2 ? "남" : "여", front: i === 4 || i === 9 })), { mode: "rank", pHi: 30, pLo: 30 }); };
test("동점자는 같은 수준", () => {
  const s = L.assignLevels([80, 80, 80, 40].map((total, i) => ({ no: i, total })), { mode: "rank", pHi: 25, pLo: 25 });
  assert.deepEqual(s.map(x => x.level), ["상", "상", "상", "하"]);
});
test("모둠: 전원 한 번씩, 수준이 고르고, 떨어질 학생은 분리", () => {
  for (let n = 5; n <= 34; n++) for (let seed = 1; seed <= 3; seed++) {
    const st = klass(n, seed * 100 + n), by = new Map(st.map(s => [s.no, s])), count = Math.max(1, Math.round(n / 4));
    const avoid = n > 8 ? [[1, 2], [3, 4], [1, 5]] : [];
    const gs = L.makeGroups(st, { count, seed, sex: true, avoid, pair: "near" });
    assert.deepEqual(gs.flat().sort((a, b) => a - b), st.map(s => s.no));
    const sz = gs.map(g => g.length); assert.ok(Math.max(...sz) - Math.min(...sz) <= 1);
    assert.deepEqual(L.checkPlan(gs, "pods", st, avoid, 3), []);
    for (const lv of ["상", "하"]) { const c = gs.map(g => g.filter(x => by.get(x).level === lv).length); assert.ok(Math.max(...c) - Math.min(...c) <= 1, `${n}명 ${lv} ${c}`); }
  }
});
test("짝 줄: 전원 한 번씩, 앞자리·분리 조건", () => {
  for (const n of [11, 20, 25, 30]) for (let seed = 1; seed <= 4; seed++) {
    const st = klass(n, seed), avoid = [[1, 2], [3, 4]];
    const p = L.makeRows(st, { pairs: 3, seed, sex: true, avoid, pair: "near" });
    assert.deepEqual(p.slice().sort((a, b) => a - b), st.map(s => s.no));
    assert.deepEqual(L.checkPlan(p, "rows", st, avoid, 3), []);
  }
});
