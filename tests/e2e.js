// 실행: node tests/e2e.js [스크린샷 폴더]   (Playwright 필요)
// 구글 시트를 흉내 낸 객체 위에서 gas/Code.gs 를 실제로 실행합니다.
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const ROOT = path.join(__dirname, ".."), OUT = process.argv[2];
const { TESTS } = require("../data.js"), L = require("../logic.js");

/* ---- 모의 시트 ---- */
const sheets = {};
const cell = v => {
  if (typeof v === "string" && v[0] === "'") return v.slice(1);
  assert.ok(!/^=/.test(v), "수식 실행됨");
  return v;
};
function mkSheet() {
  const d = [];
  const range = (r, c, h = 1, w = 1) => ({
    getValues: () => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => d[r - 1 + i]?.[c - 1 + j] ?? "")),
    getValue: () => d[r - 1]?.[c - 1] ?? "",
    setValues: v => v.forEach((row, i) => { d[r - 1 + i] ||= []; row.forEach((x, j) => { d[r - 1 + i][c - 1 + j] = cell(x); }); }),
    createTextFinder: t => ({ matchEntireCell: () => ({ findNext: () => Array.from({ length: h }, (_, i) => d[r - 1 + i]?.[c - 1]).some(x => String(x) === t) || null }) })
  });
  return {
    d, getLastRow: () => d.length, appendRow: r => d.push(r.slice()), setFrozenRows() {}, autoResizeColumns() {},
    getRange: (a, b, c, e) => typeof a === "string" ? range(+a.match(/\d+/)[0], a.charCodeAt(0) - 64, 1, a.includes(":") ? 2 : 1) : range(a, b, c, e)
  };
}
const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = mkSheet()) };
const gas = vm.createContext({
  SpreadsheetApp: { getActiveSpreadsheet: () => ss, flush() {} },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  Utilities: { getUuid: () => "12345678-90ab-cdef-1234-567890abcdef", sleep() {} },
  ContentService: { MimeType: { JSON: 1 }, createTextOutput: t => ({ setMimeType: () => t }) }, Date, JSON
});
vm.runInContext(fs.readFileSync(path.join(ROOT, "gas/Code.gs"), "utf8"), gas);
gas.setup(); gas.setup();
const PW = sheets["설정"].d[0][1], API = "AKfycbTESTTESTTESTTESTTEST";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };

