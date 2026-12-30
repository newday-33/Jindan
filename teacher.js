/* 선생님 화면: 준비 · 결과·수준 · 모둠·자리 · 문항
   학생 정보는 선생님의 구글 시트와 이 브라우저(localStorage)에만 있습니다. */
(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)], app = $("#app"), dlg = $("#dlg");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const KEY = "jindan.teacher", LV = Logic.LEVELS;
  const thisRound = () => { const d = new Date(), m = d.getMonth() + 1; return m === 12 ? `${d.getFullYear() + 1}-1학기` : `${d.getFullYear()}-${m <= 7 ? 1 : 2}학기`; /* 12월에는 새 학년 준비로 봄 */ };
  const blankT = () => ({ api: "", key: "", room: null, round: thisRound(), useName: true, voice: true, min: 20, g: 3, c: 1, rows: [], at: 0, klass: {} });
  let T = blankT();
  try { Object.assign(T, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* 처음 */ }
  let demo = null, tab = T.api ? "result" : "setup", showLv = true, flip = false, msg = "";
  const save = () => { if (demo) return; try { localStorage.setItem(KEY, JSON.stringify(T)); } catch { alert("이 브라우저에 저장할 수 없습니다. 비공개 창인지 확인해 주세요."); } };
  const blankK = () => ({ roster: [], avoid: [], speak: {}, said: {}, ai: {}, override: {}, manual: [], choose: {}, move: {},
    cfg: { mode: "cut", top: 90, hi: 75, mid: 50, pTop: 20, pHi: 30, pLo: 20 },
    opt: { sex: true }, room: null, seats: {}, lock: [] });
  const fill = k => { const b = blankK(); Object.keys(b).forEach(p => { if (k[p] === undefined) k[p] = b[p]; }); k.cfg = { ...b.cfg, ...k.cfg }; k.cfg.top = Math.max(k.cfg.top, k.cfg.hi); return k; };
  const K = () => demo ? demo.k : (T.klass[`${T.round}|${T.g}-${T.c}`] = fill(T.klass[`${T.round}|${T.g}-${T.c}`] || blankK()));
  const G = () => demo ? demo.g : T.g;
  const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];

  /* ---------- 자료 정리 ---------- */
  // 시트 내용은 학생이 보낸 값이므로 모양을 확인한 것만 씁니다.
  const clean = r => { const n = x => Number(x), a = (() => { try { const v = typeof r.ans === "string" ? JSON.parse(r.ans) : r.ans; return Array.isArray(v) ? v : []; } catch { return []; } })();
    if (!/^[01]{15}$/.test(r.m) || !TESTS[n(r.g)] || !(n(r.no) > 0) || !(n(r.c) > 0)) return null;
    return { id: String(r.id), ts: n(r.ts) || 0, round: String(r.round || ""), g: n(r.g), c: n(r.c), no: n(r.no), name: String(r.name || ""), m: r.m, ans: a,
      sv: SURVEY.map((_, i) => { const v = n(r.sv?.[i]); return v >= 0 && v <= 3 ? v : null; }), memo: String(r.memo || ""), sec: n(r.sec) || 0, src: r.src || "", voice: Array.isArray(r.voice) ? r.voice.map(Number) : [] }; };
  function students() {
    const k = K(), g = G(), by = new Map(k.roster.map(s => [s.no, { ...s, recs: [] }]));
    const recs = (demo ? demo.rows : T.rows.filter(r => r.round === T.round && r.g === T.g && r.c === T.c).concat(k.manual));
    recs.forEach(r => { const no = k.move[r.id] || r.no; if (!by.has(no)) by.set(no, { no, name: r.name, sex: "", front: false, extra: true, recs: [] }); by.get(no).recs.push(r); });
    const list = [...by.values()].sort((a, b) => a.no - b.no);
    list.forEach(s => {
      s.recs.sort((a, b) => b.ts - a.ts);
      const ch = k.choose[s.no]; s.rec = ch === "none" ? null : s.recs.find(r => r.id === ch) || s.recs[0] || null;
      // 말하기: 선생님 점수. ‘잘 모르겠어요’는 0점으로 시작
      s.speak = [0, 1, 2].map(j => k.speak[s.no]?.[j] ?? (s.rec?.ans[Logic.N_AUTO + j] === -1 ? 0 : null));
      s.score = s.rec ? Logic.scoreOf(TESTS[g].items, s.rec.m, s.speak) : null;
      s.override = k.override[s.no] || null;
      s.total = s.score ? s.score.total : null;
      s.flags = [];
      if (s.recs.length > 1) s.flags.push(`제출 ${s.recs.length}번`);
      if (s.extra && k.roster.length) s.flags.push("명단에 없음");
      if (s.rec?.name && s.name && s.rec.name !== s.name) s.flags.push(`입력 이름: ${s.rec.name}`);
      if (s.rec?.sec && s.rec.sec < 240) s.flags.push("너무 빨리 끝냄");
      const blank = s.rec?.ans.length ? s.rec.ans.slice(0, Logic.N_AUTO).filter(a => a == null || a === "").length : 0; if (blank) s.flags.push(`시간 부족 ${blank}문항`);
    });
    return Logic.assignLevels(list, k.cfg);
  }
  const label = s => `${s.no}번${s.name ? " " + s.name : ""}`;
  const lvTag = l => `<span class="lv ${l || ""}"><i></i>${l || "미정"}</span>`;

  /* ---------- 서버 ---------- */
  async function pull(quiet) {
    if (demo) return;
    if (!T.api || !T.key) { if (!quiet) { tab = "setup"; msg = "먼저 구글 시트를 연결해 주세요."; render(); } return; }
    const b = $("#refresh"); b.disabled = true; b.textContent = "받는 중…"; msg = "";
    try {
      const r = await fetch(`https://script.google.com/macros/s/${T.api}/exec`, { method: "POST", body: JSON.stringify({ action: "list", key: T.key }) });
      const j = await r.json();
      if (j.ok) { T.rows = j.rows.map(clean).filter(Boolean); T.at = Date.now(); save(); }
      else msg = j.error === "bad_key" ? "교사 비밀번호가 다릅니다. 시트의 ‘설정’ 탭 B1 칸을 확인해 주세요." : "시트에서 오류가 났습니다: " + (j.detail || j.error) + " (setup 함수를 실행했는지 확인해 주세요.)";
    } catch { msg = "시트에 연결하지 못했습니다. 인터넷 연결, 웹 앱 주소, 액세스 권한이 ‘모든 사용자’인지 확인해 주세요."; }
    b.disabled = false; b.textContent = "결과 새로 받기"; render();
  }

  /* ---------- 준비 ---------- */
  const studentURL = () => { const u = new URL("index.html", location.href); u.search = ""; u.hash = "";
    if (T.api) u.searchParams.set("s", T.api); u.searchParams.set("g", T.g); u.searchParams.set("c", T.c); u.searchParams.set("r", T.round); if (!T.useName) u.searchParams.set("n", "0"); if (T.voice && T.api) u.searchParams.set("v", "1"); if (T.min !== 20) u.searchParams.set("t", T.min); return u.href; };
  function viewSetup() {
    if (demo) { app.innerHTML = `<section class="panel"><h2>예시로 둘러보는 중</h2><p>‘결과·수준’과 ‘모둠·자리’ 탭을 눌러 보세요. 위쪽 ‘예시 끝내기’를 누르면 실제 준비 화면으로 돌아옵니다.</p></section>`; return; }
    const k = K(), url = studentURL(), qr = qrcode(0, "M"); qr.addData(url); qr.make();
    app.innerHTML = `
    <section class="panel"><h2>1. 결과를 모을 구글 시트 연결 ${T.at ? `<span class="small muted">(마지막 확인 ${new Date(T.at).toLocaleString("ko-KR")})</span>` : ""}</h2>
      <details ${T.api ? "" : "open"}><summary>처음 한 번만 하는 연결 방법 (약 5분)</summary>
      <ol class="steps"><li>새 구글 시트를 만들고 <b>확장 프로그램 → Apps Script</b>를 엽니다.</li>
        <li>기존 내용을 지우고 수집 코드를 붙여넣은 뒤 저장합니다. <button id="copyGas">수집 코드 복사</button></li>
        <li>위쪽 함수 목록에서 <b>setup</b>을 골라 <b>실행</b>하고 권한을 허용합니다(시트, 그리고 말하기 녹음을 넣을 내 드라이브). ‘확인되지 않은 앱’ 안내가 나오면 고급 → 이동을 누릅니다(내가 붙여넣은 코드라서 나오는 안내입니다).</li>
        <li><b>배포 → 새 배포 → 웹 앱</b>에서 실행 계정은 <b>나</b>, 액세스 권한은 <b>모든 사용자</b>로 배포하고 웹 앱 URL을 복사합니다.</li>
        <li>아래에 URL과, 시트 ‘설정’ 탭에 만들어진 교사 비밀번호를 넣습니다.</li></ol><p class="small muted">예전에 연결한 적이 있으면 코드를 새로 붙여넣고 setup을 다시 실행한 뒤, 배포 → 배포 관리 → 수정 → 새 버전으로 배포해 주세요. 예전 ‘응답’ 탭은 이름을 바꿔 두어야 새 형식으로 다시 만들어집니다.</p></details>
      <form class="row gap" id="conn"><label style="flex:2 1 320px">웹 앱 URL<input id="api" placeholder="https://script.google.com/macros/s/…/exec" value="${T.api ? `https://script.google.com/macros/s/${esc(T.api)}/exec` : ""}"></label>
        <label style="flex:1 1 180px">교사 비밀번호<input id="key" type="password" autocomplete="off" value="${esc(T.key)}"></label><button class="main">연결 확인</button></form>
      <p class="small muted gap">시트를 연결하지 않아도 쓸 수 있습니다. 이때는 학생 화면 끝에 나오는 10글자 결과 코드를 ‘결과·수준’ 탭에 입력합니다.</p></section>
    <section class="panel"><h2>2. ${T.g}학년 ${T.c}반 학생에게 보낼 주소</h2>
      <div class="linkbox">${qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}<div>
        <div class="row"><label>회차 이름<input id="round" maxlength="20" value="${esc(T.round)}"></label><label class="check"><input type="checkbox" id="useName" ${T.useName ? "checked" : ""}> 학생이 이름도 입력</label><label class="check"><input type="checkbox" id="voice" ${T.voice ? "checked" : ""}> 말하기를 학생 기기로 녹음</label><label>제한 시간(분)<input id="min" type="number" min="5" max="60" value="${T.min}" style="width:5rem"></label></div>
        <p class="gap"><code>${esc(url)}</code></p><p class="gap row"><button id="copyUrl" class="main">주소 복사</button><a href="${esc(url)}" target="_blank" rel="noopener">학생 화면 열어 보기</a></p>
        <p class="small muted">위쪽에서 학년·반을 바꾸면 주소와 QR도 바뀝니다. 이름을 끄면 번호만 모으고, 이름은 아래 명단에서만 보입니다(시트에 이름이 남지 않음). 녹음을 끄거나 시트가 없으면 말하기는 ‘말하기 채점’ 탭의 질문으로 직접 물어보고 점수를 넣습니다.${T.api ? "" : " <b>지금은 시트가 연결되지 않은 주소입니다.</b>"}</p></div></div></section>
    <section class="panel"><h2>3. ${T.g}학년 ${T.c}반 명단과 자리 조건</h2><div class="cols"><div>
      <label class="stack">명단 (한 줄에 한 명: 번호 이름 성별, 앞자리가 필요하면 끝에 ‘앞’)
      <textarea id="roster" rows="9" placeholder="1 김하늘 여&#10;2 이바다 남 앞&#10;3 박나무 남">${esc(k.roster.map(s => [s.no, s.name, s.sex, s.front ? "앞" : ""].filter(Boolean).join(" ")).join("\n"))}</textarea></label></div><div>
      <label class="stack">서로 떨어져 앉을 학생 (한 줄에 두 번호)<textarea id="avoid" rows="4" placeholder="3 17">${esc(k.avoid.map(p => p.join(" ")).join("\n"))}</textarea></label>
      <p class="small muted gap">엑셀이나 나이스 명단의 칸을 복사해 붙여도 됩니다. 명단이 있으면 아직 안 낸 학생이 표시되고, 성별·앞자리·분리 조건이 자리에 반영됩니다. 이 내용은 이 브라우저에만 저장됩니다.</p></div></div>
      <p class="gap row"><button class="main" id="saveRoster">명단 저장</button><span id="rmsg"></span></p></section>
    <section class="panel"><h2>4. 백업과 정리</h2><p class="muted">명단, 고친 수준, 말하기 점수, 자리는 이 브라우저에만 저장됩니다. 다른 컴퓨터에서 이어 쓰려면 백업 파일을 옮기세요. 백업 파일에는 학생 정보와 교사 비밀번호가 들어 있습니다.</p>
      <p class="row gap"><button id="backup">백업 파일 받기</button><button id="restore">백업 불러오기</button><input type="file" id="file" accept=".json" hidden><button id="wipe">이 기기의 내용 모두 지우기</button></p></section>`;
    $("#copyGas").onclick = async e => { try { const t = await (await fetch("gas/Code.gs")).text(); await copy(t, e.target); } catch { alert("코드를 불러오지 못했습니다. 깃허브 저장소의 gas/Code.gs 파일을 복사해 주세요."); } };
    $("#copyUrl").onclick = e => copy(url, e.target);
    $("#conn").onsubmit = e => { e.preventDefault(); const v = $("#api").value.trim(), m = v.match(/\/s\/([\w-]{20,200})\/exec/);
      if (v && !m) { msg = "웹 앱 URL은 https://script.google.com/macros/s/ 로 시작하고 /exec 로 끝나야 합니다."; return render(); }
      const id = m ? m[1] : ""; if (id !== T.api) { T.rows = []; T.at = 0; }
      T.api = id; T.key = $("#key").value.trim(); save(); if (id) pull(); else render(); };
    $("#round").onchange = e => { T.round = e.target.value.trim() || thisRound(); save(); render(); };
    $("#useName").onchange = e => { T.useName = e.target.checked; save(); render(); };
    $("#voice").onchange = e => { T.voice = e.target.checked; save(); render(); };
    $("#min").onchange = e => { T.min = Math.max(5, Math.min(60, Math.round(+e.target.value) || 20)); save(); render(); };
    $("#saveRoster").onclick = () => {
      const bad = [], seen = new Set(), ros = [];
      $("#roster").value.split("\n").forEach(l => { if (!l.trim()) return; const t = l.trim().split(/[\s,]+/), no = Number(t.shift());
        if (!Number.isInteger(no) || no < 1 || no > 63 || seen.has(no)) return bad.push(l.trim());
        seen.add(no); const s = { no, name: "", sex: "", front: false }, nm = [];
        t.forEach((w, i) => { if (/^(남|여)자?$/.test(w) && (i > 0 || t.length === 1)) s.sex = w[0]; else if (/^앞(자리)?$/.test(w)) s.front = true; else nm.push(w); }); s.name = nm.join(" "); ros.push(s); });
      const av = []; $("#avoid").value.split("\n").forEach(l => { if (!l.trim()) return; const n = (l.match(/\d+/g) || []).map(Number); n.length === 2 && n[0] !== n[1] ? av.push(n) : bad.push(l.trim()); });
      k.roster = ros.sort((a, b) => a.no - b.no); k.avoid = av; save();
      $("#rmsg").innerHTML = `${ros.length}명 저장했습니다.` + (bad.length ? ` <span class="err">읽지 못한 줄: ${esc(bad.join(" / "))}</span>` : "");
    };
    $("#backup").onclick = () => down(`영어진단_백업_${T.round}.json`, JSON.stringify(T), "application/json");
    $("#restore").onclick = () => $("#file").click();
    $("#file").onchange = async e => { try { const j = JSON.parse(await e.target.files[0].text()); if (!j.klass || !Array.isArray(j.rows)) throw 0; if (confirm("지금 이 기기의 내용을 백업 내용으로 바꿀까요?")) { T = Object.assign(blankT(), j); T.rows = T.rows.map(clean).filter(Boolean); save(); render(); } } catch { alert("백업 파일이 아닙니다."); } };
    $("#wipe").onclick = () => { if (confirm("이 브라우저의 명단, 자리, 연결 정보를 모두 지울까요? 구글 시트의 결과는 남아 있습니다.")) { localStorage.removeItem(KEY); T = blankT(); render(); } };
  }
  async function copy(t, b) { const o = b.textContent; try { await navigator.clipboard.writeText(t); b.textContent = "복사했어요"; } catch { prompt("아래 내용을 복사하세요.", t); } setTimeout(() => { b.textContent = o; }, 1600); }
  function down(name, text, type) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

  /* ---------- 결과·수준 ---------- */
  function viewResult() {
    const k = K(), st = students(), done = st.filter(s => s.score), items = TESTS[G()].items, cf = k.cfg;
    const avg = f => done.length ? Math.round(done.reduce((a, s) => a + f(s), 0) / done.length) : 0;
    const codeForm = demo ? "" : `<form class="row" id="codeF"><label>결과 코드 입력<input id="code" maxlength="14" placeholder="ABCDE-FGHJK" autocomplete="off" style="text-transform:uppercase;width:11rem"></label><button>추가</button><button type="button" id="paper">종이 문항지 결과 입력</button><span id="cmsg" role="status"></span></form>`;
    if (!st.length) {
      app.innerHTML = `<section class="panel"><h2>${T.g}학년 ${T.c}반 결과가 아직 없습니다</h2><p>‘준비’ 탭의 주소나 QR로 학생들이 평가를 마친 뒤 ‘결과 새로 받기’를 누르세요. (회차: ${esc(T.round)})</p><div class="gap">${codeForm}</div></section>`;
      return bindCode();
    }
    const cnt = l => st.filter(s => s.level === l).length;
    const bins = Array.from({ length: 10 }, () => []); st.filter(s => s.total != null).sort((a, b) => a.total - b.total).forEach(s => bins[Math.min(9, Math.floor(s.total / 10))].push(s));
    const got = (s, i) => i < Logic.N_AUTO ? +s.rec.m[i] : s.speak[i - Logic.N_AUTO] == null ? null : s.speak[i - Logic.N_AUTO] / 3; // 0~1, 미채점 null
    const mean = a => { const v = a.filter(x => x != null); return v.length ? Math.round(100 * v.reduce((x, y) => x + y, 0) / v.length) : null; };
    const rate = items.map((it, i) => ({ it, i, p: mean(done.map(s => got(s, i))) }));
    const stds = [...new Set(items.map(it => it.std))].map(c => { const ix = items.map((it, i) => it.std === c ? i : -1).filter(i => i >= 0); return { c, ix, p: mean(done.flatMap(s => ix.map(i => got(s, i)))) }; });
    const todo = done.filter(s => s.score.S == null).length, areaAvg = a => mean(done.map(s => s.score[a] == null ? null : s.score[a] / 100));
    const pct = p => p == null ? "-" : p + "%", bar = p => `<div class="track"><i style="width:${p || 0}%"></i></div><b>${pct(p)}</b>`;
    const weak = rate.slice().sort((a, b) => a.p - b.p).filter(r => r.p != null && r.it.lv < 3 && r.p < 60).slice(0, 4);
    const num = (id, v) => `<input type="number" id="${id}" min="0" max="100" step="5" value="${v}" style="width:5.2rem">`;
    app.innerHTML = `
    <div class="tiles"><div><b>${done.length}${k.roster.length || demo ? ` / ${st.length}` : ""}명</b><span>제출</span></div><div><b>${done.length ? avg(s => s.total) + "점" : "-"}</b><span>평균</span></div>
      ${LV.map(l => `<div><b>${cnt(l)}명</b><span>${lvTag(l)}</span></div>`).join("")}</div>
    <section class="panel"><h2>수준 나누는 기준</h2><div class="row">
      <label>방법<select id="mode"><option value="cut">점수로 나누기</option><option value="rank" ${cf.mode === "rank" ? "selected" : ""}>학급 안 비율로 나누기</option></select></label>
      ${cf.mode === "rank" ? `<label>최상 %${num("pTop", cf.pTop)}</label><label>상 %${num("pHi", cf.pHi)}</label><label>하 %${num("pLo", cf.pLo)}</label><span class="muted">중 ${100 - cf.pTop - cf.pHi - cf.pLo}% (나머지)</span>` : `<label>최상 (점 이상)${num("top", cf.top)}</label><label>상 (점 이상)${num("hi", cf.hi)}</label><label>중 (점 이상)${num("mid", cf.mid)}</label>`}
</div>
      <p class="small muted gap">점수 기준은 도달 정도를, 비율 기준은 모둠 구성을 위한 상대 위치를 봅니다. 아래 표에서 학생별로 직접 고칠 수 있습니다.</p></section>
    ${todo ? `<p class="note">말하기를 아직 채점하지 않은 학생이 ${todo}명 있습니다. 그 학생의 점수는 듣기·읽기·쓰기만으로 환산한 임시 점수입니다. <button id="goSpeak">말하기 채점하기</button></p>` : ""}
    ${done.length ? `<div class="cols"><section class="panel"><h2>점수 분포</h2><div class="legend">${LV.map(lvTag).join("")}</div>
      <div class="hist">${bins.map(b => `<div>${b.map(s => `<button class="dot ${s.level}" data-no="${s.no}" title="${esc(label(s))} · ${s.total}점 · ${s.level}" aria-label="${esc(label(s))} ${s.total}점 ${s.level}"></button>`).join("")}</div>`).join("")}</div>
      <div class="hist-x">${bins.map((_, i) => `<span>${i * 10}~</span>`).join("")}</div><p class="small muted">네모 하나가 학생 한 명입니다. 누르면 답안을 볼 수 있습니다.</p></section>
    <section class="panel"><h2>영역별 평균 (각 25점, % 로 표시)</h2>${Object.entries(AREAS).map(([a, n]) => `<div class="hbar"><span>${n}</span>${bar(areaAvg(a))}</div>`).join("")}
      <h3 class="gap">학기 초에 함께 다시 볼 내용</h3>${weak.length ? `<ul class="steps">${weak.map(r => `<li>${esc(r.it.skill)} <span class="muted">(${AREAS[r.it.area]} ${r.i + 1}번, ${r.p}%)</span></li>`).join("")}</ul>` : `<p class="muted">기초·기본 문항이 모두 60% 이상입니다.</p>`}</section></div>
    <section class="panel"><h2>성취기준별 도달 정도</h2><div class="scroll"><table><thead><tr><th>성취기준</th><th>내용</th><th>문항</th><th>학급 평균</th></tr></thead><tbody>${stds.map(x => `<tr><td>[${x.c}]</td><td class="wrap">${esc(STANDARDS[x.c])}</td><td>${x.ix.map(i => i + 1).join(", ")}번</td><td style="min-width:170px"><div class="hbar" style="grid-template-columns:1fr 3rem;margin:0">${bar(x.p)}</div></td></tr>`).join("")}</tbody></table></div></section>` : ""}
    <section class="panel"><div class="row" style="justify-content:space-between"><h2>학생별 결과</h2><button id="csv">엑셀용 파일(CSV) 받기</button></div>${codeForm}
      <div class="scroll gap"><table><thead><tr><th class="n">번호</th><th>이름</th><th class="n">점수</th>${Object.values(AREAS).map(a => `<th class="n">${a}</th>`).join("")}<th>수준</th>${SURVEY.map(s => `<th>${s.key}</th>`).join("")}<th></th><th>확인할 점</th></tr></thead><tbody>
      ${st.map(s => `<tr><td class="n">${s.no}</td><td>${esc(s.name)}</td>${s.score ? `<td class="n"><b>${s.total}</b>${s.score.S == null ? `<span class="muted">*</span>` : ""}</td><td class="n">${s.score.L}</td><td class="n">${s.score.R}</td><td class="n">${s.score.W}</td><td class="n">${s.score.S ?? "미채점"}</td>` : `<td colspan="5" class="muted">미제출</td>`}
        <td><span class="lv ${s.level || ""}"><i></i><select data-lv="${s.no}" aria-label="${s.no}번 수준"><option value="">자동${s.auto ? `(${s.auto})` : ""}</option>${LV.map(l => `<option ${s.override === l ? "selected" : ""}>${l}</option>`).join("")}</select></span></td>
        ${SURVEY.map((_, i) => `<td>${s.rec?.sv[i] != null ? SURVEY_OPTS[s.rec.sv[i]] : ""}</td>`).join("")}
        <td>${s.recs.length ? `<button data-no="${s.no}">답안</button>` : ""}</td><td>${s.flags.map(f => `<span class="flag">${esc(f)}</span>`).join(" ")}${s.rec?.memo ? ` <span class="flag" title="${esc(s.rec.memo)}">💬 하고 싶은 말</span>` : ""}</td></tr>`).join("")}</tbody></table></div></section>
    ${done.length ? `<section class="panel"><h2>문항별 정답률</h2><div class="scroll"><table><thead><tr><th class="n">번호</th><th>영역</th><th>난이도</th><th>성취기준</th><th>확인하는 것</th><th>정답률·평균</th></tr></thead><tbody>
      ${rate.map(r => `<tr><td class="n">${r.i + 1}</td><td>${AREAS[r.it.area]}</td><td>${TIERS[r.it.lv]}</td><td>[${r.it.std}]</td><td>${esc(r.it.skill)}</td><td style="min-width:200px"><div class="hbar" style="grid-template-columns:1fr 3rem;margin:0">${bar(r.p)}</div></td></tr>`).join("")}</tbody></table></div></section>` : ""}`;
    $("#mode").onchange = e => { cf.mode = e.target.value; save(); render(); };
    ["top", "hi", "mid", "pTop", "pHi", "pLo"].forEach(id => { const el = $("#" + id); if (el) el.onchange = () => { const v = Math.max(0, Math.min(100, Number(el.value) || 0)); const next = { ...cf, [id]: v };
      if (next.mid > next.hi || next.hi > next.top) { alert("최상, 상, 중 순서로 점수가 낮아져야 합니다."); return render(); } if (next.pTop + next.pHi + next.pLo > 100) { alert("최상, 상, 하의 비율을 더해 100%를 넘을 수 없습니다."); return render(); } cf[id] = v; save(); render(); }; });
    if ($("#goSpeak")) $("#goSpeak").onclick = () => { tab = "speak"; render(); };
    $$("[data-lv]").forEach(el => el.onchange = () => { if (!el.value) delete k.override[el.dataset.lv]; else k.override[el.dataset.lv] = el.value; save(); render(); });
    $$("[data-no]").forEach(el => el.onclick = () => detail(+el.dataset.no));
    $("#csv").onclick = () => { const q = v => { v = String(v ?? ""); if (/^[=+\-@\t]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
      const L = [["번호", "이름", "성별", "점수", "듣기%", "읽기%", "쓰기%", "말하기%", "수준", ...SURVEY.map(s => s.key), "하고 싶은 말", ...items.map((it, i) => `${i + 1}번[${it.std}]`)]].concat(st.map(s => [s.no, s.name, s.sex, s.total, s.score?.L, s.score?.R, s.score?.W, s.score?.S, s.level, ...SURVEY.map((_, i) => SURVEY_OPTS[s.rec?.sv[i]]), s.rec?.memo, ...items.map((_, i) => i < Logic.N_AUTO ? s.rec?.m[i] : s.speak[i - Logic.N_AUTO])]));
      down(`영어진단_${demo ? "예시" : `${T.round}_${T.g}-${T.c}`}.csv`, "\ufeff" + L.map(r => r.map(q).join(",")).join("\r\n"), "text/csv"); };
    bindCode();
  }
  function bindCode() {
    const f = $("#codeF"); if (!f) return;
    $("#paper").onclick = paperForm;
    f.onsubmit = e => { e.preventDefault(); const r = Logic.decodeCode($("#code").value), say = (t, bad) => { $("#cmsg").innerHTML = `<span class="${bad ? "err" : ""}">${esc(t)}</span>`; };
      if (!r) return say("코드가 맞지 않습니다. 글자를 다시 확인해 주세요.", true);
      const key = `${T.round}|${r.g}-${r.c}`, kk = T.klass[key] ||= blankK(), id = "code-" + Logic.encodeCode(r);
      if (kk.manual.some(m => m.id === id)) return say("이미 넣은 코드입니다.", true);
      kk.manual.push({ ...r, id, ts: Date.now(), round: T.round, name: "", ans: [], memo: "", sec: 0, src: "code", voice: [] }); save();
      const t = `${r.g}학년 ${r.c}반 ${r.no}번 결과를 추가했습니다.`; render(); say(t); $("#code")?.focus(); };
  }
  function paperForm() {
    const k = K(), items = TESTS[G()].items.slice(0, Logic.N_AUTO);
    dlg.innerHTML = `<form id="pf"><div class="row" style="justify-content:space-between"><h2>종이 문항지 결과 입력</h2><button type="button" id="x">닫기</button></div>
      <div class="row gap"><label>번호<input id="pno" type="number" min="1" max="63" required style="width:6rem"></label></div><p class="gap"><b>맞은 문항</b>을 누르세요.</p>
      ${["L", "R", "W"].map(a => `<fieldset class="ticks"><legend>${AREAS[a]}</legend>${items.map((it, i) => it.area === a ? `<label class="check"><input type="checkbox" value="${i}"> ${i + 1}번 <span class="muted en">${esc(key(it))}</span></label>` : "").join("")}</fieldset>`).join("")}
      <p class="row gap"><button class="main">저장하고 다음 학생</button><span id="pm" role="status"></span></p><p class="small muted">말하기는 ‘말하기 채점’ 탭에서 넣습니다.</p></form>`;
    $("#x").onclick = () => { dlg.close(); render(); };
    $("#pf").onsubmit = e => { e.preventDefault(); const no = +$("#pno").value, on = new Set($$("#pf [type=checkbox]:checked").map(c => +c.value));
      if (k.manual.some(m => m.no === no && m.src === "paper") && !confirm(`${no}번은 이미 입력했습니다. 새로 바꿀까요?`)) return;
      k.manual = k.manual.filter(m => !(m.no === no && m.src === "paper"));
      k.manual.push({ id: `paper-${T.round}-${T.g}-${T.c}-${no}`, ts: Date.now(), round: T.round, g: T.g, c: T.c, no, name: "", m: items.map((_, i) => on.has(i) ? "1" : "0").join(""), ans: [], sv: [null, null, null], memo: "", sec: 0, src: "paper", voice: [] }); save();
      $("#pf").reset(); $("#pm").textContent = `${no}번 저장했습니다.`; $("#pno").focus(); };
    if (!dlg.open) dlg.showModal();
  }
  function detail(no) {
    const k = K(), s = students().find(x => x.no === no), items = Logic.autoItems(TESTS[G()].items), r = s.rec;
    const shown = (it, i) => { const a = r.ans[i]; if (!r.ans.length) return "(답 기록 없음)"; if (a === -1) return "잘 모르겠어요"; if (a == null) return "(시간 부족)"; return it.type === "choice" ? it.opts[a] : a; };
    dlg.innerHTML = `<div class="row" style="justify-content:space-between"><h2>${esc(label(s))}${s.score ? ` · ${s.total}점` : ""}</h2><button id="x">닫기</button></div>
      ${s.recs.length ? `<div class="row gap"><label>사용할 제출<select id="ch">${s.recs.map(q => `<option value="${esc(q.id)}" ${q === r ? "selected" : ""}>${q.ts ? new Date(q.ts).toLocaleString("ko-KR") : "시각 없음"}${q.name ? " " + esc(q.name) : ""}${q.src === "code" ? " (코드 입력)" : q.src === "paper" ? " (종이 입력)" : ""}</option>`).join("")}<option value="none" ${r ? "" : "selected"}>사용하지 않음</option></select></label>
        ${r ? `<label>번호를 잘못 골랐다면<span class="row" style="gap:.4rem"><input id="mv" type="number" min="1" max="63" value="${no}" style="width:5rem"><button id="mvb">번호 바꾸기</button></span></label>` : ""}</div>` : ""}
      ${r?.memo ? `<p class="note gap">💬 ${esc(r.memo)}</p>` : ""}
      ${r ? `<p class="small muted gap">걸린 시간: ${r.sec ? Math.max(1, Math.round(r.sec / 60)) + "분" : "기록 없음"}</p><div class="scroll"><table><thead><tr><th class="n">번호</th><th></th><th>성취기준</th><th>확인하는 것</th><th>학생 답</th><th>정답</th></tr></thead><tbody>
        ${items.map((it, i) => `<tr><td class="n">${i + 1}</td><td>${r.m[i] === "1" ? "⭕ 맞음" : "❌ 틀림"}</td><td>[${it.std}]</td><td>${esc(it.skill)}</td><td class="en">${esc(shown(it, i))}</td><td class="en">${r.m[i] === "1" ? "" : esc(key(it))}</td></tr>`).join("")}</tbody></table></div>` : ""}`;
    $("#x").onclick = () => dlg.close();
    if ($("#ch")) $("#ch").onchange = e => { k.choose[no] = e.target.value; save(); dlg.close(); render(); };
    if ($("#mvb")) $("#mvb").onclick = () => { const v = Number($("#mv").value); if (!Number.isInteger(v) || v < 1 || v > 63) return; k.move[r.id] = v; if (k.choose[no] === r.id) delete k.choose[no]; save(); dlg.close(); render(); };
    if (!dlg.open) dlg.showModal();
  }
  /* ---------- 모둠·자리 ----------
     교실(책상 배치)은 room, 앉은 학생은 seats {책상 id: 번호}, 고정은 lock [책상 id] */
  let mode = "edit", cur = null, unit = "group", hist = [], tip = "", drag = null, shapeSel = "2x2", startSel = "2x2";
  const resetSeat = () => { cur = null; hist = []; tip = ""; drag = null; };
  const clone = x => JSON.parse(JSON.stringify(x));
  function R() { // 이 반의 교실. 없으면 마지막에 쓴 책상 배치를 이어받음
    const k = K(); if (!k.room && !demo && T.room) k.room = clone(T.room); return k.room;
  }
  const snap = () => { const k = K(); hist.push(JSON.stringify([k.room, k.seats, k.lock])); if (hist.length > 60) hist.shift(); };
  const commit = () => { const k = K(), ok = new Set((k.room?.desks || []).map(d => String(d.id)));
    Object.keys(k.seats).forEach(id => { if (!ok.has(id)) delete k.seats[id]; }); k.lock = k.lock.filter(id => k.seats[id] != null);
    if (!demo && k.room) T.room = clone(k.room); save(); render(); };
  const act = f => { snap(); if (f() === false) hist.pop(); commit(); };

  function viewSeat() {
    const k = K(), st = students(), by = new Map(st.map(s => [s.no, s])), room = R(), edit = mode === "edit";
    // 명단에서 빠진 학생은 자리에서도 뺌
    Object.entries(k.seats).forEach(([id, no]) => { if (!by.has(no)) delete k.seats[id]; });
    const n = room ? room.desks.length : 0, seated = new Set(Object.values(k.seats)), out = st.filter(s => !seated.has(s.no));
    const curDesk = cur?.d != null ? room?.desks.find(d => d.id === cur.d) : null; if (cur?.d != null && !curDesk) cur = null;
    const starts = [["empty", "빈 교실 (직접 놓기)"], ["2x2", "4명 모둠 (2×2)"], ["3x2", "6명 모둠 (가로)"], ["2x3", "6명 모둠 (세로)"], ["2x1", "두 명씩 짝 줄"], ["U", "ㄷ자"]];
    const opts = (a, v) => a.map(([x, t]) => `<option value="${x}" ${x === v ? "selected" : ""}>${t}</option>`).join("");
    const startBox = `<div class="row"><label>시작 모양<select id="start">${opts(starts, startSel)}</select></label>
      <label>책상 수<input id="count" type="number" min="1" max="60" value="${n || st.length || 24}" style="width:5.5rem"></label><button id="apply" ${room ? "" : `class="main"`}>${room ? "이 모양으로 새로 놓기" : "교실 만들기"}</button></div>`;
    if (!room) {
      app.innerHTML = `<section class="panel"><h2>교실 책상 배치 만들기</h2><p>가까운 모양에서 시작한 뒤, 책상을 끌어서 실제 교실에 맞게 바꾸세요. 책상 수와 모둠 모양은 언제든 고칠 수 있습니다.</p><div class="gap">${startBox}</div></section>`;
      return bindStart();
    }
    const gs = [...new Set(room.desks.map(d => d.g))].sort((a, b) => a - b), fl = flip && !edit;
    const desk = d => { const s = by.get(k.seats[d.id]), on = cur && (cur.d === d.id || (edit && unit === "group" && curDesk?.g === d.g));
      return `<button class="desk ${s ? "" : "vacant"} ${on ? "on" : ""}" data-d="${d.id}" style="grid-column:${(fl ? room.cols - 1 - d.x : d.x) + 1};grid-row:${(fl ? room.rows - 1 - d.y : d.y) + 1}" aria-pressed="${!!on}" aria-label="${d.g}모둠 ${s ? esc(label(s)) : "빈자리"}">
        <small class="g">${d.g}모둠${k.lock.includes(d.id) ? `<span class="teacher-only"> 📌</span>` : ""}</small><b>${s ? esc(s.name || s.no + "번") : ""}</b>${s ? `<small class="teacher-only">${s.front ? "👓" : ""}${lvTag(s.level)}</small>` : ""}</button>`; };
    const warn = Logic.checkSeating(st, room, k.seats, k.avoid);
    const curS = curDesk ? by.get(k.seats[curDesk.id]) : cur?.no != null ? by.get(cur.no) : null;
    const tools = edit ? `
      <div class="row"><label>모둠 추가<select id="shape">${opts(Object.entries(Logic.SHAPES).map(([x, s]) => [x, s.name]), shapeSel)}</select></label><button id="addG">모둠 놓기</button>
        <label>끌 때<select id="unit">${opts([["group", "모둠 전체 옮기기"], ["desk", "책상 하나만 옮기기"]], unit)}</select></label>
        <label>교실 가로 칸<input id="cols" type="number" min="4" max="20" value="${room.cols}" style="width:5rem"></label><label>세로 칸<input id="rows" type="number" min="3" max="20" value="${room.rows}" style="width:5rem"></label></div>
      <div class="row bar">${curDesk ? `<b>${curDesk.g}모둠 책상 선택</b><button id="rot">모둠 돌리기</button><button id="delD">이 책상 빼기</button><button id="delG">모둠 빼기</button>
        <label class="check">이 책상을<select id="toG">${gs.map(g => `<option value="${g}" ${g === curDesk.g ? "selected" : ""}>${g}모둠</option>`).join("")}<option value="new">새 모둠</option></select>으로</label>`
        : `<span class="muted">책상을 누르면 고칠 수 있고, 빈 바닥을 누르면 책상이 하나 놓입니다.</span>`}</div>` : `
      <div class="row"><button class="main" id="auto" ${st.length && n ? "" : "disabled"}>수준을 골고루 섞어 앉히기</button><label class="check"><input type="checkbox" id="sex" ${k.opt.sex ? "checked" : ""}> 성별도 섞기</label>
        <button id="clear">고정한 자리 빼고 모두 비우기</button></div>
      <div class="row bar">${curS ? `<b>${esc(label(curS))} 선택</b><span>옮길 자리를 누르세요.</span>${curDesk ? `<button id="pin">${k.lock.includes(curDesk.id) ? "📌 고정 풀기" : "📌 이 자리에 고정"}</button><button id="up">자리에서 빼기</button>` : ""}` : `<span class="muted">학생을 끌어다 놓거나, 학생과 자리를 차례로 누르세요. 고정한 학생은 다시 섞어도 움직이지 않습니다.</span>`}</div>`;
    const sum = gs.map(g => { const ms = room.desks.filter(d => d.g === g).map(d => by.get(k.seats[d.id])).filter(Boolean), sc = ms.filter(s => s.total != null);
      return `<tr><td>${g}모둠</td><td class="n">${ms.length}</td>${LV.map(l => `<td class="n">${ms.filter(s => s.level === l).length || "-"}</td>`).join("")}<td class="n">${sc.length ? Math.round(sc.reduce((a, s) => a + s.total, 0) / sc.length) : "-"}</td></tr>`; }).join("");
    const sx = $(".room")?.scrollLeft || 0, focus = document.activeElement?.dataset?.d;
    const board = `<div class="board">칠판</div>`;
    app.innerHTML = `<section class="panel no-print"><div class="seg" role="group" aria-label="할 일"><button data-m="edit" aria-pressed="${edit}">1. 책상 놓기</button><button data-m="seat" aria-pressed="${!edit}">2. 학생 앉히기</button></div>
      ${tools}</section>
      ${tip ? `<p class="note no-print" role="status">${esc(tip)}</p>` : ""}${n < st.length ? `<p class="note no-print">학생은 ${st.length}명인데 책상은 ${n}개입니다. 책상을 ${st.length - n}개 더 놓아 주세요.</p>` : ""}
      ${warn.length ? `<p class="note no-print">⚠️ ${warn.map(esc).join(" ")}</p>` : ""}
      <section class="panel ${showLv ? "" : "hide-lv"}"><div class="row no-print tight"><b>${gs.length}모둠 · 책상 ${n}개 · 학생 ${st.length}명</b><button id="undo" ${hist.length ? "" : "disabled"}>되돌리기</button>
        <label class="check"><input type="checkbox" id="showLv" ${showLv ? "checked" : ""}> 수준 표시</label>${edit ? `<button id="renum">모둠 번호 다시 매기기</button>` : `<label class="check"><input type="checkbox" id="flip" ${flip ? "checked" : ""}> 교탁에서 본 모습</label><button id="print">인쇄 (수준은 안 나옴)</button>`}</div>
        <div class="room"><div class="room-in" style="min-width:${room.cols * 66}px">${fl ? "" : board}<div class="floor ${edit ? "edit" : ""}" id="floor" style="--c:${room.cols};--r:${room.rows}">${room.desks.map(desk).join("")}</div>${fl ? board : ""}</div></div>
        ${edit ? "" : `<div class="tray no-print" id="tray"><b>아직 앉지 않은 학생 ${out.length}명</b><div>${out.map(s => `<button class="desk ${cur?.no === s.no ? "on" : ""}" data-no="${s.no}" aria-pressed="${cur?.no === s.no}"><b>${esc(s.name || s.no + "번")}</b><small class="teacher-only">${s.front ? "👓" : ""}${lvTag(s.level)}</small></button>`).join("") || `<span class="muted">${st.length ? "모두 앉았습니다." : "‘준비’ 탭에서 명단을 넣거나 평가 결과를 받으면 학생이 나옵니다."}</span>`}</div></div>`}</section>
      ${edit ? `<section class="panel no-print"><h2>처음부터 다시 놓기</h2>${startBox}<p class="small muted gap">놓은 배치는 다음에 고르는 반에도 이어집니다. 이미 배치가 있는 반은 그대로입니다.</p><button id="toAll" ${demo ? "disabled" : ""}>이 책상 배치를 모든 반에 쓰기</button></section>`
        : seated.size ? `<section class="panel teacher-only ${showLv ? "" : "gone"}"><h2>모둠별 수준</h2><div class="scroll"><table><thead><tr><th>모둠</th><th class="n">인원</th>${LV.map(l => `<th class="n">${lvTag(l)}</th>`).join("")}<th class="n">평균 점수</th></tr></thead><tbody>${sum}</tbody></table></div></section>` : ""}`;
    $(".room").scrollLeft = sx; if (focus) $(`#floor [data-d="${focus}"]`)?.focus({ preventScroll: true });
    bindSeat(room, st);
  }
  function bindStart() {
    $("#start").onchange = e => { startSel = e.target.value; };
    $("#apply").onclick = () => { const k = K(), c = Math.max(1, Math.min(60, Math.round(+$("#count").value) || 24));
      if (Object.keys(k.seats).length && !confirm("책상을 새로 놓으면 지금 앉은 자리가 모두 비워집니다. 계속할까요?")) return;
      const first = !k.room; cur = null; tip = ""; act(() => { k.room = Logic.preset(startSel, c); k.seats = {}; k.lock = []; }); if (first) { hist = []; render(); } };
  }
  function bindSeat(room, st) {
    const k = K(), edit = mode === "edit", on = (id, f, ev = "onclick") => { const el = $("#" + id); if (el) el[ev] = e => { tip = ""; f(e); }; };
    const d0 = () => room.desks.find(d => d.id === cur?.d), ids = d => unit === "group" ? room.desks.filter(o => o.g === d.g).map(o => o.id) : [d.id];
    $$("[data-m]").forEach(b => b.onclick = () => { mode = b.dataset.m; cur = null; tip = ""; render(); });
    on("showLv", e => { showLv = e.target.checked; render(); }, "onchange"); on("flip", e => { flip = e.target.checked; render(); }, "onchange"); on("print", () => print());
    on("undo", () => { [k.room, k.seats, k.lock] = JSON.parse(hist.pop()); cur = null; commit(); });
    if (edit) {
      bindStart();
      on("shape", e => { shapeSel = e.target.value; }, "onchange"); on("unit", e => { unit = e.target.value; render(); }, "onchange");
      on("addG", () => act(() => { const g = Logic.addShape(room, shapeSel); if (!g) { tip = "놓을 자리가 없습니다. 교실 칸을 늘리거나 책상을 옮겨 주세요."; return false; } cur = { d: room.desks.find(d => d.g === g).id }; }));
      ["cols", "rows"].forEach(p => on(p, e => { const v = Math.round(+e.target.value), min = Math.max(p === "cols" ? 4 : 3, ...room.desks.map(d => (p === "cols" ? d.x : d.y) + 1));
        if (!(v >= min && v <= Logic.MAX_SIDE)) { tip = `${min}~${Logic.MAX_SIDE}칸으로 정할 수 있습니다. 더 줄이려면 끝에 있는 책상을 먼저 옮겨 주세요.`; return render(); } act(() => { room[p] = v; }); }, "onchange"));
      on("rot", () => act(() => { if (!Logic.rotateDesks(room, room.desks.filter(d => d.g === d0().g).map(d => d.id))) { tip = "돌릴 공간이 부족합니다. 모둠을 넓은 곳으로 옮긴 뒤 돌려 주세요."; return false; } }));
      on("delD", () => act(() => { room.desks = room.desks.filter(d => d.id !== cur.d); cur = null; }));
      on("delG", () => act(() => { const g = d0().g; room.desks = room.desks.filter(d => d.g !== g); cur = null; }));
      on("toG", e => act(() => { d0().g = e.target.value === "new" ? Logic.nextGroup(room) : +e.target.value; }), "onchange");
      on("renum", () => act(() => Logic.renumber(room)));
      on("toAll", () => { if (!confirm("다른 반에 만들어 둔 책상 배치와 앉은 자리도 이 책상 배치로 바뀝니다. 계속할까요?")) return;
        Object.values(T.klass).forEach(o => { if (o !== k) { o.room = clone(room); o.seats = {}; o.lock = []; } }); T.room = clone(room); save(); tip = "모든 반에 적용했습니다."; render(); });
    } else {
      on("sex", e => { k.opt.sex = e.target.checked; save(); }, "onchange");
      on("auto", () => { cur = null; act(() => { k.seats = Logic.makeSeating(st, room, { seed: seed(), sex: k.opt.sex, avoid: k.avoid, seats: k.seats, lock: k.lock }); }); });
      on("clear", () => { cur = null; act(() => { k.seats = Object.fromEntries(Object.entries(k.seats).filter(([id]) => k.lock.includes(+id))); }); });
      on("pin", () => act(() => { const i = k.lock.indexOf(cur.d); i < 0 ? k.lock.push(cur.d) : k.lock.splice(i, 1); }));
      on("up", () => act(() => { delete k.seats[cur.d]; cur = null; }));
    }
    /* 학생 옮기기: from/to = {d} 책상 또는 {no} 대기 학생, to=null 이면 자리에서 빼기 */
    const seat = (from, to) => { cur = null; act(() => {
      const a = from.d, no = a != null ? k.seats[a] : from.no;
      if (no == null || (to && to.d === a) || (!to && a == null)) return false;
      if ([a, to?.d].some(id => id != null && k.lock.includes(id))) { tip = "📌 고정한 자리입니다. 먼저 고정을 풀어 주세요."; return false; }
      const other = to ? k.seats[to.d] : null;
      if (a != null) { if (other != null) k.seats[a] = other; else delete k.seats[a]; }
      if (to) k.seats[to.d] = no; }); };
    const tap = el => { tip = "";
      const d = el.dataset.d ? +el.dataset.d : null, no = el.dataset.no ? +el.dataset.no : null;
      if (edit) { cur = cur?.d === d ? null : { d }; return render(); }
      if (cur && d != null && cur.d !== d) return seat(cur, { d });
      if (cur && (cur.d === d && d != null || cur.no === no && no != null)) cur = null;
      else if (d == null) cur = { no }; else if (k.seats[d] != null) cur = { d };
      render(); };
    const floor = $("#floor"), cell = e => { const r = floor.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / r.width * room.cols), Math.floor((e.clientY - r.top) / r.height * room.rows)]; };
    $$("#floor .desk, #tray .desk").forEach(el => {
      el.onclick = e => { if (e.detail === 0) tap(el); }; // 키보드로 누를 때. 손가락·마우스는 아래에서 처리
      el.onpointerdown = e => { if (e.button) return; drag = { el, x: e.clientX, y: e.clientY, from: cell(e), moved: false }; el.setPointerCapture(e.pointerId); };
      el.onpointermove = e => { if (!drag || drag.el !== el) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < 8) return;
        if (!edit && el.dataset.d && k.seats[el.dataset.d] == null) return;
        if (!drag.moved) { drag.moved = true; const set = edit ? ids(room.desks.find(d => d.id === +el.dataset.d)) : null; drag.els = set ? $$("#floor .desk").filter(x => set.includes(+x.dataset.d)) : [el]; }
        drag.els.forEach(x => { x.classList.add("drag"); x.style.transform = `translate(${dx}px,${dy}px)`; }); };
      el.onpointercancel = () => { drag = null; render(); };
      el.onpointerup = e => { if (!drag || drag.el !== el) return; const g = drag; drag = null;
        if (!g.moved) return tap(el);
        tip = "";
        if (edit) { const d = room.desks.find(o => o.id === +el.dataset.d), [x, y] = cell(e), dx = x - g.from[0], dy = y - g.from[1]; cur = { d: d.id };
          if (!dx && !dy) return render();
          return act(() => { if (!Logic.moveDesks(room, ids(d), dx, dy)) { tip = "다른 책상과 겹치거나 교실 밖이라 옮기지 못했습니다."; return false; } }); }
        g.els.forEach(x => { x.style.visibility = "hidden"; });
        const under = document.elementFromPoint(e.clientX, e.clientY), to = under?.closest("#floor .desk"), from = el.dataset.d ? { d: +el.dataset.d } : { no: +el.dataset.no };
        if (to) seat(from, { d: +to.dataset.d }); else if (under?.closest("#tray")) seat(from, null); else render(); };
    });
    floor.onclick = e => { if (e.target !== floor) return; tip = "";
      if (!edit) { cur = null; return render(); }
      const [x, y] = cell(e); if (!Logic.free(room, [[x, y]])) return;
      // 선택한 모둠이 있으면 그 모둠에, 없으면 새 모둠으로
      act(() => { const id = Logic.nextId(room), g = d0()?.g || Logic.nextGroup(room); room.desks.push({ id, x, y, g }); cur = { d: id }; }); };
    floor.onkeydown = e => { const v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], b = e.target.closest(".desk"); if (!v || !b || !edit) return;
      e.preventDefault(); tip = ""; const d = room.desks.find(o => o.id === +b.dataset.d); cur = { d: d.id }; act(() => Logic.moveDesks(room, ids(d), ...v)); };
  }

  /* ---------- 말하기 채점 ---------- */
  const cache = new Map(); // 들은 녹음은 이 화면에만 잠시 보관
  function viewSpeak() {
    const k = K(), st = students(), items = Logic.speakItems(TESTS[G()].items), has = st.filter(s => s.rec?.voice.length).length, left = st.filter(s => s.speak.some(v => v == null)).length;
    app.innerHTML = `<section class="panel"><h2>${G()}학년 말하기 채점</h2><ol class="steps">${items.map((it, j) => `<li><b>말하기 ${j + 1}. ${esc(it.skill)}</b> <span class="muted">[${it.std}]</span><br>${esc(it.q)}${it.pic ? " " + it.pic : ""} ${it.text ? `<span class="en">“${esc(it.text)}”</span>` : ""}${it.say ? ` 🔊 <span class="en">${esc(it.say.join(" "))}</span>` : ""}
        <br><span class="muted">예시 답: <span class="en">${esc(it.model)}</span></span><table class="rub"><tbody>${[3, 2, 1, 0].map(v => `<tr><th>${v}점</th><td class="wrap">${esc(it.rub[3 - v])}</td></tr>`).join("")}</tbody></table></li>`).join("")}</ol>
      <p class="muted">발음이 원어민 같은지가 아니라 뜻이 전달되는지를 봅니다. 한 문항씩 세로로 채점하면 기준이 흔들리지 않습니다.</p></section>
      ${st.length ? `<section class="panel"><h2>AI 점수 제안 (선택)</h2><p>말하기 2, 3의 ‘들린 말’ 칸에 학생이 한 말을 짧게 적으면 AI가 위 기준표로 점수를 제안합니다. <b>제안은 결과에 반영되지 않으니</b> 확인하고 점수를 직접 눌러 주세요. 말하기 1은 발음과 억양을 들어야 해서 제안하지 않습니다.</p>
        <p class="gap row"><button class="main" id="aiGo" ${demo || !T.api ? "disabled" : ""}>적은 답 AI 제안 받기</button><span id="am" role="status">${demo ? "예시에서는 AI를 부르지 않습니다." : T.api ? "" : "구글 시트를 연결해야 쓸 수 있습니다."}</span></p>
        <details class="gap"><summary>처음 한 번 준비와 주의할 점</summary><ol class="steps"><li>학교의 AI 활용·개인정보 기준과 Gemini API 최신 약관을 먼저 확인합니다. 학생이 한 말도 학생 자료입니다. 무료 사용은 입력 내용이 제품 개선에 쓰일 수 있어 맞지 않습니다.</li>
          <li>Google AI Studio에서 결제가 연결된 프로젝트의 API 키를 만듭니다.</li><li>연결한 시트의 Apps Script에서 <b>프로젝트 설정 → 스크립트 속성</b>에 이름 <code>GEMINI_KEY</code>, 값에 키를 넣습니다. 키를 이 화면이나 깃허브에 적지 마세요.</li>
          <li>전에 연결한 시트라면 ‘준비’ 탭에서 수집 코드를 다시 복사해 붙여넣고, setup을 실행해 권한을 허용한 뒤 새 버전으로 배포합니다.</li></ol>
          <p class="small muted">보내는 것: 문항, 채점 기준, 적은 글. 보내지 않는 것: 녹음, 학년·반·번호. 이름은 가린 뒤 선생님이 확인하고 보냅니다.</p></details></section>` : ""}
      ${st.length ? `<section class="panel"><h2>학생별 점수 <span class="small muted">녹음 제출 ${has}명 · 채점할 학생 ${left}명</span></h2><p id="vm" role="status" class="err"></p><div class="scroll"><table class="sp"><thead><tr><th class="n">번호</th><th>이름</th>${items.map((it, j) => `<th>말하기 ${j + 1}. ${esc(it.skill)}</th>`).join("")}</tr></thead><tbody>
        ${st.map(s => `<tr><td class="n">${s.no}</td><td>${esc(s.name)}</td>${items.map((_, j) => { const a = s.rec?.ans[Logic.N_AUTO + j];
          return `<td><div class="row" style="gap:.3rem;flex-wrap:nowrap;align-items:center">${s.rec?.voice.includes(j + 1) ? `<button data-v="${esc(s.rec.id)}|${j + 1}" aria-label="${s.no}번 말하기 ${j + 1} 듣기">▶ 듣기</button>` : `<span class="small muted" style="min-width:4.6rem">${a === -1 ? "모름" : "직접 질문"}</span>`}
            <span class="pick" role="group" aria-label="${s.no}번 말하기 ${j + 1} 점수">${[3, 2, 1, 0].map(v => `<button data-p="${s.no}|${j}|${v}" aria-pressed="${s.speak[j] === v}" ${k.ai[s.no]?.[j]?.score === v ? 'class="sug"' : ""}>${v}</button>`).join("")}</span></div>
            ${j ? `<input class="said" data-w="${s.no}|${j}" maxlength="300" placeholder="들린 말" autocomplete="off" aria-label="${s.no}번 말하기 ${j + 1} 들린 말" value="${esc(k.said[s.no]?.[j] || "")}"><div class="small muted why" data-y="${s.no}|${j}">${k.ai[s.no]?.[j] ? `AI 제안 ${k.ai[s.no][j].score}점: ${esc(k.ai[s.no][j].why)}` : ""}</div>` : ""}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div></section>`
        : `<p class="note">명단이나 평가 결과가 있으면 채점표가 나옵니다.</p>`}`;
    $$("[data-p]").forEach(b => b.onclick = () => { const [no, j, v] = b.dataset.p.split("|").map(Number), a = k.speak[no] = k.speak[no] || [null, null, null]; a[j] = a[j] === v ? null : v; save();
      const now = students().find(s => s.no === no).speak[j]; $$(`[data-p^="${no}|${j}|"]`).forEach(x => x.setAttribute("aria-pressed", +x.dataset.p.split("|")[2] === now)); });
    $$("[data-w]").forEach(b => b.oninput = () => { const [no, j] = b.dataset.w.split("|").map(Number); (k.said[no] = k.said[no] || ["", "", ""])[j] = b.value;
      if (k.ai[no]?.[j]) { k.ai[no][j] = null; $(`[data-y="${no}|${j}"]`).textContent = ""; $$(`[data-p^="${no}|${j}|"]`).forEach(x => x.classList.remove("sug")); } save(); });
    if ($("#aiGo")) $("#aiGo").onclick = () => aiAsk(k, items, st);
    $$("[data-v]").forEach(b => b.onclick = async () => { const id = b.dataset.v, [rid, q] = id.split("|"); $("#vm").textContent = "";
      try { if (!cache.has(id)) { b.disabled = true; b.textContent = "받는 중"; const r = await fetch(`https://script.google.com/macros/s/${T.api}/exec`, { method: "POST", body: JSON.stringify({ action: "voice", key: T.key, id: rid, q: +q }) }), j = await r.json();
          if (!j.ok || !/^audio\//.test(j.mime)) throw 0; cache.set(id, `data:${j.mime};base64,${j.b64}`); }
        player.src = cache.get(id); await player.play();
      } catch { $("#vm").textContent = "녹음을 재생하지 못했습니다. 다시 눌러 보고, 안 되면 드라이브의 ‘영어 진단평가 말하기 녹음’ 폴더에서 들어 주세요."; }
      b.disabled = false; b.textContent = "▶ 듣기"; });
  }
  const player = new Audio();

  /* AI 점수 제안: 보낼 글을 선생님이 보고 고친 뒤에만 보냄 */
  const AI_ERR = { bad_key: "교사 비밀번호가 다릅니다.", no_ai_key: "스크립트 속성에 GEMINI_KEY가 없습니다. 아래 준비 방법을 봐 주세요.", bad_action: "연결된 시트의 코드가 예전 것입니다. 수집 코드를 새로 붙여넣고 새 버전으로 배포해 주세요.",
    ai_format: "AI 답을 읽지 못했습니다. 다시 눌러 주세요.", server: "시트 쪽에서 오류가 났습니다. Apps Script에서 setup을 다시 실행해 권한을 허용했는지 확인해 주세요." };
  const AI_HTTP = { 429: "AI 사용 한도를 넘었습니다. 잠시 뒤 다시 눌러 주세요.", 503: "AI가 붐빕니다. 잠시 뒤 다시 눌러 주세요.", 404: "AI 모델을 찾지 못했습니다. 스크립트 속성 GEMINI_MODEL에 지금 쓸 수 있는 모델 이름을 넣어 주세요." };
  function aiAsk(k, items, st) {
    const names = st.flatMap(s => [s.name, ...s.recs.map(r => r.name)]);
    const todo = st.flatMap(s => [1, 2].filter(j => k.said[s.no]?.[j]?.trim() && !k.ai[s.no]?.[j]).map(j => ({ no: s.no, j, raw: k.said[s.no][j], text: Logic.maskNames(k.said[s.no][j].trim(), names) })));
    if (!todo.length) { $("#am").textContent = "새로 제안받을 답이 없습니다. ‘들린 말’ 칸에 먼저 적어 주세요."; return; }
    dlg.innerHTML = `<h2>AI에 보낼 내용 확인</h2><p>찾은 이름은 <b>NAME</b>으로 가렸습니다. <b>남은 이름이나 개인정보가 있으면 여기서 고쳐 주세요.</b> 번호는 이 화면에만 보이고 보내지 않습니다.</p>
      <form id="aiF"><div class="scroll" style="max-height:50vh"><table><tbody>${todo.map((t, i) => `<tr><td class="n">${t.no}번</td><td>말하기 ${t.j + 1}</td><td><input data-i="${i}" maxlength="300" class="said" style="min-width:14rem" aria-label="${t.no}번 말하기 ${t.j + 1} 보낼 글" value="${esc(t.text)}"></td></tr>`).join("")}</tbody></table></div>
      <p class="gap row"><button class="main">${todo.length}개 보내기</button><button type="button" id="x">취소</button></p></form>`;
    dlg.showModal(); $("#x").onclick = () => dlg.close();
    $("#aiF").onsubmit = async e => {
      e.preventDefault(); $$("[data-i]", dlg).forEach(x => { todo[+x.dataset.i].text = x.value.trim(); }); dlg.close();
      $("#aiGo").disabled = true; $("#am").textContent = "AI가 채점하는 중입니다…"; let n = 0, err = "";
      for (const j of [1, 2]) {
        const part = todo.filter(t => t.j === j && t.text), it = items[j]; if (!part.length) continue;
        try {
          const r = await (await fetch(`https://script.google.com/macros/s/${T.api}/exec`, { method: "POST", body: JSON.stringify({ action: "grade", key: T.key, item: { q: it.q, say: it.say.join(" "), pic: it.pic || "", model: it.model, rub: it.rub }, texts: part.map(t => t.text) }) })).json();
          if (!r.ok) { err = r.error === "ai_http" ? AI_HTTP[r.code] || `AI가 요청을 거절했습니다(${Number(r.code)}). API 키를 확인해 주세요.` : AI_ERR[r.error] || "제안을 받지 못했습니다."; break; }
          part.forEach((t, i) => { const x = r.results?.[i]; if (x && [0, 1, 2, 3].includes(x.score) && k.said[t.no]?.[j] === t.raw) { (k.ai[t.no] = k.ai[t.no] || [null, null, null])[j] = { score: x.score, why: String(x.why || "").slice(0, 100) }; n++; } });
        } catch { err = "답을 받지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요."; break; }
      }
      save(); if (tab !== "speak" || demo || K() !== k) return;
      render(); $("#am").textContent = `${n}개 제안을 받았습니다.${n < todo.length && !err ? " 빠진 답은 다시 눌러 주세요." : ""} ${err}`;
    };
  }

  /* ---------- 문항지 ---------- */
  let sheet = "teacher";
  function viewItems() {
    const g = G(), t = TESTS[g], num = ["①", "②", "③", "④"];
    const top = `<section class="panel no-print"><div class="seg" role="group" aria-label="문항지 종류"><button data-s="teacher" aria-pressed="${sheet === "teacher"}">교사용 (정답·대본·성취기준)</button><button data-s="student" aria-pressed="${sheet === "student"}">학생용 문항지</button></div>
      <p>${esc(t.basis)}</p><p class="muted">20개 성취기준 가운데 문항으로 확인하기 어려운 태도·전략·매체 기준은 설문과 수업 관찰로 봅니다. 시간은 약 20분: 준비 2분 · 듣기 3분 · 읽기 4분 · 말하기 3분 · 쓰기 6분 · 설문 1분. 네 영역이 25점씩입니다.</p>
      <p class="gap row"><button class="main" id="pr">${sheet === "teacher" ? "교사용" : "학생용"} 인쇄</button></p></section>`;
    const mix = (it, i) => Logic.shuffle([0, 1, 2, 3], Logic.rngFrom(g * 1000 + i * 77));
    const groups = [["L", "듣기", "선생님이 들려주는 말을 잘 듣고 답하세요. (두 번 들려줍니다)"], ["R", "읽기", "잘 읽고 답하세요."], ["W", "쓰기", "빈칸이나 줄에 쓰세요."], ["S", "말하기", "선생님과 함께 말합니다. 답을 쓰지 않아도 됩니다."]];
    const stem = it => `${it.hint ? ` <span class="muted">(${esc(it.hint)})</span>` : ""}${it.pic ? `<div class="ppic">${it.pic}</div>` : ""}${it.text ? `<div class="stem2">${esc(it.text)}</div>` : ""}`;
    app.innerHTML = top + (sheet === "teacher" ? `<section class="panel"><h2>${g}학년 영어 진단평가 (교사용)</h2><ol class="q-list">${t.items.map((it, i) => `<li><b>${esc(it.q)}</b> <span class="muted small">${AREAS[it.area]} · ${TIERS[it.lv]} · ${esc(it.skill)}</span>
        <div class="small">[${it.std}] ${esc(STANDARDS[it.std])}</div>${it.say ? `<div>🔊 <span class="en">${esc(it.say.join("  "))}</span></div>` : ""}${stem(it)}
        <div class="en">${it.type === "speak" ? `예시 답: <b>${esc(it.model)}</b>` : `정답: <b>${it.type === "choice" ? num[mix(it, i).indexOf(0)] + " " : ""}${esc(it.type === "type" ? it.ans.join(" / ") : key(it))}</b>`}</div></li>`).join("")}</ol></section>`
      : `<section class="panel paper"><h2>${g}학년 영어 진단평가</h2><p class="who">${g}학년 (　　)반 (　　)번　이름 (　　　　　　　　)</p>
        ${groups.map(([a, n, d]) => `<h3>${n} <span class="small muted">${d}</span></h3>${t.items.map((it, i) => it.area !== a ? "" : `<div class="pq"><b>${i + 1}. ${esc(it.q.replace(/놓으세요/, "쓰세요"))}</b>${stem(it)}
          ${it.type === "choice" ? `<div class="popts en">${mix(it, i).map((x, y) => `<span>${num[y]} ${esc(it.opts[x])}</span>`).join("")}</div>` : it.type === "order" ? `<div class="en ptiles">${it.tiles.map(x => `<span>${esc(x)}</span>`).join("")}</div><div class="pline"></div>` : it.type === "type" ? `<div class="pline"></div>` : ""}</div>`).join("")}`).join("")}</section>`);
    $$("[data-s]").forEach(b => b.onclick = () => { sheet = b.dataset.s; render(); }); $("#pr").onclick = () => print();
  }
  const key = it => it.type === "choice" ? it.opts[0] : it.type === "order" ? it.ans : it.ans[0];

  /* ---------- 예시 ---------- */
  function makeDemo() {
    const rnd = Logic.rngFrom(2027), k = blankK(), items = TESTS[T.g].items, rows = [];
    for (let no = 1; no <= 26; no++) {
      const ab = rnd() * 1.05 + .1; k.roster.push({ no, name: `학생${no}`, sex: no % 2 ? "남" : "여", front: no === 7 || no === 18 });
      if (no === 23) continue;
      const ans = items.map(it => rnd() < Math.max(.08, Math.min(.98, ab + (2 - it.lv) * .3 + .1)) ? (it.type === "choice" ? 0 : it.type === "order" ? it.ans : it.type === "speak" ? "obs" : it.ans[0]) : it.type === "choice" ? Math.floor(rnd() * 4) || -1 : it.type === "speak" ? "obs" : -1);
      k.speak[no] = [0, 1, 2].map(j => Math.max(0, Math.min(3, Math.round(ab * 3 + rnd() - .3 - j * .3))));
      rows.push(clean({ id: "demo-" + no, ts: Date.now() - no * 6e4, g: T.g, c: 1, no, name: `학생${no}`, m: Logic.mark(items, ans), ans, sv: [0, 1, 2].map(() => Math.floor(rnd() * 4)), memo: no === 12 ? "발표할 때 조금 떨려요." : "", sec: 500 + Math.floor(rnd() * 500) }));
    }
    k.avoid = [[3, 11]]; return { g: T.g, k, rows };
  }

  /* ---------- 화면 전환 ---------- */
  function render() {
    $("#g").innerHTML = [3, 4, 5, 6].map(g => `<option value="${g}" ${g === T.g ? "selected" : ""}>${g}학년</option>`).join("");
    $("#c").innerHTML = Array.from({ length: 15 }, (_, i) => `<option value="${i + 1}" ${i + 1 === T.c ? "selected" : ""}>${i + 1}반</option>`).join("");
    $("#c").disabled = $("#refresh").disabled = !!demo; $("#demo").textContent = demo ? "예시 끝내기" : "예시로 둘러보기"; $("#banner").hidden = !demo;
    $$("#tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.t === tab));
    ({ setup: viewSetup, result: viewResult, speak: viewSpeak, seat: viewSeat, items: viewItems })[tab]();
    if (msg) app.insertAdjacentHTML("afterbegin", `<p class="note" role="alert">${esc(msg)}</p>`);
  }
  $("#tabs").onclick = e => { const b = e.target.closest("button"); if (b) { tab = b.dataset.t; resetSeat(); msg = ""; render(); } };
  $("#g").onchange = e => { T.g = +e.target.value; save(); if (demo) demo = makeDemo(); resetSeat(); render(); };
  $("#c").onchange = e => { T.c = +e.target.value; save(); resetSeat(); render(); };
  $("#refresh").onclick = () => pull();
  $("#demo").onclick = () => { demo = demo ? null : makeDemo(); tab = demo ? "result" : "setup"; resetSeat(); msg = ""; render(); };
  render(); pull(true);
})();
