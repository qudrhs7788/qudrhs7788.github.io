/* KAMIS(농산물유통정보) 일별 부류별 도·소매 가격을 받아 data/prices.json에 저장합니다.
   GitHub Actions가 매일 실행합니다. 인증 정보는 환경변수로만 받고 파일에 남기지 않습니다.
   실행 결과는 data/prices-status.json에 기록합니다(키는 기록하지 않음). */
const fs = require("fs");
const path = require("path");

const KEY = process.env.KAMIS_CERT_KEY || "";
const ID = process.env.KAMIS_CERT_ID || "";
const DATA = path.join(__dirname, "..", "data");
const CATS = { 100: "식량작물", 200: "채소류", 300: "특용작물", 400: "과일류", 500: "축산물", 600: "수산물" };
const CLS = { "02": "wholesale", "01": "retail" };
const REGIONS = { 1101: "서울", 2100: "부산", 2200: "대구", 2401: "광주", 2501: "대전" };   // 도매가격을 조사하는 지역
const status = { ranAt: new Date().toISOString(), ok: false, date: null, message: "", calls: [] };

function kstDate(daysBack) {
  const d = new Date(Date.now() + 9 * 3600 * 1000 - daysBack * 86400 * 1000);
  return d.toISOString().slice(0, 10);
}
function num(v) {
  if (typeof v === "number") return v > 0 ? v : null;
  if (typeof v !== "string") return null;
  const n = Number(v.replace(/,/g, "").trim());
  return Number.isFinite(n) && n > 0 ? n : null;
}
function text(v) { return typeof v === "string" ? v.trim() : (Array.isArray(v) || v == null ? "" : String(v)); }

async function call(cls, cat, day, region) {
  const q = new URLSearchParams({
    action: "dailyPriceByCategoryList", p_product_cls_code: cls, p_item_category_code: String(cat),
    p_regday: day, p_convert_kg_yn: "N", ...(region ? { p_country_code: String(region) } : {}), p_cert_key: KEY, p_cert_id: ID, p_returntype: "json"
  });
  const rec = { date: day, cls: CLS[cls], cat: Number(cat), region: region ? REGIONS[region] : "전국", http: null, errorCode: null, count: 0, note: "" };
  status.calls.push(rec);
  let body = null;
  for (const scheme of ["https", "http"]) {
    try {
      const res = await fetch(scheme + "://www.kamis.or.kr/service/price/xml.do?" + q, { signal: AbortSignal.timeout(30000) });
      rec.http = res.status;
      const raw = await res.text();
      try { body = JSON.parse(raw); } catch (e) { rec.note = "JSON 아님: " + raw.slice(0, 80).replace(/\s+/g, " "); }
      if (body) break;
    } catch (e) { rec.note = scheme + " 실패: " + String(e && e.message || e).slice(0, 80); }
  }
  if (!body) return [];
  const data = body.data;
  if (!data || Array.isArray(data)) { rec.errorCode = Array.isArray(data) ? String(data[0]) : "no-data"; return []; }
  rec.errorCode = text(data.error_code);
  let items = data.item || [];
  if (!Array.isArray(items)) items = [items];
  const out = items.map((it) => ({
    cat: Number(cat), item: text(it.item_name), kind: text(it.kind_name), rank: text(it.rank), unit: text(it.unit),
    today: num(it.dpr1), d1: num(it.dpr2), w1: num(it.dpr3), w2: num(it.dpr4), m1: num(it.dpr5), y1: num(it.dpr6), avg: num(it.dpr7)
  })).filter((x) => x.item);
  rec.count = out.length;
  rec.priced = out.filter((x) => x.today).length;   // 조사일 가격이 실제로 들어 있는 줄 수
  if (!region && items[0]) rec.sample = [text(items[0].day1), text(items[0].dpr1), text(items[0].day2), text(items[0].dpr2)].join(" | ").slice(0, 120);
  return out;
}