(async () => {
  const srv = http.createServer((q, r) => {
    const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]));
    if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "text/plain" }); r.end(fs.readFileSync(f));
  }).listen(0);
  const base = `http://localhost:${srv.address().port}/`, br = await chromium.launch(), errs = [];
  let offline = false;
  const ctx = async o => {
    const c = await br.newContext({ locale: "ko-KR", ...o });
    await c.route("https://script.google.com/**", rt => offline ? rt.abort() : rt.fulfill({
      contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" },
      body: gas.doPost({ postData: { contents: rt.request().postData() } })
    }));
    const p = await c.newPage(); p.setDefaultTimeout(20000);
    p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => d.accept());
    return p;
  };
  const shot = async (p, n, full) => {
    if (OUT) await p.screenshot({ path: path.join(OUT, n + ".png"), fullPage: !!full });
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(over <= 1, `${n} 가로 넘침 ${over}`);
  };

  /* 앞의 wrong 문항은 '모름', 나머지는 정답 */
  async function take(p, g, wrong = 0, shots = []) {
    await p.click("#go");
    for (let i = 0; i < 20; i++) {
      const it = TESTS[g].items[i];
      if (shots.includes(i)) await shot(p, `s${g}-${i + 1}-${p.viewportSize().width}`);
      assert.ok(await p.isDisabled("#next"));
      if (i < wrong) await p.click("#dk");
      else if (it.type === "choice") await p.click(`#a button[data-k="0"]`);
      else if (it.type === "type") await p.fill("#t", it.ans[0].replace(/^./, x => x.toUpperCase()) + ".");
      else {
        let rest = it.ans;
        while (rest) {
          const texts = await p.$$eval(".pool .tile", e => e.map(x => x.textContent));
          const pickText = texts.slice().sort((a, b) => b.length - a.length).find(t => rest.startsWith(t));
          await p.locator(".pool .tile").nth(texts.indexOf(pickText)).click();
          rest = rest.slice(pickText.length).trimStart();
        }
      }
      if (i === 18) { await p.click("#next"); await p.click("#prev"); assert.ok(!(await p.isDisabled("#next")), "이전 답 유지"); }
      await p.click("#next");
    }
    for (const d of await p.$$(".scale")) await (await d.$("button:nth-child(3)")).click();
  }
  const url = g => `${base}index.html?s=${API}&g=${g}&c=2&r=${encodeURIComponent("2027-1학기")}`;
  const begin = async (p, g, no, name) => { await p.goto(url(g)); await p.selectOption("#no", String(no)); await p.fill("#name", name); await p.click("button.main"); };

  /* 학생 */
  const s = await ctx({ viewport: { width: 820, height: 1100 } });
  for (const g of [3, 4, 5, 6]) {
    await s.goto(url(g)); if (g === 3) await shot(s, "s-start");
    await begin(s, g, 7, g === 3 ? "=1+1" : "김하늘"); if (g === 3) await shot(s, "s-sound");
    await take(s, g, 0, [2, 8, 9, 11, 13, 16, 18, 19]);
    await s.fill("#memo", "<img src=x onerror=alert(1)>"); if (g === 3) await shot(s, "s-survey", true);
    await s.click("#send"); await s.waitForSelector("text=제출했어요");
    const row = sheets["응답"].d.at(-1);
    assert.deepEqual([row[3], row[4], row[5], row[7]], [g, 2, 7, 100], `${g}학년 만점`);
  }
  assert.equal(await s.evaluate(() => localStorage.length), 0, "제출 후 기기에 남지 않음");
  /* 새로고침 이어하기, 전송 실패 → 결과 코드 → 다시 보내기 */
  await begin(s, 4, 8, "이바다"); await take(s, 4, 9);
  await s.reload(); await s.click("#go"); offline = true; await s.click("#send"); await s.waitForSelector(".code"); await shot(s, "s-code");
  assert.equal(L.decodeCode(await s.textContent(".code")).m, "0".repeat(9) + "1".repeat(11));
  offline = false; await s.reload(); await s.click("#go"); await s.waitForSelector("text=제출했어요");
  const n0 = sheets["응답"].d.length, last = sheets["응답"].d.at(-1);
  assert.equal(gas.submit_({ id: last[1], g: 4, c: 2, no: 8, m: "1".repeat(20) }).dup, true);
  assert.equal(sheets["응답"].d.length, n0, "같은 제출은 한 번만");
  /* 휴대폰 */
  const m = await ctx({ viewport: { width: 375, height: 720 }, isMobile: true, hasTouch: true });
  await begin(m, 4, 9, "박나무"); await take(m, 4, 0, [2, 7, 13, 18]);

  /* 교사 */
  const t = await ctx({ viewport: { width: 1280, height: 900 } });
  await t.goto(base + "teacher.html"); await shot(t, "t-setup", true);
  await t.fill("#round", "2027-1학기"); await t.press("#round", "Tab");
  await t.selectOption("#g", "4"); await t.selectOption("#c", "2");
  await t.fill("#api", `https://script.google.com/macros/s/${API}/exec`); await t.fill("#key", "wrong"); await t.click("#conn button");
  await t.waitForSelector("text=비밀번호가 다릅니다");
  await t.fill("#key", PW); await t.click("#conn button"); await t.waitForSelector("text=마지막 확인");
  await t.fill("#roster", "7 김하늘 여\n8\t이바다\t남\t앞\n9 박나무 남\n10 최별 여\n11,정솔,여"); await t.fill("#avoid", "7 9"); await t.click("#saveRoster");
  await t.waitForSelector("text=5명 저장");
  await t.click("[data-t=result]");
  const txt = await t.textContent("#app"); assert.ok(/2 \/ 5명/.test(txt) && /미제출/.test(txt), txt.slice(0, 200));
  await t.fill("#code", L.encodeCode({ g: 4, c: 2, no: 10, m: "1".repeat(12) + "0".repeat(8), sv: [1, 2, 3] })); await t.click("#codeF button");
  await t.waitForSelector("text=10번 결과를 추가");
  await t.click("button[data-no='7']:not(.dot)"); await shot(t, "t-detail");
  assert.equal(await t.locator("dialog img").count(), 0, "학생 입력이 태그로 실행되지 않음"); await t.click("#x");
  await t.selectOption("[data-lv='10']", "상"); await t.click("[data-t=seat]"); await t.click("#make"); await t.waitForSelector(".pod");
  assert.equal(await t.locator(".seat:not(.empty)").count(), 5);
  /* 예시 학급 */
  await t.selectOption("#g", "5"); await t.click("#demo"); await shot(t, "t-result", true);
  await t.selectOption("#mode", "rank"); await t.check("#useSpeak"); await t.click("[data-t=seat]"); await t.click("#make"); await shot(t, "t-pods", true);
  const names = () => t.$$eval(".seat b", e => e.map(x => x.textContent));
  const before = await names(); assert.equal(new Set(before).size, 26);
  await t.locator(".seat:not(.empty)").nth(0).click(); await t.locator(".seat:not(.empty)").nth(9).click();
  const after = await names(); assert.equal(after[0], before[9]); assert.equal(after[9], before[0]);
  await t.check("#flip"); await t.uncheck("#showLv"); await shot(t, "t-pods-flip", true);
  assert.equal(await t.locator(".teacher-only:visible").count(), 0);
  await t.uncheck("#flip"); await t.selectOption("#layout", "rows"); await t.click("#make"); await t.check("#showLv"); await shot(t, "t-rows", true);
  await t.emulateMedia({ media: "print" }); assert.equal(await t.locator(".teacher-only:visible").count(), 0, "인쇄에 수준 없음");
  await shot(t, "t-print", true); await t.emulateMedia({ media: "screen" });
  await t.click("[data-t=items]"); await shot(t, "t-items");
  await t.setViewportSize({ width: 390, height: 800 });
  for (const x of ["result", "seat", "setup"]) { await t.click(`[data-t=${x}]`); await shot(t, "t-m-" + x); }
  await t.click("#demo"); await shot(t, "t-m-setup2", true); assert.equal(await t.inputValue("#g"), "5");
  assert.deepEqual(errs, []);
  console.log("E2E 통과. 시트 기록", sheets["응답"].d.length - 1, "건");
  await br.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
