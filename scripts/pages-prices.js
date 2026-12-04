/* 식자재 시세 페이지. data/prices.json이 있을 때만 만들어진다(없으면 빈 배열). */
const fs = require("fs");
const path = require("path");

module.exports = function (h) {
  const { won } = h;
  const file = path.join(__dirname, "..", "data", "prices.json");
  if (!fs.existsSync(file)) return [];
  let d;
  try { d = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { return []; }
  if (!d || !Array.isArray(d.wholesale) || !Array.isArray(d.retail) || !(d.wholesale.length + d.retail.length)) return [];

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const [y, m, day] = String(d.date).split("-").map(Number);
  const dateK = `${y}년 ${m}월 ${day}일`;
  const pct = (a, b) => (a && b ? (a - b) / b * 100 : null);
  const chg = (p) => p == null ? '<td class="mut">-</td>' :
    `<td class="${p > 0.05 ? "up" : p < -0.05 ? "down" : "mut"}">${p > 0 ? "+" : ""}${p.toFixed(1)}%</td>`;
  // 품종 표기에서 "(4kg)" 같은 단위 꼬리를 떼고, 품목명이나 단위와 같으면 생략
  const kindOf = (x) => { const k = String(x.kind || "").replace(/\([^)]*\)\s*$/, "").trim(); return k && k !== x.item && k !== x.unit ? k : ""; };
  const name = (x) => esc(x.item) + (kindOf(x) ? ` <small>${esc(kindOf(x))}</small>` : "");
  const cats = d.categories || {};

  const table = (rows) => `<div class="tablewrap"><table>
      <thead><tr><th>품목</th><th>가격</th><th>1주 전</th><th>1년 전</th><th>평년</th></tr></thead>
      <tbody>${rows.map((x) => `
        <tr><td class="pn">${name(x)}<span>${esc(x.unit)} · ${esc(x.rank)}</span></td><td class="em">${won(x.today)}</td>${chg(pct(x.today, x.w1))}${chg(pct(x.today, x.y1))}${chg(pct(x.today, x.avg))}</tr>`).join("")}
      </tbody>
    </table></div>`;
  const byCat = (list) => Object.keys(cats).map((c) => [c, list.filter((x) => String(x.cat) === String(c))]).filter((p) => p[1].length);

  // 도매 기준 1주 전 대비 등락 (등급 '상품' 우선, 품목·품종별 한 줄)
  const seen = new Set();
  const movers = d.wholesale.filter((x) => x.w1).filter((x) => {
    const k = x.item + "|" + x.kind; if (seen.has(k)) return false; seen.add(k); return true;
  }).map((x) => ({ x, p: pct(x.today, x.w1) }));
  const ups = movers.filter((v) => v.p > 0.05).sort((a, b) => b.p - a.p).slice(0, 5);
  const downs = movers.filter((v) => v.p < -0.05).sort((a, b) => a.p - b.p).slice(0, 5);
  const moverList = (arr, cls) => arr.length ? `<ul class="rows">${arr.map((v) => `
      <li><span class="k">${name(v.x)} <small>${esc(v.x.unit)} · ${esc(v.x.rank)}</small></span><span class="v ${cls}">${v.p > 0 ? "+" : ""}${v.p.toFixed(1)}% <small>${won(v.x.today)}원</small></span></li>`).join("")}
    </ul>` : `<p class="hint">해당 품목이 없습니다.</p>`;

  return [{
    slug: "prices", kind: "info", short: "오늘의 식자재 시세",
    title: `식자재 도매 시세 (${m}월 ${day}일 조사)`,
    tile: `${m}월 ${day}일 조사 기준 농수축산물 도매·소매 가격과 1주 전, 1년 전 대비 등락을 정리했습니다.`,
    desc: `${dateK} 조사 기준 채소, 과일, 축산물, 수산물 도매가격과 소매가격. 1주 전, 1년 전, 평년 대비 등락률을 함께 봅니다.`,
    foot: `자료: ${esc(d.source || "한국농수산식품유통공사 KAMIS 농산물유통정보")}. 전국 평균 조사가격이며 실제 구매 가격은 지역, 거래처, 물량에 따라 다릅니다. 매일 아침 자동으로 갱신합니다.`,
    body: () => `<section class="hero">
    <span class="eyebrow">${dateK} 조사</span>
    <h1>오늘의 식자재 시세</h1>
    <p class="lede">전국 도매시장과 소매점 조사가격입니다. 지난주, 작년과 비교해 지금 비싼지 싼지 확인하세요.</p>
  </section>
  ${movers.length ? `<section class="card">
    <h2>1주 전보다 많이 오른 품목 <small class="mut">도매</small></h2>
    ${moverList(ups, "up")}
  </section>
  <section class="card">
    <h2>1주 전보다 많이 내린 품목 <small class="mut">도매</small></h2>
    ${moverList(downs, "down")}
  </section>` : ""}
${byCat(d.wholesale).map(([c, rows]) => `  <section class="card" id="w${c}">
    <h2>${esc(cats[c])} 도매가격</h2>
    ${table(rows)}
  </section>`).join("\n")}
  ${d.retail.length ? `<section class="card">
    <h2>소매가격</h2>
    <p class="hint">마트와 전통시장에서 조사한 소비자 가격입니다. 부류를 눌러 펼쳐 보세요.</p>
    ${byCat(d.retail).map(([c, rows]) => `<details class="more"><summary>${esc(cats[c])} 소매가격 (${rows.length}개)</summary><div class="inner">${table(rows)}</div></details>`).join("\n    ")}
  </section>` : ""}
  <section class="card prose">
    <h2>표 읽는 법</h2>
    <ul>
      <li>가격 단위는 원이며, 품목마다 조사 단위(20kg, 10kg, 1포기 등)가 다릅니다. 1주 전, 1년 전, 평년 칸은 그때 가격과 비교한 등락률입니다.</li>
      <li>평년은 최근 5년 가운데 가장 높은 해와 낮은 해를 뺀 3년 평균입니다.</li>
      <li>붉은색은 비교 시점보다 오른 것, 푸른색은 내린 것입니다.</li>
    </ul>
    <p>시세가 오른 재료가 메뉴 원가에 얼마나 영향을 주는지는 <a href="../menu-cost/">메뉴 원가·마진 계산기</a>에서 확인해 보세요.</p>
  </section>`
  }];
};