async function main() {
  fs.mkdirSync(DATA, { recursive: true });
  if (!KEY || !ID) { status.message = "KAMIS_CERT_KEY 또는 KAMIS_CERT_ID 시크릿이 없습니다."; return; }
  let day = null;
  for (let back = 0; back <= 7; back++) {   // 오늘 자료가 이미 올라와 있으면 오늘 것부터 쓴다
    const d = kstDate(back);
    const probe = await call("02", 200, d);
    if (probe.some((x) => x.today)) { day = d; break; }
  }
  if (!day) { status.message = "최근 7일 안에 가격이 있는 날을 찾지 못했습니다. calls의 http와 errorCode를 확인하세요."; return; }
  const result = { date: day, fetchedAt: status.ranAt, source: "한국농수산식품유통공사 KAMIS 농산물유통정보", categories: CATS, wholesale: [], retail: [] };
  /* 어떤 부류만 응답이 비면(KAMIS 일시 오류) 직전에 받아 둔 그 부류 자료를 그대로 둔다. 품목 페이지가 사라지지 않게 하기 위해서다 */
  let prev = null;
  try { prev = JSON.parse(fs.readFileSync(path.join(DATA, "prices.json"), "utf8")); } catch (e) { prev = null; }
  status.carried = [];
  for (const cls of Object.keys(CLS)) {
    for (const cat of Object.keys(CATS)) {
      const rows = (await call(cls, cat, day)).filter((x) => x.today);
      if (!rows.length && prev && Array.isArray(prev[CLS[cls]])) {
        const old = prev[CLS[cls]].filter((x) => String(x.cat) === String(cat));
        if (old.length) { result[CLS[cls]].push(...old.map((x) => Object.assign({}, x, { carried: x.carried || prev.date }))); status.carried.push(CLS[cls] + " " + CATS[cat]); continue; }
      }
      result[CLS[cls]].push(...rows);
    }
  }
  if (!result.wholesale.length && !result.retail.length) { status.message = "가격 항목이 비어 있습니다."; return; }
  // 지역별 도매가격 (실패해도 전국 시세는 그대로 저장)
  result.regions = {};
  for (const code of Object.keys(REGIONS)) {
    const list = [];
    for (const cat of Object.keys(CATS)) {
      try {
        const rows = await call("02", cat, day, code);
        list.push(...rows.filter((x) => x.today).map((x) => ({ item: x.item, kind: x.kind, rank: x.rank, unit: x.unit, today: x.today })));
      } catch (e) { /* 다음 부류로 */ }
    }
    if (list.length) result.regions[REGIONS[code]] = list;
  }
  fs.writeFileSync(path.join(DATA, "prices.json"), JSON.stringify(result));
  // 날짜별 가격을 쌓아 둔다 (품목|품종|등급별 최근 200일). 나중에 긴 기간 그래프에 쓴다.
  const hf = path.join(DATA, "price-history.json");
  let hist = {};
  try { hist = JSON.parse(fs.readFileSync(hf, "utf8")); } catch (e) { hist = {}; }
  for (const [tag, list] of [["W", result.wholesale], ["R", result.retail]]) {
    for (const x of list) {
      const key = [tag, x.item, x.kind, x.rank].join("|");
      const arr = hist[key] || (hist[key] = []);
      if (x.carried) continue;   // 이전 자료를 그대로 둔 줄은 기록에 다시 넣지 않는다
      const at = arr.findIndex((r) => r[0] === day);
      if (at >= 0) arr[at][1] = x.today; else { arr.push([day, x.today]); arr.sort((p, q) => (p[0] < q[0] ? -1 : 1)); }
      if (arr.length > 200) arr.splice(0, arr.length - 200);
    }
  }
  fs.writeFileSync(hf, JSON.stringify(hist));
  // 주간 브리핑: 그 주의 첫 수집 때 한 번 요약을 남긴다
  try { require("./briefing.js").saveIfNew(result); } catch (e) { status.message += " (브리핑 저장 실패)"; }
  status.ok = true; status.date = day;
  status.message = "도매 " + result.wholesale.length + "건, 소매 " + result.retail.length + "건, 지역 " + Object.keys(result.regions).length + "곳";
}

main().catch((e) => { status.message = "오류: " + String(e && e.message || e).slice(0, 200); })
  .finally(() => {
    fs.mkdirSync(DATA, { recursive: true });
    fs.writeFileSync(path.join(DATA, "prices-status.json"), JSON.stringify(status, null, 1));
    console.log(status.ok ? "OK" : "FAILED", status.date || "", status.message);
  });
