/* 주간 시세 브리핑용 요약을 만든다. 수집 스크립트가 주마다 한 번 data/briefings/에 저장한다.
   직접 실행하면 현재 data/prices.json으로 이번 주 요약을 만든다:  node scripts/briefing.js */
const fs = require("fs");
const path = require("path");
const DATA = path.join(__dirname, "..", "data");

const kindOf = (x) => { const k = String(x.kind || "").replace(/\([^)]*\)\s*$/, "").trim(); return k && k !== x.item && k !== x.unit ? k : ""; };

/* ISO 주차 키 (예: 2026-W49) */
function weekKey(dateStr) {
  const d = new Date(dateStr + "T00:00:00Z");
  const dow = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dow + 3);
  const first = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const week = 1 + Math.round(((d - first) / 86400000 - 3 + ((first.getUTCDay() + 6) % 7)) / 7);
  return d.getUTCFullYear() + "-W" + String(week).padStart(2, "0");
}

function snapshot(prices) {
  const cats = prices.categories || {};
  const seen = new Map();
  for (const x of prices.wholesale) {
    if (!x.today || !x.w1) continue;
    const cur = seen.get(x.item);
    if (!cur || (cur.rank !== "상품" && x.rank === "상품")) seen.set(x.item, x);
  }
  const rows = [...seen.values()].map((x) => ({
    item: x.item, kind: kindOf(x), unit: x.unit, rank: x.rank, cat: x.cat,
    today: x.today, w1: x.w1, y1: x.y1 || null, p: (x.today - x.w1) / x.w1 * 100
  }));
  const up = rows.filter((r) => r.p > 0.05), down = rows.filter((r) => r.p < -0.05);
  const [y, m, day] = prices.date.split("-").map(Number);
  return {
    key: weekKey(prices.date), date: prices.date, label: `${y}년 ${m}월 ${Math.ceil(day / 7)}주차`,
    total: { all: rows.length, up: up.length, down: down.length, flat: rows.length - up.length - down.length },
    ups: up.sort((a, b) => b.p - a.p).slice(0, 10),
    downs: down.sort((a, b) => a.p - b.p).slice(0, 10),
    cats: Object.keys(cats).map((c) => {
      const l = rows.filter((r) => String(r.cat) === String(c));
      return { cat: Number(c), name: cats[c], all: l.length, up: l.filter((r) => r.p > 0.05).length, down: l.filter((r) => r.p < -0.05).length };
    }).filter((c) => c.all),
    menus: require("./menus.js").movers(prices, 5)
  };
}

/* 그 주의 요약이 아직 없으면 만든다. 만들었으면 true */
function saveIfNew(prices) {
  const dir = path.join(DATA, "briefings");
  fs.mkdirSync(dir, { recursive: true });
  const snap = snapshot(prices);
  const file = path.join(dir, snap.key + ".json");
  if (fs.existsSync(file) || !snap.total.all) return false;
  fs.writeFileSync(file, JSON.stringify(snap));
  return true;
}

module.exports = { snapshot, saveIfNew, weekKey };

if (require.main === module) {
  const prices = JSON.parse(fs.readFileSync(path.join(DATA, "prices.json"), "utf8"));
  console.log(saveIfNew(prices) ? "saved" : "already exists", weekKey(prices.date));
}
