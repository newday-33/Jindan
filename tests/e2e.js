// 실행: node tests/e2e.js student | teacher  [스크린샷 폴더]   (Playwright 필요. 둘은 독립이라 동시에 돌려도 됩니다)
// 구글 시트를 흉내 낸 객체 위에서 gas/Code.gs 를 실제로 실행합니다.
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const ROOT = path.join(__dirname, ".."), PART = process.argv[2], OUT = process.argv[3];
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
    getValue: () => d[r - 1]?.[c - 1] ?? "", getRow: () => r,
    setValues: v => v.forEach((row, i) => { d[r - 1 + i] ||= []; row.forEach((x, j) => { d[r - 1 + i][c - 1 + j] = cell(x); }); }),
    createTextFinder: t => ({ matchEntireCell: () => ({ findNext: () => Array.from({ length: h }, (_, i) => d[r - 1 + i]?.[c - 1]).reduce((f, x, i) => f || (String(x) === t ? range(r + i, c) : null), null) }) })
  });
  return {
    d, getLastRow: () => d.length, appendRow: r => d.push(r.slice()), setFrozenRows() {}, autoResizeColumns() {},
    getRange: (a, b, c, e) => typeof a === "string" ? range(+a.match(/\d+/)[0], a.charCodeAt(0) - 64, 1, a.includes(":") ? 2 : 1) : range(a, b, c, e)
  };
}
const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = mkSheet()) };
const files = {}, folders = {}, props = {}, aiCalls = [];
/* 흉내 낸 AI: 2점씩, 까닭에는 태그를 넣어 봄. 첫 조각은 생각 과정 */
const wrap = v => JSON.stringify({ candidates: [{ content: { parts: [{ text: "생각", thought: true }, { text: JSON.stringify(v) }] } }] });
const ai = { code: 200, body: p => wrap(JSON.parse(p.split("\n\n")[1]).answers.map(a => ({ i: a.i, score: 2, why: "<img src=x onerror=alert(1)> 낱말로 답함" }))) };
const gas = vm.createContext({
  DriveApp: {
    getFoldersByName: n => { let f = folders[n]; return { hasNext: () => !!f, next: () => f }; },
    createFolder: n => (folders[n] = { createFile: b => { const id = "file" + Object.keys(files).length; files[id] = b; return { getId: () => id }; } }),
    getFileById: id => ({ getBlob: () => ({ getContentType: () => files[id].mime, getBytes: () => files[id].bytes }) })
  },
  SpreadsheetApp: { getActiveSpreadsheet: () => ss, flush() {} },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  Utilities: { getUuid: () => "12345678-90ab-cdef-1234-567890abcdef", sleep() {},
    newBlob: (bytes, mime, name) => ({ bytes, mime, name }), base64Decode: s => Buffer.from(s, "base64"), base64Encode: b => Buffer.from(b).toString("base64") },
  PropertiesService: { getScriptProperties: () => ({ getProperty: n => props[n] ?? null }) },
  UrlFetchApp: { fetch: (url, o) => { aiCalls.push({ url, ...o }); return { getResponseCode: () => ai.code, getContentText: () => ai.body(JSON.parse(o.payload).contents[0].parts[0].text) }; } },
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
  const base = `http://localhost:${srv.address().port}/`, br = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"] }), errs = [];
  let offline = false;
  const ctx = async o => {
    const { mic = true, ...rest } = o, c = await br.newContext({ locale: "ko-KR", ...rest });
    if (!mic) await c.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error("denied")); });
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
  async function take(p, g, no, { wrong = 0, shots = [], speak = false, mic = true } = {}) {
    await p.click("#go");
    const of = a => TESTS[g].items.map((q, i) => q.area === a ? i : -1).filter(i => i >= 0), sp = speak ? of("S") : [];
    const order = no % 2 ? [...of("L"), ...sp, ...of("R"), ...of("W")] : [...of("L"), ...of("R"), ...sp, ...of("W")];
    for (const [at, i] of order.entries()) {
      const it = TESTS[g].items[i];
      await p.waitForSelector(`h2:text("${at + 1}. ")`);
      if (shots.includes(i)) await shot(p, `s${g}-${i + 1}-${p.viewportSize().width}`);
      assert.ok(await p.isDisabled("#next"));
      if (it.type === "speak") {
        if (i === 17 && mic) await p.click("#dk");
        else { await p.click("#rg");
          if (mic) { await p.waitForSelector("#rs"); assert.ok(await p.isDisabled("#next"), "녹음 중에는 못 넘어감"); await p.waitForTimeout(350); if (shots.includes(i)) await shot(p, `s${g}-rec`); await p.click("#rs"); await p.waitForSelector("audio"); }
          else await p.waitForSelector("text=나중에 선생님과 직접"); }
      } else if (i < wrong) await p.click("#dk");
      else if (it.type === "choice") await p.click(`#a button[data-k="0"]`);
      else if (it.type === "type") await p.fill("#t", it.exact ? it.ans[0] : it.ans[0].toUpperCase() + ".");
      else {
        let rest = it.ans;
        while (rest) {
          const texts = await p.$$eval(".pool .tile", e => e.map(x => x.textContent));
          const pickText = texts.slice().sort((a, b) => b.length - a.length).find(t => rest.startsWith(t));
          await p.locator(".pool .tile").nth(texts.indexOf(pickText)).click();
          rest = rest.slice(pickText.length).trimStart();
        }
        if (it.n && await p.locator(".pool .tile").count()) { const n = await p.locator(".line .tile").count(); await p.locator(".pool .tile").first().click(); assert.equal(await p.locator(".line .tile").count(), n, "정해진 개수까지만"); }
      }
      if (i === 13) { await p.click("#next"); await p.click("#prev"); assert.ok(!(await p.isDisabled("#next")), "이전 답 유지"); }
      await p.click("#next");
    }
    for (const d of await p.$$(".scale")) await (await d.$("button:nth-child(3)")).click();
  }
  const url = (g, x = "&v=1") => `${base}index.html?s=${API}&g=${g}&c=2&r=${encodeURIComponent("2027-1학기")}${x}`;
  const begin = async (p, g, no, name, x) => { await p.goto(url(g, x)); await p.selectOption("#no", String(no)); await p.fill("#name", name); await p.click("button.main"); };

  if (PART !== "teacher") {
  /* 학생 */
  const s = await ctx({ viewport: { width: 820, height: 1100 } });
  for (const g of [3, 4, 5, 6]) { // 6학년은 짝수 번호(말하기 위치가 다름)
    const no = g === 6 ? 8 : 7;
    await s.goto(url(g)); if (g === 3) await shot(s, "s-start");
    await begin(s, g, no, g === 3 ? "=1+1" : "김하늘"); await s.click("#mic"); await s.waitForSelector("text=마이크가 준비"); if (g === 3) await shot(s, "s-sound");
    await take(s, g, no, { speak: true, shots: OUT ? [10, 13, 14, 15, 17] : [] });
    await s.fill("#memo", "<img src=x onerror=alert(1)>");
    await s.click("#send"); await s.waitForSelector("text=제출했어요");
    const row = sheets["응답"].d.at(-1);
    assert.deepEqual([row[3], row[4], row[5], row[7]], [g, 2, no, 100], `${g}학년 만점`);
    assert.deepEqual(JSON.parse(row[15]).slice(15), ["rec", "rec", -1]);
  }
  if (process.env.DEBUG) console.log(Object.values(files).map(f => [f.bytes.length, f.mime, f.name]));
  assert.equal(sheets["녹음"].d.length - 1, 8, "네 명 × 녹음 2개"); assert.ok(Object.values(files).every(f => f.bytes.length > 500 && /^audio\//.test(f.mime) && /번_말하기[12]_/.test(f.name)));
  assert.equal(await s.evaluate(() => localStorage.length), 0, "제출 후 기기에 남지 않음");
  assert.equal(gas.audio_({ id: "nobody-0000", q: 1, mime: "audio/webm", b64: "AAAA" }).ok, false, "결과를 내지 않은 녹음은 받지 않음");
  /* 새로고침 이어하기, 전송 실패 → 결과 코드 → 다시 보내기 (녹음도 남아 있어야 함) */
  await begin(s, 4, 10, "이바다"); await take(s, 4, 10, { wrong: 6, speak: true });
  await s.reload(); await s.click("#go"); offline = true; await s.click("#send"); await s.waitForSelector(".code"); await shot(s, "s-code");
  assert.equal(L.decodeCode(await s.textContent(".code")).m, "0".repeat(6) + "1".repeat(9));
  offline = false; await s.reload(); await s.click("#go"); await s.waitForSelector("text=제출했어요");
  assert.equal(sheets["녹음"].d.length - 1, 10);
  const n0 = sheets["응답"].d.length, last = sheets["응답"].d.at(-1);
  assert.equal(gas.submit_({ id: last[1], g: 4, c: 2, no: 10, m: "1".repeat(15) }).dup, true);
  assert.equal(sheets["응답"].d.length, n0, "같은 제출은 한 번만");
  /* 마이크가 막힌 휴대폰 */
  const m = await ctx({ viewport: { width: 375, height: 720 }, isMobile: true, hasTouch: true, mic: false });
  await begin(m, 4, 9, "박나무"); await take(m, 4, 9, { speak: true, mic: false, shots: [2, 10, 13, 16] }); await m.click("#send"); await m.waitForSelector("text=제출했어요");
  assert.deepEqual(JSON.parse(sheets["응답"].d.at(-1)[15]).slice(15), ["obs", "obs", "obs"]);
  /* 말하기 녹음을 끈 주소, 시간이 다 된 경우 */
  await begin(s, 5, 11, "정솔", ""); assert.equal(await s.locator("#mic").count(), 0); await s.click("#go"); assert.equal(await s.textContent("#count"), "1 / 15");
  await s.click(`#a button[data-k="0"]`); await s.click("#next");
  await s.evaluate(() => { const o = Date.now, d = 21 * 60000; Date.now = () => o() + d; }); await s.waitForSelector("text=약속한 시간"); await shot(s, "s-time");
  await s.click("#more"); await s.click(`#a button[data-k="0"]`); await s.click("#next"); await s.waitForSelector(".scale");
  for (const d of await s.$$(".scale")) await (await d.$("button")).click();
  await s.click("#send"); await s.waitForSelector("text=제출했어요"); assert.equal(sheets["응답"].d.at(-1)[14], "M11" + "0".repeat(13));
  }
  if (PART !== "student") {
  /* 교사 */
  sheets["응답"].d.length = 1;
  for (const [no, name] of [[7, "김하늘"], [8, "이바다"]]) assert.ok(gas.submit_({ id: "seed-0000" + no, g: 4, c: 2, no, name, round: "2027-1학기", m: "1".repeat(15), ans: [...Array(15).fill(0), "rec", "obs", -1], sv: [1, 2, 3], memo: "<img src=x onerror=alert(1)>", sec: 600, score: { total: 100, L: 100, R: 100, W: 100 } }).ok);
  const t = await ctx({ viewport: { width: 1280, height: 1300 } });
  /* 0.2초짜리 진짜 소리 파일(WAV)을 녹음 대신 저장 */
  { const n = 1600, w = Buffer.alloc(44 + n * 2); w.write("RIFF", 0); w.writeUInt32LE(36 + n * 2, 4); w.write("WAVEfmt ", 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(1, 22); w.writeUInt32LE(8000, 24); w.writeUInt32LE(16000, 28); w.writeUInt16LE(2, 32); w.writeUInt16LE(16, 34); w.write("data", 36); w.writeUInt32LE(n * 2, 40);
    assert.ok(gas.audio_({ id: "seed-00007", q: 1, mime: "audio/webm", b64: w.toString("base64") }).ok); }
  assert.equal(gas.voice_({ id: "seed-00007", q: 1, key: "x" }).error, "bad_key");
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
  await t.fill("#code", L.encodeCode({ g: 4, c: 2, no: 10, m: "1".repeat(10) + "0".repeat(5), sv: [1, 2, 3] })); await t.click("#codeF button");
  await t.waitForSelector("text=10번 결과를 추가");
  await t.click("button[data-no='7']:not(.dot)"); await shot(t, "t-detail");
  assert.equal(await t.locator("dialog img").count(), 0, "학생 입력이 태그로 실행되지 않음"); await t.click("#x");
  /* 종이 입력, 말하기 채점 */
  await t.click("#paper"); await t.fill("#pno", "11"); for (const v of [0, 1, 5, 6, 10]) await t.check(`#pf input[value="${v}"]`); await t.click("#pf .main"); await t.waitForSelector("text=11번 저장"); await shot(t, "t-paperform"); await t.click("#x");
  const tr = no => t.locator("tr", { has: t.locator(`[data-lv='${no}']`) });
  assert.ok(/33\*/.test(await tr(11).innerText())); assert.ok(/100\*/.test(await tr(7).innerText()));
  await t.click("#goSpeak"); await t.click("[data-v='seed-00007|1']"); await t.waitForFunction(() => document.querySelector("[data-v]").textContent === "▶ 듣기"); assert.equal(await t.textContent("#vm"), "", "녹음 재생");
  await t.click("[data-p='7|0|3']"); await t.click("[data-p='7|1|2']"); assert.equal(await t.getAttribute("[data-p='7|2|0']", "aria-pressed"), "true", "모름은 0점으로 시작"); await shot(t, "t-speak", true);
  /* AI 점수 제안 */
  assert.equal(gas.grade_({ key: "x" }).error, "bad_key"); assert.equal(aiCalls.length, 0);
  const amsg = async re => t.waitForFunction(s => new RegExp(s).test(document.querySelector("#am").textContent), re);
  await t.click("#aiGo"); await amsg("새로 제안받을 답이 없습니다");
  await t.fill("[data-w='8|1']", "banana 하늘"); await t.fill("[data-w='8|2']", "I'm Minsu. I like soccer.");
  const send = async () => { await t.click("#aiGo"); await t.click("#aiF .main"); };
  await send(); await amsg("GEMINI_KEY"); assert.equal(aiCalls.length, 0); props.GEMINI_KEY = "secret-key";
  ai.code = 429; await send(); await amsg("한도"); ai.code = 200; aiCalls.length = 0;
  const good = ai.body; ai.body = () => wrap([{ i: 0, score: 9 }, { i: 5, score: 1 }, null]); await send(); await amsg("0개 제안.*빠진 답"); ai.body = good; aiCalls.length = 0;
  await t.click("#aiGo"); assert.deepEqual(await t.$$eval("[data-i]", e => e.map(x => x.value)), ["banana NAME", "I'm NAME. I like soccer."]); await shot(t, "t-ai-dialog");
  await t.fill("[data-i='1']", "I like soccer."); await t.click("#aiF .main"); await amsg("2개 제안"); await shot(t, "t-ai", true);
  const sent = aiCalls.map(c => c.payload).join(); assert.equal(aiCalls.length, 2);
  assert.ok(sent.includes("I like soccer.") && !/하늘|이바다|Minsu|seed-|audio|secret-key|2027/.test(sent) && !sent.includes(PW), "이름·번호·녹음은 보내지 않음"); assert.ok(aiCalls.every(c => c.headers["x-goog-api-key"] === "secret-key" && !c.url.includes("secret")));
  assert.equal(await t.locator("#app .why img").count(), 0); assert.ok(await t.locator("[data-p='8|1|2'].sug").count());
  assert.equal(await t.getAttribute("[data-p='8|1|2']", "aria-pressed"), "false", "제안은 점수가 아님");
  await t.fill("[data-w='8|1']", "yellow banana"); assert.equal(await t.locator("[data-p^='8|1|'].sug").count(), 0, "글을 고치면 제안이 사라짐");
  await t.reload(); await t.click("[data-t=speak]"); assert.equal(await t.inputValue("[data-w='8|1']"), "yellow banana"); assert.ok(await t.locator("[data-p='8|2|2'].sug").count());
  await t.click("[data-t=result]"); assert.ok(/89/.test(await tr(7).innerText()) && /56/.test(await tr(7).innerText()), "말하기 반영 점수");
  await t.selectOption("[data-lv='10']", "최상"); await t.click("[data-t=seat]");
  const D = "#floor .desk", room = p => p.evaluate(() => [...document.querySelectorAll("#floor .desk")].map(d => ({ id: +d.dataset.d, x: parseInt(d.style.gridColumnStart) - 1, y: parseInt(d.style.gridRowStart) - 1, name: d.querySelector("b").textContent, g: parseInt(d.querySelector(".g").textContent) })));
  const drag = async (p, a, b) => { const q = async o => o.sel ? p.locator(o.sel).first().boundingBox().then(r => [r.x + r.width / 2, r.y + r.height / 2]) : p.locator("#floor").boundingBox().then(r => [r.x + (o.x + .5) * r.width / o.cols, r.y + (o.y + .5) * r.height / o.rows]);
    const [x, y] = await q(a), [u, v] = await q(b); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move((x + u) / 2, (y + v) / 2, { steps: 4 }); await p.mouse.move(u, v, { steps: 4 }); await p.mouse.up(); };
  /* 빈 교실에서 직접 놓기 */
  await shot(t, "t-room0"); await t.selectOption("#start", "empty"); await t.click("#apply");
  await t.click("#addG"); assert.equal((await room(t)).length, 4);
  await t.selectOption("#toG", "new"); assert.equal(new Set((await room(t)).map(d => d.g)).size, 2); await t.click("#undo"); assert.equal(new Set((await room(t)).map(d => d.g)).size, 1);
  const at = (x, y) => ({ x, y, cols: 11, rows: 8 });
  await drag(t, { sel: D }, at(5, 4)); let rm = await room(t); assert.deepEqual([rm[0].x, rm[0].y, rm.length], [5, 4, 4], "모둠 끌기");
  await drag(t, { sel: D }, at(10, 7)); assert.deepEqual((await room(t))[0].x, 5, "교실 밖은 막음"); assert.equal((await room(t)).length, 4);
  const fb = await t.locator("#floor").boundingBox(); await t.mouse.click(fb.x + fb.width * .05, fb.y + 6 * 70 + 35); assert.equal((await room(t)).length, 5, "빈 바닥 누르면 책상");
  await t.selectOption("#unit", "desk"); await drag(t, at(5, 4), at(8, 1)); rm = await room(t); assert.ok(rm.some(d => d.x === 8 && d.y === 1) && rm.length === 5, "책상 하나 끌기");
  await t.click("#delD"); assert.equal((await room(t)).length, 4); await t.click("#undo"); await t.selectOption("#unit", "group");
  /* 학생을 직접 앉히기: 누르기, 끌기, 맞바꾸기, 빼기, 고정 */
  await t.click("[data-m=seat]"); assert.equal(await t.locator("#tray .desk").count(), 5);
  const nm = async () => (await room(t)).map(d => d.name);
  await t.click("#tray .desk[data-no='7']"); await t.locator(D).nth(0).click(); assert.equal((await nm())[0], "김하늘");
  const ids = (await room(t)).map(d => d.id), S = i => ({ sel: `#floor [data-d="${ids[i]}"]` });
  await drag(t, { sel: "#tray .desk[data-no='8']" }, S(1)); assert.equal((await nm())[1], "이바다");
  await drag(t, S(0), S(1)); assert.deepEqual((await nm()).slice(0, 2), ["이바다", "김하늘"]);
  await t.locator(D).nth(0).click(); await t.locator(D).nth(2).click(); assert.deepEqual((await nm()).slice(0, 3), ["", "김하늘", "이바다"]);
  await drag(t, S(2), { sel: "#tray" }); assert.equal((await nm())[2], ""); await t.click("#undo"); assert.equal((await nm())[2], "이바다");
  await t.locator(D).nth(1).click(); await t.click("#pin"); await t.click("#auto"); assert.equal((await nm())[1], "김하늘", "고정 유지"); assert.equal((await nm()).filter(Boolean).length, 5);
  await drag(t, S(1), S(0)); assert.equal((await nm())[1], "김하늘", "고정 자리는 못 옮김");
  await t.reload(); await t.click("[data-t=seat]"); assert.equal((await nm())[1], "김하늘", "새로고침 뒤에도 유지");
  await t.selectOption("#c", "3"); await t.waitForSelector("#floor"); assert.equal((await room(t)).length, 5, "다른 반이 책상 배치를 이어받음"); assert.ok(!(await nm()).some(Boolean)); await t.selectOption("#c", "2");
  /* 예시 학급 */
  await t.selectOption("#g", "5"); await t.click("#demo"); await shot(t, "t-result", true); await t.selectOption("#mode", "rank");
  await t.click("[data-t=seat]"); await t.click("#apply"); await t.click(D); await shot(t, "t-edit", true);
  await t.click("[data-m=seat]"); await shot(t, "t-seat-empty", true); await t.click("#auto"); await shot(t, "t-seat", true);
  assert.equal(new Set((await nm()).filter(Boolean)).size, 26);
  await t.check("#flip"); await t.uncheck("#showLv"); await shot(t, "t-flip", true); assert.equal(await t.locator(".teacher-only:visible").count(), 0);
  await t.uncheck("#flip"); await t.check("#showLv");
  await t.emulateMedia({ media: "print" }); assert.equal(await t.locator(".teacher-only:visible").count(), 0, "인쇄에 수준 없음");
  await t.setViewportSize({ width: 720, height: 1000 }); await shot(t, "t-print"); await t.setViewportSize({ width: 1280, height: 1300 }); await t.emulateMedia({ media: "screen" });
  await t.click("[data-m=edit]"); await t.selectOption("#start", "U"); await t.click("#apply"); await shot(t, "t-U", true);
  /* 태블릿 터치 */
  const tb = await ctx({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true });
  await tb.goto(base + "teacher.html"); await tb.tap("#demo"); await tb.tap("[data-t=seat]"); await tb.tap("#apply"); await tb.tap("[data-m=seat]"); await tb.tap("#tray .desk"); await tb.locator(D).nth(3).tap(); assert.equal((await room(tb))[3].name, "학생1", "터치로 앉히기");
  await t.click("[data-t=items]"); await shot(t, "t-items", true); await t.click("[data-s=student]"); await t.emulateMedia({ media: "print" });
  const paper = await t.innerText(".paper"); assert.ok(!/정답|예시 답|\[[46]영/.test(paper), "학생용에는 정답이 없음");
  if (OUT) for (const g of [3, 6]) { await t.emulateMedia({ media: "screen" }); await t.selectOption("#g", String(g)); await t.click("[data-t=items]"); await t.emulateMedia({ media: "print" }); await t.pdf({ path: path.join(OUT, `paper${g}.pdf`), format: "A4", margin: { top: "12mm", bottom: "12mm", left: "14mm", right: "14mm" } }); }
  await t.emulateMedia({ media: "screen" }); await t.selectOption("#g", "5");
  await t.setViewportSize({ width: 390, height: 800 });
  for (const x of ["result", "speak", "seat", "setup"]) { await t.click(`[data-t=${x}]`); await shot(t, "t-m-" + x); }
  await t.click("#demo"); await shot(t, "t-m-setup2", true); assert.equal(await t.inputValue("#g"), "5");
  }
  assert.deepEqual(errs, []);
  console.log("E2E 통과:", PART || "전체");
  await br.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
