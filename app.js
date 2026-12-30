/* 학생 화면: 정보 입력 → 소리 확인 → 20문항 → 마음 설문 → 제출 */
(function () {
  "use strict";
  const $ = s => document.querySelector(s), app = $("#app");
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const P = new URLSearchParams(location.search);
  const int = (v, lo, hi) => { const n = Number(v); return Number.isInteger(n) && n >= lo && n <= hi ? n : null; };
  const LINK = { g: int(P.get("g"), 3, 6), c: int(P.get("c"), 1, 31), round: (P.get("r") || "").slice(0, 20), useName: P.get("n") !== "0",
    api: /^[\w-]{20,200}$/.test(P.get("s") || "") ? P.get("s") : "" };
  const KEY = "jindan.progress";
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* 저장이 막혀도 평가는 계속 */ } };
  const wipe = () => { try { localStorage.removeItem(KEY); } catch { /* 무시 */ } };
  const newId = () => Date.now().toString(36) + "-" + Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, "0")).join("");
  let S = null; // {id,g,c,no,name,round,api,at,ans[],sv[],memo,seed,start,step}

  /* ---------- 영어 읽어 주기 ---------- */
  let voices = [], playing = 0;
  const pickVoices = () => { if (window.speechSynthesis) voices = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)); };
  if (window.speechSynthesis) { pickVoices(); speechSynthesis.addEventListener?.("voiceschanged", pickVoices); }
  function speak(lines, btn) {
    if (!window.speechSynthesis) return;
    stop(); const me = ++playing;
    const us = voices.filter(v => /en[-_]US/i.test(v.lang)), pool = us.length ? us : voices;
    const va = pool.find(v => /Google US|Samantha|Aria|Jenny|Zira/i.test(v.name)) || pool[0];
    const vb = pool.find(v => v !== va && /Male|Guy|David|Mark|Alex|Fred|Daniel/i.test(v.name) && !/Female/i.test(v.name));
    btn?.classList.add("on");
    lines.forEach((line, i) => {
      const m = line.match(/^([AB]):\s*(.*)$/), u = new SpeechSynthesisUtterance(m ? m[2] : line), b = m && m[1] === "B";
      u.lang = "en-US"; u.rate = .82; const v = b && vb ? vb : va; if (v) u.voice = v;
      u.pitch = m ? (b ? (vb ? 1 : .7) : 1.15) : 1;
      if (i === lines.length - 1) u.onend = u.onerror = () => { if (me === playing) btn?.classList.remove("on"); };
      speechSynthesis.speak(u);
    });
  }
  function stop() { playing++; if (window.speechSynthesis) speechSynthesis.cancel(); document.querySelectorAll(".listen.on").forEach(b => b.classList.remove("on")); }
  addEventListener("pagehide", stop);

  const frame = (title, count, pct) => { $("#title").textContent = title; $("#count").textContent = count; $("#bar").style.width = pct + "%"; scrollTo(0, 0); };
  const head = () => `${S.g}학년 ${S.c}반 ${S.no}번 ${S.name}`;

  /* ---------- 1. 정보 입력 ---------- */
  function start() {
    const p = load();
    if (p && TESTS[p.g] && Array.isArray(p.ans)) {
      frame("영어 진단평가", "", 0);
      S = p;
      app.innerHTML = `<h2>${esc(head())} 학생의 평가가 남아 있어요.</h2><p class="muted">내가 맞으면 이어서 하고, 아니면 처음부터 시작하세요.</p>
        <div class="s-nav"><button id="new" class="big">아니에요, 새로 시작</button><button id="go" class="main big">네, 이어서 하기</button></div>`;
      $("#go").onclick = () => S.step === "done" ? finish() : S.step === "survey" ? survey() : S.step === "sound" ? sound() : question();
      $("#new").onclick = () => { if (confirm("남아 있는 답이 지워집니다. 새로 시작할까요?")) { wipe(); S = null; form(); } };
      return;
    }
    form();
  }
  function form() {
    frame("영어 진단평가", "", 0);
    const opt = (a, b, u) => `<option value="">고르기</option>` + Array.from({ length: b - a + 1 }, (_, i) => `<option value="${a + i}">${a + i}${u}</option>`).join("");
    app.innerHTML = `<h2>${LINK.g && LINK.c ? `${LINK.g}학년 ${LINK.c}반 친구들, 반가워요!` : "안녕하세요, 반가워요!"}</h2>
      <p>내가 영어를 얼마나 아는지 알아보고, 앞으로 재미있게 배우기 위한 활동이에요. <b>성적에 들어가지 않아요.</b> 모르는 문제는 ‘잘 모르겠어요’를 눌러도 괜찮아요.</p>
      <form class="fields gap" id="f">
        ${LINK.g ? "" : `<label>학년<select id="g" required>${opt(3, 6, "학년")}</select></label>`}
        ${LINK.c ? "" : `<label>반<select id="c" required>${opt(1, 15, "반")}</select></label>`}
        <label>번호<select id="no" required>${opt(1, 40, "번")}</select></label>
        ${LINK.useName ? `<label>이름<input id="name" maxlength="20" required autocomplete="off"></label>` : ""}
        <button class="main big">다음</button>
      </form>${LINK.g ? "" : `<p class="small muted"><a href="teacher.html">선생님 화면</a></p>`}`;
    $("#f").onsubmit = e => {
      e.preventDefault();
      S = { id: newId(), g: LINK.g || +$("#g").value, c: LINK.c || +$("#c").value, no: +$("#no").value, name: LINK.useName ? $("#name").value.trim() : "",
        round: LINK.round, api: LINK.api, at: 0, ans: [], sv: [], memo: "", seed: crypto.getRandomValues(new Uint32Array(1))[0], step: "sound" };
      if (LINK.useName && !S.name) return;
      if (!confirm(`${head()}, 맞나요?`)) return;
      save(); sound();
    };
  }
  function sound() {
    frame(head(), "소리 확인", 0);
    app.innerHTML = `<h2>소리가 잘 들리는지 확인해요.</h2><button class="listen" id="p">🔊 들어 보기</button>
      <p>‘Hello! Nice to meet you.’라는 말이 들리나요?</p><p class="muted gap">안 들리면 소리 크기를 키워 보고, 그래도 안 들리면 손을 들어 선생님께 말해요. 듣기 문제는 여러 번 들어도 괜찮아요.</p>
      <div class="s-nav"><span></span><button class="main big" id="go">잘 들려요, 시작하기</button></div>`;
    $("#p").onclick = e => speak(["Hello! Nice to meet you."], e.currentTarget);
    $("#go").onclick = () => { S.start = Date.now(); S.step = "q"; save(); question(); };
  }

  /* ---------- 2. 문항 ---------- */
  function question() {
    stop();
    const items = TESTS[S.g].items, i = S.at, it = items[i];
    frame(head(), `${i + 1} / ${items.length}`, 100 * i / items.length);
    const short = it.text && it.text.length <= 12 && !it.text.includes("\n");
    app.innerHTML = `<p class="muted">${AREAS[it.area]}</p><h2>${i + 1}. ${esc(it.q)}</h2>
      ${it.say ? `<button class="listen" id="p">🔊 듣기</button>` : ""}
      ${it.hint ? `<p class="muted">${esc(it.hint)}</p>` : ""}
      ${it.pic ? `<div class="pic">${it.pic}</div>` : ""}
      ${it.text ? `<div class="stem ${short ? "short" : ""}" lang="en">${esc(it.text)}</div>` : ""}
      <div id="a"></div><button class="dunno" id="dk">🤔 잘 모르겠어요</button>
      <div class="s-nav"><button class="big" id="prev" ${i ? "" : "hidden"}>이전</button><span></span><button class="main big" id="next">다음</button></div>`;
    if (it.say) $("#p").onclick = e => speak(it.say, e.currentTarget);
    const box = $("#a"), next = $("#next"), dk = $("#dk");
    const joiner = it.ans && it.ans.includes(" ") ? " " : "";
    const ready = () => { const a = S.ans[i];
      const ok = a === -1 || (it.type === "choice" ? a != null : it.type === "order" ? (S.pick?.i === i ? S.pick.p.length === it.tiles.length : typeof a === "string") : typeof a === "string" && a.trim() !== "");
      next.disabled = !ok; dk.setAttribute("aria-pressed", a === -1); save(); };
    if (it.type === "choice") {
      const order = Logic.shuffle([0, 1, 2, 3], Logic.rngFrom(S.seed + i * 7919));
      const emoji = it.opts.every(o => !/[A-Za-z0-9가-힣]/.test(o)), letter = it.opts.every(o => o.length === 1);
      box.className = "opts";
      box.innerHTML = order.map(k => `<button class="${emoji ? "emoji" : letter ? "letter" : ""}" data-k="${k}">${esc(it.opts[k])}</button>`).join("");
      const paint = () => { box.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", S.ans[i] === +b.dataset.k)); ready(); };
      box.onclick = e => { const b = e.target.closest("button"); if (b) { S.ans[i] = +b.dataset.k; paint(); } };
      dk.onclick = () => { S.ans[i] = -1; paint(); };
      paint();
    } else if (it.type === "order") {
      if (S.pick?.i !== i) {
        const p = []; // 돌아왔을 때 이전 답을 조각으로 되살리기
        if (typeof S.ans[i] === "string") {
          let rest = S.ans[i];
          while (rest) { const k = it.tiles.findIndex((t, x) => !p.includes(x) && rest.startsWith(t)); if (k < 0) break; p.push(k); rest = rest.slice(it.tiles[k].length).trimStart(); }
        }
        S.pick = { i, p };
      }
      const paint = () => {
        const p = S.pick.p, tile = (k, a) => `<button class="tile" data-k="${k}" aria-label="${esc(it.tiles[k])} ${a}">${esc(it.tiles[k])}</button>`;
        box.innerHTML = `<div class="line" aria-label="내가 만든 답">${p.map(k => tile(k, "빼기")).join("") || `<span class="muted">아래 조각을 차례대로 누르세요.</span>`}</div>
          <div class="pool">${it.tiles.map((t, k) => p.includes(k) ? "" : tile(k, "넣기")).join("")}</div>`;
        ready();
      };
      box.onclick = e => { const b = e.target.closest(".tile"); if (!b) return; const k = +b.dataset.k, p = S.pick.p;
        p.includes(k) ? p.splice(p.indexOf(k), 1) : p.push(k);
        S.ans[i] = p.length === it.tiles.length ? p.map(x => it.tiles[x]).join(joiner) : null; paint(); };
      dk.onclick = () => { S.pick.p = []; S.ans[i] = -1; paint(); };
      paint();
    } else {
      box.innerHTML = `<input class="typed" id="t" lang="en" aria-label="영어로 쓰기" maxlength="80" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">`;
      const t = $("#t"); if (typeof S.ans[i] === "string") t.value = S.ans[i];
      t.oninput = () => { S.ans[i] = t.value; ready(); };
      dk.onclick = () => { t.value = ""; S.ans[i] = -1; ready(); };
      ready();
    }
    $("#prev").onclick = () => { S.at--; S.pick = null; save(); question(); };
    next.onclick = () => { S.pick = null; if (i + 1 < items.length) { S.at++; save(); question(); } else { S.step = "survey"; save(); survey(); } };
  }

  /* ---------- 3. 설문 ---------- */
  function survey() {
    stop(); frame(head(), "마지막", 100);
    app.innerHTML = `<h2>거의 다 했어요! 내 마음을 알려 주세요.</h2><p class="muted">맞고 틀린 답이 없어요.</p><div class="gap"></div>
      ${SURVEY.map((s, i) => `<b>${esc(s.q)}</b><div class="scale" data-i="${i}">${SURVEY_OPTS.map((o, v) => `<button data-v="${v}">${o}</button>`).join("")}</div>`).join("")}
      <label class="stack" style="font-size:1rem">선생님께 하고 싶은 말 (안 써도 돼요)<textarea id="memo" rows="3" maxlength="200" placeholder="예: 발표할 때 떨려요. 앞자리에 앉고 싶어요."></textarea></label>
      <div class="s-nav"><button class="big" id="prev">이전</button><button class="main big" id="send">제출하기</button></div>`;
    $("#memo").value = S.memo; $("#memo").oninput = e => { S.memo = e.target.value; save(); };
    const paint = () => { document.querySelectorAll(".scale").forEach(d => d.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", S.sv[+d.dataset.i] === +b.dataset.v)));
      $("#send").disabled = SURVEY.some((_, i) => S.sv[i] == null); save(); };
    document.querySelectorAll(".scale").forEach(d => d.onclick = e => { const b = e.target.closest("button"); if (b) { S.sv[+d.dataset.i] = +b.dataset.v; paint(); } });
    $("#prev").onclick = () => { S.step = "q"; question(); };
    $("#send").onclick = () => { S.sec = Math.round((Date.now() - S.start) / 1000); S.step = "done"; save(); finish(); };
    paint();
  }

  /* ---------- 4. 제출 ---------- */
  async function finish() {
    const items = TESTS[S.g].items, m = Logic.mark(items, S.ans);
    const rec = { id: S.id, g: S.g, c: S.c, no: S.no, name: S.name, round: S.round, m, ans: S.ans, sv: S.sv, memo: S.memo, sec: S.sec, score: Logic.scoreOf(items, m) };
    frame(head(), "", 100);
    const code = () => {
      app.innerHTML = `<h2>${S.api ? "인터넷으로 보내지 못했어요." : "다 했어요! 수고했어요."}</h2><p>아래 <b>결과 코드</b>를 선생님께 보여 주세요. 선생님이 적으실 때까지 이 화면을 닫지 마세요.</p>
        <div class="code">${Logic.encodeCode(rec)}</div><p id="why" class="muted"></p>
        <div class="s-nav">${S.api ? `<button class="main big" id="again">다시 보내기</button>` : "<span></span>"}<button id="clear">선생님이 적으셨어요</button></div>`;
      if (S.api) $("#again").onclick = finish;
      $("#clear").onclick = () => { if (confirm("선생님이 코드를 적으셨나요? 이 기기에서 답이 지워집니다.")) { wipe(); bye(); } };
    };
    if (!S.api) return code();
    app.innerHTML = `<h2>보내는 중이에요…</h2><p>화면을 닫지 말고 잠깐 기다려 주세요.</p>`;
    let why = "";
    for (let t = 0; t < 3; t++) {
      if (t) await new Promise(r => setTimeout(r, 1500 * t + Math.random() * 2000));
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 35000);
      try {
        const r = await fetch(`https://script.google.com/macros/s/${S.api}/exec`, { method: "POST", body: JSON.stringify({ action: "submit", rec }), signal: ctl.signal });
        const j = await r.json();
        if (j.ok) { wipe(); return bye(); }
        why = j.error === "closed" ? "지금은 선생님이 제출을 닫아 두셨어요." : "선생님께: 시트 연결을 확인해 주세요. (" + j.error + ")";
        if (j.error !== "server") break;
      } catch { why = "인터넷 연결을 확인하고 다시 보내 보세요."; }
      finally { clearTimeout(timer); }
    }
    code(); $("#why").textContent = why;
  }
  function bye() {
    app.innerHTML = `<h2>제출했어요. 끝까지 해내서 멋져요! 👏</h2><p>선생님이 결과를 보고 우리 반에 맞는 영어 수업을 준비하실 거예요. 조용히 기다려 주세요.</p>
      <p class="gap"><button id="n">다음 친구가 이 기기로 하기</button></p>`;
    $("#title").textContent = "영어 진단평가"; S = null; $("#n").onclick = form;
  }
  start();
})();
