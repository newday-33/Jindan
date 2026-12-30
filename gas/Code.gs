/**
 * 영어 진단평가 결과 수집기 (구글 시트에 붙여 쓰는 Apps Script)
 *
 * 1. 새 구글 시트 → 확장 프로그램 → Apps Script → 이 코드를 전부 붙여넣고 저장
 * 2. 위쪽 함수 목록에서 setup 을 골라 실행 → 권한 허용 (시트에 '설정', '응답' 탭이 생깁니다)
 * 3. 배포 → 새 배포 → 유형: 웹 앱 → 실행 계정: 나 / 액세스 권한: 모든 사용자 → 배포
 * 4. 웹 앱 URL 과, '설정' 탭의 교사 비밀번호를 선생님 화면에 입력
 */
var RESP = '응답', CONF = '설정';
var HEAD = ['제출시각', '제출ID', '회차', '학년', '반', '번호', '이름', '총점', '듣기', '읽기', '쓰기',
  '설문(흥미/자신감/협력 0~3)', '하고 싶은 말', '걸린 시간(초)', '문항별 정오(M+20칸)', '답안'];

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var r = ss.getSheetByName(RESP) || ss.insertSheet(RESP);
  if (r.getLastRow() === 0) { r.appendRow(HEAD); r.setFrozenRows(1); }
  var c = ss.getSheetByName(CONF) || ss.insertSheet(CONF);
  if (!c.getRange('B1').getValue()) {
    c.getRange('A1:B1').setValues([['교사 비밀번호', 'en-' + Utilities.getUuid().replace(/-/g, '').slice(0, 12)]]);
  }
  if (!c.getRange('B2').getValue()) c.getRange('A2:B2').setValues([['제출 받기 (예/아니오)', '예']]);
  c.autoResizeColumns(1, 2);
}

function doGet() { return out_({ ok: true, app: 'jindan' }); }

function doPost(e) {
  try {
    var q = JSON.parse(e.postData.contents);
    if (q.action === 'submit') return out_(submit_(q.rec || {}));
    if (q.action === 'list') return out_(list_(q));
    return out_({ ok: false, error: 'bad_action' });
  } catch (err) {
    return out_({ ok: false, error: 'server', detail: String(err && err.message || err) });
  }
}

function submit_(r) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (String(ss.getSheetByName(CONF).getRange('B2').getValue()).trim() !== '예') return { ok: false, error: 'closed' };
  var g = int_(r.g, 3, 6), c = int_(r.c, 1, 31), no = int_(r.no, 1, 63);
  if (!g || !c || !no || !/^[01]{20}$/.test(r.m) || !/^[\w-]{8,40}$/.test(r.id)) return { ok: false, error: 'bad_record' };
  var s = r.score || {}, sv = (r.sv || []).slice(0, 3).map(function (v) { return int_(v, 0, 3) || 0; });
  var row = [new Date(), r.id, text_(r.round, 20), g, c, no, text_(r.name, 20),
    int_(s.total, 0, 100), int_(s.L, 0, 100), int_(s.R, 0, 100), int_(s.W, 0, 100),
    'S' + sv.join('/'), text_(r.memo, 200), int_(r.sec, 0, 99999), 'M' + r.m, text_(JSON.stringify(r.ans || []), 3000)];
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var sh = ss.getSheetByName(RESP), last = sh.getLastRow();
    // 같은 제출이 다시 오면(재시도) 한 번만 기록
    if (last > 1 && sh.getRange(2, 2, last - 1, 1).createTextFinder(r.id).matchEntireCell(true).findNext()) return { ok: true, dup: true };
    sh.getRange(last + 1, 1, 1, row.length).setValues([row]);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return { ok: true };
}

function list_(q) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var key = String(ss.getSheetByName(CONF).getRange('B1').getValue()).trim();
  if (!key || String(q.key || '') !== key) { Utilities.sleep(700); return { ok: false, error: 'bad_key' }; }
  var sh = ss.getSheetByName(RESP), last = sh.getLastRow();
  if (last < 2) return { ok: true, rows: [] };
  var rows = sh.getRange(2, 1, last - 1, HEAD.length).getValues().map(function (v) {
    return { ts: v[0] instanceof Date ? v[0].getTime() : 0, id: String(v[1]), round: String(v[2]), g: v[3], c: v[4], no: v[5], name: String(v[6]),
      sv: String(v[11]).replace('S', '').split('/').map(Number), memo: String(v[12]), sec: Number(v[13]) || 0,
      m: String(v[14]).replace('M', ''), ans: String(v[15]) };
  });
  return { ok: true, rows: rows };
}

function int_(v, lo, hi) { var n = Math.round(Number(v)); return isFinite(n) && n >= lo && n <= hi ? n : ''; }
/* 글자는 수식으로 실행되지 않게 앞에 ' 를 붙여 저장 */
function text_(v, max) { v = String(v == null ? '' : v).slice(0, max); return v ? "'" + v : ''; }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
