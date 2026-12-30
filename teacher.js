/* 선생님 화면: 준비 · 결과·수준 · 모둠·자리 · 문항
   학생 정보는 선생님의 구글 시트와 이 브라우저(localStorage)에만 있습니다. */
(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)], app = $("#app"), dlg = $("#dlg");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const KEY = "jindan.teacher", LV = ["상", "중", "하"];
  const thisRound = () => { const d = new Date(), m = d.getMonth() + 1; return m === 12 ? `${d.getFullYear() + 1}-1학기` : `${d.getFullYear()}-${m <= 7 ? 1 : 2}학기`; /* 12월에는 새 학년 준비로 봄 */ };
  const blankT = () => ({ api: "", key: "", round: thisRound(), useName: true, g: 3, c: 1, rows: [], at: 0, klass: {} });
  let T = blankT();
  try { Object.assign(T, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* 처음 */ }
  let demo = null, tab = T.api ? "result" : "setup", sel = null, showLv = true, flip = false, msg = "";
  const save = () => { if (demo) return; try { localStorage.setItem(KEY, JSON.stringify(T)); } catch { alert("이 브라우저에 저장할 수 없습니다. 비공개 창인지 확인해 주세요."); } };
  const blankK = () => ({ roster: [], avoid: [], speak: {}, override: {}, manual: [], choose: {}, move: {},
    cfg: { mode: "cut", hi: 80, mid: 50, pHi: 30, pLo: 30, useSpeak: false },
    opt: { layout: "pods", size: 4, perRow: 3, pairs: 3, pair: "near", sex: true }, pods: null, rows: null });
  const K = () => demo ? demo.k : (T.klass[`${T.round}|${T.g}-${T.c}`] ||= blankK());
  const G = () => demo ? demo.g : T.g;
  const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];

  /* ---------- 자료 정리 ---------- */
  // 시트 내용은 학생이 보낸 값이므로 모양을 확인한 것만 씁니다.
  const clean = r => { const n = x => Number(x), a = (() => { try { const v = typeof r.ans === "string" ? JSON.parse(r.ans) : r.ans; return Array.isArray(v) ? v : []; } catch { return []; } })();
    if (!/^[01]{20}$/.test(r.m) || !TESTS[n(r.g)] || !(n(r.no) > 0) || !(n(r.c) > 0)) return null;
    return { id: String(r.id), ts: n(r.ts) || 0, round: String(r.round || ""), g: n(r.g), c: n(r.c), no: n(r.no), name: String(r.name || ""), m: r.m, ans: a,
      sv: SURVEY.map((_, i) => { const v = n(r.sv?.[i]); return v >= 0 && v <= 3 ? v : null; }), memo: String(r.memo || ""), sec: n(r.sec) || 0, src: r.src || "" }; };
  function students() {
    const k = K(), g = G(), by = new Map(k.roster.map(s => [s.no, { ...s, recs: [] }]));
    const recs = (demo ? demo.rows : T.rows.filter(r => r.round === T.round && r.g === T.g && r.c === T.c).concat(k.manual));
    recs.forEach(r => { const no = k.move[r.id] || r.no; if (!by.has(no)) by.set(no, { no, name: r.name, sex: "", front: false, extra: true, recs: [] }); by.get(no).recs.push(r); });
    const list = [...by.values()].sort((a, b) => a.no - b.no);
    list.forEach(s => {
      s.recs.sort((a, b) => b.ts - a.ts);
      const ch = k.choose[s.no]; s.rec = ch === "none" ? null : s.recs.find(r => r.id === ch) || s.recs[0] || null;
      s.score = s.rec ? Logic.scoreOf(TESTS[g].items, s.rec.m) : null;
      s.speak = k.speak[s.no] ?? null; s.override = k.override[s.no] || null;
      s.total = s.score ? s.score.total : null;
      if (s.score && k.cfg.useSpeak && s.speak != null) s.total = Math.round(s.score.total * .8 + s.speak / 3 * 20);
      s.flags = [];
      if (s.recs.length > 1) s.flags.push(`제출 ${s.recs.length}번`);
      if (s.extra && k.roster.length) s.flags.push("명단에 없음");
      if (s.rec?.name && s.name && s.rec.name !== s.name) s.flags.push(`입력 이름: ${s.rec.name}`);
      if (s.rec?.sec && s.rec.sec < 150) s.flags.push("너무 빨리 끝냄");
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
    if (T.api) u.searchParams.set("s", T.api); u.searchParams.set("g", T.g); u.searchParams.set("c", T.c); u.searchParams.set("r", T.round); if (!T.useName) u.searchParams.set("n", "0"); return u.href; };
  function viewSetup() {
    if (demo) { app.innerHTML = `<section class="panel"><h2>예시로 둘러보는 중</h2><p>‘결과·수준’과 ‘모둠·자리’ 탭을 눌러 보세요. 위쪽 ‘예시 끝내기’를 누르면 실제 준비 화면으로 돌아옵니다.</p></section>`; return; }
    const k = K(), url = studentURL(), qr = qrcode(0, "M"); qr.addData(url); qr.make();
    app.innerHTML = `
    <section class="panel"><h2>1. 결과를 모을 구글 시트 연결 ${T.at ? `<span class="small muted">(마지막 확인 ${new Date(T.at).toLocaleString("ko-KR")})</span>` : ""}</h2>
      <details ${T.api ? "" : "open"}><summary>처음 한 번만 하는 연결 방법 (약 5분)</summary>
      <ol class="steps"><li>새 구글 시트를 만들고 <b>확장 프로그램 → Apps Script</b>를 엽니다.</li>
        <li>기존 내용을 지우고 수집 코드를 붙여넣은 뒤 저장합니다. <button id="copyGas">수집 코드 복사</button></li>
        <li>위쪽 함수 목록에서 <b>setup</b>을 골라 <b>실행</b>하고 권한을 허용합니다. ‘확인되지 않은 앱’ 안내가 나오면 고급 → 이동을 누릅니다(내가 붙여넣은 코드라서 나오는 안내입니다).</li>
        <li><b>배포 → 새 배포 → 웹 앱</b>에서 실행 계정은 <b>나</b>, 액세스 권한은 <b>모든 사용자</b>로 배포하고 웹 앱 URL을 복사합니다.</li>
        <li>아래에 URL과, 시트 ‘설정’ 탭에 만들어진 교사 비밀번호를 넣습니다.</li></ol></details>
      <form class="row gap" id="conn"><label style="flex:2 1 320px">웹 앱 URL<input id="api" placeholder="https://script.google.com/macros/s/…/exec" value="${T.api ? `https://script.google.com/macros/s/${esc(T.api)}/exec` : ""}"></label>
        <label style="flex:1 1 180px">교사 비밀번호<input id="key" type="password" autocomplete="off" value="${esc(T.key)}"></label><button class="main">연결 확인</button></form>
      <p class="small muted gap">시트를 연결하지 않아도 쓸 수 있습니다. 이때는 학생 화면 끝에 나오는 10글자 결과 코드를 ‘결과·수준’ 탭에 입력합니다.</p></section>
    <section class="panel"><h2>2. ${T.g}학년 ${T.c}반 학생에게 보낼 주소</h2>
      <div class="linkbox">${qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}<div>
        <div class="row"><label>회차 이름<input id="round" maxlength="20" value="${esc(T.round)}"></label><label class="check"><input type="checkbox" id="useName" ${T.useName ? "checked" : ""}> 학생이 이름도 입력</label></div>
        <p class="gap"><code>${esc(url)}</code></p><p class="gap row"><button id="copyUrl" class="main">주소 복사</button><a href="${esc(url)}" target="_blank" rel="noopener">학생 화면 열어 보기</a></p>
        <p class="small muted">위쪽에서 학년·반을 바꾸면 주소와 QR도 바뀝니다. 이름을 끄면 번호만 모으고, 이름은 아래 명단에서만 보입니다(시트에 이름이 남지 않음).${T.api ? "" : " <b>지금은 시트가 연결되지 않은 주소입니다.</b>"}</p></div></div></section>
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
    const codeForm = demo ? "" : `<form class="row" id="codeF"><label>결과 코드 입력<input id="code" maxlength="14" placeholder="ABCDE-FGHJK" autocomplete="off" style="text-transform:uppercase;width:11rem"></label><button>추가</button><span id="cmsg" role="status"></span></form>`;
    if (!st.length) {
      app.innerHTML = `<section class="panel"><h2>${T.g}학년 ${T.c}반 결과가 아직 없습니다</h2><p>‘준비’ 탭의 주소나 QR로 학생들이 평가를 마친 뒤 ‘결과 새로 받기’를 누르세요. (회차: ${esc(T.round)})</p><div class="gap">${codeForm}</div></section>`;
      return bindCode();
    }
    const cnt = l => st.filter(s => s.level === l).length;
    const bins = Array.from({ length: 10 }, () => []); st.filter(s => s.total != null).sort((a, b) => a.total - b.total).forEach(s => bins[Math.min(9, Math.floor(s.total / 10))].push(s));
    const rate = items.map((it, i) => ({ it, i, p: done.length ? Math.round(100 * done.filter(s => s.rec.m[i] === "1").length / done.length) : 0 }));
    const weak = rate.slice().sort((a, b) => a.p - b.p).filter(r => r.it.lv < 3 && r.p < 60).slice(0, 4);
    const num = (id, v) => `<input type="number" id="${id}" min="0" max="100" step="5" value="${v}" style="width:5.2rem">`;
    app.innerHTML = `
    <div class="tiles"><div><b>${done.length}${k.roster.length || demo ? ` / ${st.length}` : ""}명</b><span>제출</span></div><div><b>${done.length ? avg(s => s.total) + "점" : "-"}</b><span>평균</span></div>
      ${LV.map(l => `<div><b>${cnt(l)}명</b><span>${lvTag(l)}</span></div>`).join("")}</div>
    <section class="panel"><h2>수준 나누는 기준</h2><div class="row">
      <label>방법<select id="mode"><option value="cut">점수로 나누기</option><option value="rank" ${cf.mode === "rank" ? "selected" : ""}>학급 안 비율로 나누기</option></select></label>
      ${cf.mode === "rank" ? `<label>상 (위에서 %)${num("pHi", cf.pHi)}</label><label>하 (아래에서 %)${num("pLo", cf.pLo)}</label>` : `<label>상 (점 이상)${num("hi", cf.hi)}</label><label>중 (점 이상)${num("mid", cf.mid)}</label>`}
      <label class="check"><input type="checkbox" id="useSpeak" ${cf.useSpeak ? "checked" : ""}> 말하기 관찰 20% 반영</label></div>
      <p class="small muted gap">점수 기준은 도달 정도를, 비율 기준은 모둠 구성을 위한 상대 위치를 봅니다. 아래 표에서 학생별로 직접 고칠 수 있습니다.${cf.useSpeak && done.some(s => s.speak == null) ? " <b>말하기 점수가 없는 학생은 지필 점수만으로 계산됩니다.</b>" : ""}</p></section>
    ${done.length ? `<div class="cols"><section class="panel"><h2>점수 분포</h2><div class="legend">${LV.map(lvTag).join("")}</div>
      <div class="hist">${bins.map(b => `<div>${b.map(s => `<button class="dot ${s.level}" data-no="${s.no}" title="${esc(label(s))} · ${s.total}점 · ${s.level}" aria-label="${esc(label(s))} ${s.total}점 ${s.level}"></button>`).join("")}</div>`).join("")}</div>
      <div class="hist-x">${bins.map((_, i) => `<span>${i * 10}~</span>`).join("")}</div><p class="small muted">네모 하나가 학생 한 명입니다. 누르면 답안을 볼 수 있습니다.</p></section>
    <section class="panel"><h2>영역별 평균 정답률</h2>${Object.entries(AREAS).map(([a, n]) => `<div class="hbar"><span>${n}</span><div class="track"><i style="width:${avg(s => s.score[a])}%"></i></div><b>${avg(s => s.score[a])}%</b></div>`).join("")}
      <h3 class="gap">학기 초에 함께 다시 볼 내용</h3>${weak.length ? `<ul class="steps">${weak.map(r => `<li>${esc(r.it.skill)} <span class="muted">(${AREAS[r.it.area]} ${r.i + 1}번, 정답률 ${r.p}%)</span></li>`).join("")}</ul>` : `<p class="muted">기초·기본 문항의 정답률이 모두 60% 이상입니다.</p>`}</section></div>` : ""}
    <section class="panel"><div class="row" style="justify-content:space-between"><h2>학생별 결과</h2><button id="csv">엑셀용 파일(CSV) 받기</button></div>${codeForm}
      <div class="scroll gap"><table><thead><tr><th class="n">번호</th><th>이름</th><th class="n">점수</th>${Object.values(AREAS).map(a => `<th class="n">${a}</th>`).join("")}<th>말하기 관찰</th><th>수준</th>${SURVEY.map(s => `<th>${s.key}</th>`).join("")}<th></th><th>확인할 점</th></tr></thead><tbody>
      ${st.map(s => `<tr><td class="n">${s.no}</td><td>${esc(s.name)}</td>${s.score ? `<td class="n"><b>${s.total}</b></td><td class="n">${s.score.L}</td><td class="n">${s.score.R}</td><td class="n">${s.score.W}</td>` : `<td colspan="4" class="muted">미제출</td>`}
        <td><select data-sp="${s.no}" aria-label="${s.no}번 말하기"><option value="">-</option>${[3, 2, 1, 0].map(v => `<option ${s.speak === v ? "selected" : ""}>${v}</option>`).join("")}</select></td>
        <td><span class="lv ${s.level || ""}"><i></i><select data-lv="${s.no}" aria-label="${s.no}번 수준"><option value="">자동${s.auto ? `(${s.auto})` : ""}</option>${LV.map(l => `<option ${s.override === l ? "selected" : ""}>${l}</option>`).join("")}</select></span></td>
        ${SURVEY.map((_, i) => `<td>${s.rec?.sv[i] != null ? SURVEY_OPTS[s.rec.sv[i]] : ""}</td>`).join("")}
        <td>${s.recs.length ? `<button data-no="${s.no}">답안</button>` : ""}</td><td>${s.flags.map(f => `<span class="flag">${esc(f)}</span>`).join(" ")}${s.rec?.memo ? ` <span class="flag" title="${esc(s.rec.memo)}">💬 하고 싶은 말</span>` : ""}</td></tr>`).join("")}</tbody></table></div></section>
    ${done.length ? `<section class="panel"><h2>문항별 정답률</h2><div class="scroll"><table><thead><tr><th class="n">번호</th><th>영역</th><th>난이도</th><th>확인하는 것</th><th>정답률</th></tr></thead><tbody>
      ${rate.map(r => `<tr><td class="n">${r.i + 1}</td><td>${AREAS[r.it.area]}</td><td>${TIERS[r.it.lv]}</td><td>${esc(r.it.skill)}</td><td style="min-width:200px"><div class="hbar" style="grid-template-columns:1fr 3rem;margin:0"><div class="track"><i style="width:${r.p}%"></i></div><b>${r.p}%</b></div></td></tr>`).join("")}</tbody></table></div></section>` : ""}`;
    $("#mode").onchange = e => { cf.mode = e.target.value; save(); render(); };
    ["hi", "mid", "pHi", "pLo"].forEach(id => { const el = $("#" + id); if (el) el.onchange = () => { const v = Math.max(0, Math.min(100, Number(el.value) || 0)); const next = { ...cf, [id]: v };
      if (next.mid > next.hi) { alert("‘중’ 기준은 ‘상’ 기준보다 높을 수 없습니다."); return render(); } if (next.pHi + next.pLo > 100) { alert("상과 하의 비율을 더해 100%를 넘을 수 없습니다."); return render(); } cf[id] = v; save(); render(); }; });
    $("#useSpeak").onchange = e => { cf.useSpeak = e.target.checked; save(); render(); };
    $$("[data-sp]").forEach(el => el.onchange = () => { if (el.value === "") delete k.speak[el.dataset.sp]; else k.speak[el.dataset.sp] = +el.value; save(); render(); });
    $$("[data-lv]").forEach(el => el.onchange = () => { if (!el.value) delete k.override[el.dataset.lv]; else k.override[el.dataset.lv] = el.value; save(); render(); });
    $$("[data-no]").forEach(el => el.onclick = () => detail(+el.dataset.no));
    $("#csv").onclick = () => { const q = v => { v = String(v ?? ""); if (/^[=+\-@\t]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
      const L = [["번호", "이름", "성별", "점수", "듣기", "읽기", "쓰기", "말하기(0-3)", "수준", ...SURVEY.map(s => s.key), "하고 싶은 말", ...items.map((_, i) => `${i + 1}번`)]].concat(st.map(s => [s.no, s.name, s.sex, s.total, s.score?.L, s.score?.R, s.score?.W, s.speak, s.level, ...SURVEY.map((_, i) => SURVEY_OPTS[s.rec?.sv[i]]), s.rec?.memo, ...items.map((_, i) => s.rec?.m[i])]));
      down(`영어진단_${demo ? "예시" : `${T.round}_${T.g}-${T.c}`}.csv`, "\ufeff" + L.map(r => r.map(q).join(",")).join("\r\n"), "text/csv"); };
    bindCode();
  }
  function bindCode() {
    const f = $("#codeF"); if (!f) return;
    f.onsubmit = e => { e.preventDefault(); const r = Logic.decodeCode($("#code").value), say = (t, bad) => { $("#cmsg").innerHTML = `<span class="${bad ? "err" : ""}">${esc(t)}</span>`; };
      if (!r) return say("코드가 맞지 않습니다. 글자를 다시 확인해 주세요.", true);
      const key = `${T.round}|${r.g}-${r.c}`, kk = T.klass[key] ||= blankK(), id = "code-" + Logic.encodeCode(r);
      if (kk.manual.some(m => m.id === id)) return say("이미 넣은 코드입니다.", true);
      kk.manual.push({ ...r, id, ts: Date.now(), round: T.round, name: "", ans: [], memo: "", sec: 0, src: "code" }); save();
      const t = `${r.g}학년 ${r.c}반 ${r.no}번 결과를 추가했습니다.`; render(); say(t); $("#code")?.focus(); };
  }
  function detail(no) {
    const k = K(), s = students().find(x => x.no === no), items = TESTS[G()].items, r = s.rec;
    const shown = (it, i) => { const a = r.ans[i]; if (!r.ans.length) return "(결과 코드에는 답이 없음)"; if (a === -1 || a == null) return "잘 모르겠어요"; return it.type === "choice" ? it.opts[a] : a; };
    dlg.innerHTML = `<div class="row" style="justify-content:space-between"><h2>${esc(label(s))}${s.score ? ` · ${s.total}점` : ""}</h2><button id="x">닫기</button></div>
      ${s.recs.length ? `<div class="row gap"><label>사용할 제출<select id="ch">${s.recs.map(q => `<option value="${esc(q.id)}" ${q === r ? "selected" : ""}>${q.ts ? new Date(q.ts).toLocaleString("ko-KR") : "시각 없음"}${q.name ? " " + esc(q.name) : ""}${q.src === "code" ? " (코드 입력)" : ""}</option>`).join("")}<option value="none" ${r ? "" : "selected"}>사용하지 않음</option></select></label>
        ${r ? `<label>번호를 잘못 골랐다면<span class="row" style="gap:.4rem"><input id="mv" type="number" min="1" max="63" value="${no}" style="width:5rem"><button id="mvb">번호 바꾸기</button></span></label>` : ""}</div>` : ""}
      ${r?.memo ? `<p class="note gap">💬 ${esc(r.memo)}</p>` : ""}
      ${r ? `<p class="small muted gap">걸린 시간: ${r.sec ? Math.max(1, Math.round(r.sec / 60)) + "분" : "기록 없음"}</p><div class="scroll"><table><thead><tr><th class="n">번호</th><th></th><th>확인하는 것</th><th>학생 답</th><th>정답</th></tr></thead><tbody>
        ${items.map((it, i) => `<tr><td class="n">${i + 1}</td><td>${r.m[i] === "1" ? "⭕ 맞음" : "❌ 틀림"}</td><td>${esc(it.skill)}</td><td class="en">${esc(shown(it, i))}</td><td class="en">${r.m[i] === "1" ? "" : esc(key(it))}</td></tr>`).join("")}</tbody></table></div>` : ""}`;
    $("#x").onclick = () => dlg.close();
    if ($("#ch")) $("#ch").onchange = e => { k.choose[no] = e.target.value; save(); dlg.close(); render(); };
    if ($("#mvb")) $("#mvb").onclick = () => { const v = Number($("#mv").value); if (!Number.isInteger(v) || v < 1 || v > 63) return; k.move[r.id] = v; if (k.choose[no] === r.id) delete k.choose[no]; save(); dlg.close(); render(); };
    if (!dlg.open) dlg.showModal();
  }
  const key = it => it.type === "choice" ? it.opts[0] : it.type === "order" ? it.ans : it.ans[0];

  /* ---------- 모둠·자리 ---------- */
  function generate() {
    const k = K(), o = k.opt, st = students(), base = { seed: seed(), sex: o.sex, avoid: k.avoid, pair: o.pair };
    if (o.layout === "pods") k.pods = Logic.makeGroups(st, { ...base, count: Math.max(1, Math.round(st.length / o.size)) });
    else { const p = Logic.makeRows(st, { ...base, pairs: o.pairs }), W = o.pairs * 2; while (p.length % W) p.push(null); k.rows = p; }
    sel = null; save(); render();
  }
  function viewSeat() {
    const k = K(), o = k.opt, st = students(), by = new Map(st.map(s => [s.no, s])), pods = o.layout === "pods", plan = pods ? k.pods : k.rows;
    const pick = (id, vals, v, u) => `<select id="${id}">${vals.map(x => `<option value="${x[0] ?? x}" ${String(x[0] ?? x) === String(v) ? "selected" : ""}>${x[1] ?? x + u}</option>`).join("")}</select>`;
    const flat = plan ? plan.flat().filter(x => x != null) : [], stale = plan && (flat.length !== st.length || flat.some(n => !by.has(n)));
    const seat = (no, id) => { const s = by.get(no);
      if (no == null) return `<button class="seat empty" data-s="${id}" aria-label="빈자리"><span>빈자리</span></button>`;
      return `<button class="seat" data-s="${id}" aria-pressed="${sel === id}"><b>${esc(s?.name || no + "번")}</b><small>${s?.name ? no + "번" : ""}<span class="teacher-only"> ${s?.front ? "👓 " : ""}${lvTag(s?.level)}</span></small></button>`; };
    const turn = a => flip ? a.slice().reverse() : a, chunk = (a, n) => { const r = []; for (let i = 0; i < a.length; i += n) r.push(a.slice(i, i + n)); return r; };
    const pad = (a, n) => { const r = a.slice(); while (r.length % n) r.push(undefined); return r; };
    let room = "";
    if (plan && pods) {
      const max = Math.max(...plan.map(g => g.length)), slots = max + max % 2;
      const pod = gi => { if (gi === undefined) return "<div></div>"; const g = plan[gi], cells = Array.from({ length: slots }, (_, i) => seat(g[i], `${gi}:${i}`)), ms = g.map(n => by.get(n)).filter(Boolean), sc = ms.filter(s => s.total != null);
        return `<div class="pod"><h3>${gi + 1}모둠</h3><div class="pod-seats">${turn(chunk(cells, 2)).map(r => turn(r).join("")).join("")}</div><p class="stat teacher-only">${LV.map(l => `${l} ${ms.filter(s => s.level === l).length}`).join(" · ")}${sc.length ? ` · 평균 ${Math.round(sc.reduce((a, s) => a + s.total, 0) / sc.length)}점` : ""}</p></div>`; };
      room = `<div class="pods" style="grid-template-columns:repeat(${o.perRow},1fr)">${turn(chunk(pad(plan.map((_, i) => i), o.perRow), o.perRow)).map(r => turn(r).map(pod).join("")).join("")}</div>`;
    } else if (plan) {
      const W = o.pairs, cells = plan.map((n, i) => seat(n, String(i)));
      room = `<div class="rows">${turn(chunk(cells, W * 2)).map(r => `<div class="r" style="grid-template-columns:repeat(${W},1fr)">${turn(chunk(r, 2)).map(p => `<div class="p">${turn(p).join("")}</div>`).join("")}</div>`).join("")}</div>`;
    }
    const warn = plan && !stale ? Logic.checkPlan(plan, o.layout, st, k.avoid, o.pairs) : [], board = `<div class="board">칠판</div>`;
    app.innerHTML = `<section class="panel no-print"><h2>자리 만들기</h2>${st.length ? "" : `<p class="note">명단이나 평가 결과가 있어야 자리를 만들 수 있습니다. ‘준비’ 탭에서 명단을 넣어 주세요.</p>`}<div class="row gap">
      <label>배치${pick("layout", [["pods", "모둠 책상"], ["rows", "두 명씩 짝 줄"]], o.layout)}</label>
      ${pods ? `<label>모둠 인원${pick("size", [3, 4, 5, 6], o.size, "명")}</label><label>한 줄에 모둠${pick("perRow", [2, 3, 4], o.perRow, "개")}</label>` : `<label>한 줄에 짝${pick("pairs", [2, 3, 4], o.pairs, "쌍")}</label>`}
      <label>옆자리 짝${pick("pair", [["near", "한 단계 차이 (상·중, 중·하)"], ["far", "큰 차이 (상·하)"]], o.pair)}</label>
      <label class="check"><input type="checkbox" id="sex" ${o.sex ? "checked" : ""}> 성별도 섞기</label>
      <button class="main" id="make" ${st.length ? "" : "disabled"}>${plan ? "다시 섞기" : "자리 만들기"}</button></div>
      <p class="small muted gap">${pods ? "상·중·하 인원과 평균 점수가 모둠마다 비슷해지도록 나눕니다. 평가를 안 본 학생은 ‘미정’으로 고르게 넣습니다." : "옆자리 짝의 수준이 되도록 겹치지 않게 앉힙니다. 평가를 안 본 학생은 ‘중’으로 보고 넣습니다."} 만든 뒤 두 학생을 차례로 누르면 자리가 바뀝니다.</p></section>
    ${stale ? `<p class="note no-print">자리를 만든 뒤 학생 구성이 달라졌습니다. ‘다시 섞기’를 눌러 주세요.</p>` : ""}${warn.length ? `<p class="note no-print">⚠️ ${warn.map(esc).join(" ")}</p>` : ""}
    ${plan ? `<section class="panel ${showLv ? "" : "hide-lv"}"><div class="row no-print" style="margin-bottom:1rem"><label class="check"><input type="checkbox" id="showLv" ${showLv ? "checked" : ""}> 수준 표시 (학생에게 보여 줄 때는 끄기)</label><label class="check"><input type="checkbox" id="flip" ${flip ? "checked" : ""}> 교탁에서 본 모습</label><button id="print">인쇄 (수준은 인쇄되지 않음)</button></div>
      <div class="room"><div class="room-in">${flip ? "" : board}${room}${flip ? `<div style="height:1.2rem"></div>` + board : ""}</div></div></section>` : ""}`;
    ["layout", "size", "perRow", "pairs", "pair"].forEach(id => { const el = $("#" + id); if (el) el.onchange = () => { o[id] = isNaN(el.value) ? el.value : +el.value; sel = null; if (id === "pairs") k.rows = null; save(); render(); }; });
    $("#sex").onchange = e => { o.sex = e.target.checked; save(); }; $("#make").onclick = generate;
    if (!plan) return;
    $("#showLv").onchange = e => { showLv = e.target.checked; render(); }; $("#flip").onchange = e => { flip = e.target.checked; render(); }; $("#print").onclick = () => print();
    $$(".seat").forEach(b => b.onclick = () => {
      const id = b.dataset.s, get = i => { const [a, c] = i.split(":").map(Number); return pods ? plan[a][c] : plan[a]; };
      if (sel == null) { if (get(id) == null) return; sel = id; return render(); }
      if (sel !== id) { const x = get(sel), y = get(id);
        if (!pods) { plan[+sel] = y; plan[+id] = x; }
        else { const [a, i] = sel.split(":").map(Number), [c, j] = id.split(":").map(Number);
          if (y != null) { plan[a][i] = y; plan[c][j] = x; } else if (a !== c && plan[a].length > 1) { plan[a].splice(i, 1); plan[c].push(x); } }
        save(); }
      sel = null; render(); });
  }

  /* ---------- 문항 ---------- */
  function viewItems() {
    const g = G(), t = TESTS[g], mix = [1, 2, 3].map(l => `${TIERS[l]} ${t.items.filter(i => i.lv === l).length}`).join(" · ");
    app.innerHTML = `<section class="panel"><div class="row" style="justify-content:space-between"><h2>${g}학년 문항과 듣기 대본</h2><button class="no-print" onclick="print()">인쇄</button></div>
      <p>${esc(t.basis)}</p><p class="muted">듣기 8 · 읽기 7 · 쓰기 5, 난이도 ${mix}. 정답이 함께 있으니 학생에게 보이지 않게 해 주세요. 소리가 안 나오는 기기가 있으면 대본을 두 번씩 읽어 주시면 됩니다.</p></section>
      <section class="panel"><h2>말하기 관찰 (선택, 한 명에 30초)</h2><ol class="steps">${t.speak.map(q => `<li class="en">${esc(q)}</li>`).join("")}</ol>
      <p><b>3</b> 스스로 알맞은 말로 답함 · <b>2</b> 낱말이나 도움을 받아 답함 · <b>1</b> 몸짓이나 우리말로 이해를 보임 · <b>0</b> 아직 반응이 어려움</p></section>
      <section class="panel"><ol class="q-list">${t.items.map(it => `<li><b>${esc(it.q)}</b> <span class="muted small">${AREAS[it.area]} · ${TIERS[it.lv]} · ${esc(it.skill)}</span>
        ${it.say ? `<div>🔊 <span class="en">${esc(it.say.join("  "))}</span></div>` : ""}${it.pic ? `<div>${it.pic}</div>` : ""}${it.text ? `<div class="stem2">${esc(it.text)}</div>` : ""}
        <div class="en">정답: <b>${esc(it.type === "type" ? it.ans.join(" / ") : key(it))}</b>${it.type === "choice" ? ` <span class="muted">(다른 보기: ${esc(it.opts.slice(1).join(", "))})</span>` : ""}</div></li>`).join("")}</ol></section>`;
  }

  /* ---------- 예시 ---------- */
  function makeDemo() {
    const rnd = Logic.rngFrom(2027), k = blankK(), items = TESTS[T.g].items, rows = [];
    for (let no = 1; no <= 26; no++) {
      const ab = rnd() * 1.05 + .1; k.roster.push({ no, name: `학생${no}`, sex: no % 2 ? "남" : "여", front: no === 7 || no === 18 });
      if (no === 23) continue;
      const ans = items.map(it => rnd() < Math.max(.08, Math.min(.98, ab + (2 - it.lv) * .3 + .1)) ? (it.type === "choice" ? 0 : it.type === "order" ? it.ans : it.ans[0]) : it.type === "choice" ? Math.floor(rnd() * 4) || -1 : -1);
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
    ({ setup: viewSetup, result: viewResult, seat: viewSeat, items: viewItems })[tab]();
    if (msg) app.insertAdjacentHTML("afterbegin", `<p class="note" role="alert">${esc(msg)}</p>`);
  }
  $("#tabs").onclick = e => { const b = e.target.closest("button"); if (b) { tab = b.dataset.t; sel = null; msg = ""; render(); } };
  $("#g").onchange = e => { T.g = +e.target.value; save(); if (demo) demo = makeDemo(); sel = null; render(); };
  $("#c").onchange = e => { T.c = +e.target.value; save(); sel = null; render(); };
  $("#refresh").onclick = () => pull();
  $("#demo").onclick = () => { demo = demo ? null : makeDemo(); tab = demo ? "result" : "setup"; sel = null; msg = ""; render(); };
  render(); pull(true);
})();
