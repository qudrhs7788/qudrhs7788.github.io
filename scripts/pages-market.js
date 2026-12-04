/* 식자재 시세 페이지: 전체 시세(prices/)와 품목별 페이지(prices/품목/).
   data/prices.json이 있을 때만 만들어진다(없으면 빈 배열). */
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
  const cats = d.categories || {};
  const source = esc(d.source || "한국농수산식품유통공사 KAMIS 농산물유통정보");
  const pct = (a, b) => (a && b ? (a - b) / b * 100 : null);
  const sign = (p) => (p > 0 ? "+" : "") + p.toFixed(1) + "%";
  const cls = (p) => (p > 0.05 ? "up" : p < -0.05 ? "down" : "mut");
  const chg = (p) => p == null ? '<td class="mut">-</td>' : `<td class="${cls(p)}">${sign(p)}</td>`;
  // 품종 표기에서 "(4kg)" 같은 단위 꼬리를 떼고, 품목명이나 단위와 같으면 생략
  const kindOf = (x) => { const k = String(x.kind || "").replace(/\([^)]*\)\s*$/, "").trim(); return k && k !== x.item && k !== x.unit ? k : ""; };
  const tail = (x) => esc(x.unit) + (x.rank && x.rank !== kindOf(x) ? " · " + esc(x.rank) : "");
  const dir = (item) => String(item).trim().replace(/[\s/\\?#%&]+/g, "-");
  const enc = (item) => encodeURIComponent(dir(item));

  /* 품목 묶기 */
  const items = new Map();
  const add = (list, key) => list.forEach((x) => {
    if (!items.has(x.item)) items.set(x.item, { item: x.item, cat: x.cat, wholesale: [], retail: [] });
    items.get(x.item)[key].push(x);
  });
  add(d.wholesale, "wholesale"); add(d.retail, "retail");
  const rep = (it) => {
    const pick = (l) => l.find((x) => x.rank === "상품") || l[0];
    return it.wholesale.length ? { row: pick(it.wholesale), label: "도매" } : { row: pick(it.retail), label: "소매" };
  };
  const itemList = [...items.values()];
  const byCat = Object.keys(cats).map((c) => [c, itemList.filter((it) => String(it.cat) === String(c))]).filter((p) => p[1].length);

  /* 1주 전 대비 등락 (도매, 품목별 대표 한 줄) */
  const movers = itemList.filter((it) => it.wholesale.length).map((it) => { const r = rep(it).row; return { it, x: r, p: pct(r.today, r.w1) }; }).filter((v) => v.p != null);
  const ups = movers.filter((v) => v.p > 0.05).sort((a, b) => b.p - a.p);
  const downs = movers.filter((v) => v.p < -0.05).sort((a, b) => a.p - b.p);
  const moverList = (arr, c, base, n) => arr.length ? `<ul class="rows">${arr.slice(0, n).map((v) => `
      <li><span class="k"><a href="${base}${enc(v.it.item)}/">${esc(v.it.item)}</a>${kindOf(v.x) ? " " + esc(kindOf(v.x)) : ""} <small>${tail(v.x)}</small></span><span class="v ${c}">${sign(v.p)} <small>${won(v.x.today)}원</small></span></li>`).join("")}
    </ul>` : `<p class="hint">해당 품목이 없습니다.</p>`;

  /* 품목 찾기 (검색 + 부류별 목록) */
  const finder = (base) => `<div class="field">
      <label for="q">품목 찾기</label>
      <div class="inputwrap"><input id="q" type="search" placeholder="예: 양파, 배추, 돼지고기" autocomplete="off" style="text-align:left;font-size:17px;font-weight:600"></div>
    </div>
    <p class="hint" id="qnone" hidden>찾는 품목이 없습니다. 다른 이름으로 검색해 보세요.</p>
    ${byCat.map(([c, list]) => `<div class="itemgroup"><h3>${esc(cats[c])}</h3><div class="chips">${list.map((it) => `<a href="${base}${enc(it.item)}/">${esc(it.item)}</a>`).join("")}</div></div>`).join("\n    ")}`;
  const finderScript = `(function () {
  var q = document.getElementById("q"); if (!q) return;
  q.addEventListener("input", function () {
    var v = q.value.trim(), any = false;
    Array.prototype.forEach.call(document.querySelectorAll(".itemgroup"), function (g) {
      var shown = 0;
      Array.prototype.forEach.call(g.querySelectorAll("a"), function (a) { var ok = !v || a.textContent.indexOf(v) >= 0; a.hidden = !ok; if (ok) shown++; });
      g.hidden = !shown; if (shown) any = true;
    });
    document.getElementById("qnone").hidden = any;
  });
})();`;

  /* 표 */
  const wideTable = (rows) => `<div class="tablewrap"><table>
      <thead><tr><th>품종 · 등급</th><th>가격</th><th>1일 전</th><th>1주 전</th><th>1개월 전</th><th>1년 전</th><th>평년</th></tr></thead>
      <tbody>${rows.map((x) => `
        <tr><td class="pn">${esc(kindOf(x) || x.item)}<span>${tail(x)}</span></td><td class="em">${won(x.today)}</td>${chg(pct(x.today, x.d1))}${chg(pct(x.today, x.w1))}${chg(pct(x.today, x.m1))}${chg(pct(x.today, x.y1))}${chg(pct(x.today, x.avg))}</tr>`).join("")}
      </tbody>
    </table></div>`;
  const catTable = (list, base) => `<div class="tablewrap"><table>
      <thead><tr><th>품목</th><th>가격</th><th>1주 전</th><th>1년 전</th><th>평년</th></tr></thead>
      <tbody>${list.map((it) => { const x = rep(it).row; return `
        <tr><td class="pn"><a href="${base}${enc(it.item)}/">${esc(it.item)}</a>${kindOf(x) ? ` <small>${esc(kindOf(x))}</small>` : ""}<span>${tail(x)}</span></td><td class="em">${won(x.today)}</td>${chg(pct(x.today, x.w1))}${chg(pct(x.today, x.y1))}${chg(pct(x.today, x.avg))}</tr>`; }).join("")}
      </tbody>
    </table></div>`;

  /* 최근 한 달 흐름 차트 (조사 시점 5개) */
  const chart = (x) => {
    const pts = [["1개월 전", x.m1, 30], ["2주 전", x.w2, 14], ["1주 전", x.w1, 7], ["조사일", x.today, 0]].filter((p) => p[1]);
    if (pts.length < 3) return "";
    const W = 320, H = 150, L = 16, R = 16, T = 26, B = 28;
    const vals = pts.map((p) => p[1]), lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
    const far = pts[0][2] || 1, X = (i) => L + (W - L - R) * (1 - pts[i][2] / far), Y = (v) => T + (H - T - B) * (1 - (v - lo) / span);
    const line = pts.map((p, i) => `${X(i).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(" ");
    const anchor = (i) => (i === 0 ? "start" : i === pts.length - 1 ? "end" : "middle");
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="최근 한 달 가격 흐름">
      <polygon class="ch-area" points="${L},${H - B} ${line} ${W - R},${H - B}"/>
      <polyline class="ch-line" points="${line}"/>
      ${pts.map((p, i) => `<circle class="ch-dot${i === pts.length - 1 ? " last" : ""}" cx="${X(i).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="${i === pts.length - 1 ? 4.5 : 3}"/><text class="ch-val" x="${X(i).toFixed(1)}" y="${(Y(p[1]) - 9).toFixed(1)}" text-anchor="${anchor(i)}">${won(p[1])}</text><text class="ch-lab" x="${X(i).toFixed(1)}" y="${H - 8}" text-anchor="${anchor(i)}">${p[0]}</text>`).join("")}
    </svg>`;
  };

  /* 비교 문장 */
  const summary = (x) => {
    const w1 = pct(x.today, x.w1), y1 = pct(x.today, x.y1), av = pct(x.today, x.avg), out = [];
    const flat = (p) => Math.abs(p) <= 0.05;
    if (w1 != null) out.push(flat(w1) ? "1주 전과 같습니다" : `1주 전보다 ${Math.abs(w1).toFixed(1)}% ${w1 > 0 ? "올랐습니다" : "내렸습니다"}`);
    if (y1 != null) out.push(flat(y1) ? "1년 전과 같습니다" : `1년 전보다는 ${Math.abs(y1).toFixed(1)}% ${y1 > 0 ? "높습니다" : "낮습니다"}`);
    if (av != null) out.push(flat(av) ? "평년과 같은 수준입니다" : `평년보다는 ${Math.abs(av).toFixed(1)}% ${av > 0 ? "높습니다" : "낮습니다"}`);
    return out.map((s) => s + ".").join(" ");
  };

  const foot = `자료: ${source}. 전국 평균 조사가격이며 실제 구매 가격은 지역, 거래처, 물량에 따라 다릅니다. 매일 아침 자동으로 갱신합니다.`;

  /* ---------- 전체 시세 ---------- */
  const index = {
    slug: "prices", kind: "info", short: "오늘의 식자재 시세",
    title: `식자재 도매 시세 (${m}월 ${day}일 조사)`,
    tile: `${m}월 ${day}일 조사 기준 농수축산물 ${itemList.length}개 품목의 도매·소매 가격과 등락을 정리했습니다.`,
    desc: `${dateK} 조사 기준 채소, 과일, 축산물, 수산물 등 ${itemList.length}개 품목의 도매가격과 소매가격. 1주 전, 1년 전, 평년 대비 등락률을 함께 봅니다.`,
    foot,
    body: () => `<section class="hero">
    <span class="eyebrow">${dateK} 조사</span>
    <h1>오늘의 식자재 시세</h1>
    <p class="lede">전국 도매시장과 소매점 조사가격입니다. 품목을 누르면 품종·등급별 가격과 최근 흐름을 볼 수 있습니다.</p>
  </section>
  <section class="card">
    ${finder("")}
  </section>
  <section class="card">
    <h2>1주 전보다 많이 오른 품목 <small class="mut">도매</small></h2>
    ${moverList(ups, "up", "", 7)}
  </section>
  <section class="card">
    <h2>1주 전보다 많이 내린 품목 <small class="mut">도매</small></h2>
    ${moverList(downs, "down", "", 7)}
  </section>
${byCat.map(([c, list]) => `  <section class="card" id="c${c}">
    <h2>${esc(cats[c])}</h2>
    ${catTable(list, "")}
  </section>`).join("\n")}
  <section class="card prose">
    <h2>표 읽는 법</h2>
    <ul>
      <li>품목마다 대표 품종의 가격을 실었습니다. 도매가격이 있으면 도매, 없으면 소매가격입니다. 다른 품종과 등급은 품목을 눌러 확인하세요.</li>
      <li>가격 단위는 원이며, 품목마다 조사 단위(20kg, 10kg, 1포기 등)가 다릅니다. 1주 전, 1년 전, 평년 칸은 그때 가격과 비교한 등락률입니다.</li>
      <li>평년은 최근 5년 가운데 가장 높은 해와 낮은 해를 뺀 3년 평균입니다.</li>
      <li>붉은색은 비교 시점보다 오른 것, 푸른색은 내린 것입니다.</li>
    </ul>
    <p>시세가 오른 재료가 메뉴 원가에 얼마나 영향을 주는지는 <a href="../menu-cost/">메뉴 원가·마진 계산기</a>에서 확인해 보세요.</p>
  </section>`,
    rawScript: finderScript,
    /* 첫 화면용 조각 */
    home: {
      dateK, count: itemList.length,
      movers: `<div class="grid2">
      <div><h3 class="mini up">1주 전보다 오른 품목</h3>${moverList(ups, "up", "prices/", 4)}</div>
      <div><h3 class="mini down">1주 전보다 내린 품목</h3>${moverList(downs, "down", "prices/", 4)}</div>
    </div>`,
      finder: finder("prices/"), script: finderScript
    }
  };

  /* ---------- 품목별 ---------- */
  const itemPages = itemList.map((it) => {
    const { row: x, label } = rep(it);
    const k = kindOf(x), w1 = pct(x.today, x.w1), y1 = pct(x.today, x.y1);
    const what = `${it.item}${k ? ` ${k}` : ""} ${x.unit}${x.rank && x.rank !== k ? " " + x.rank : ""}`;
    const sent = summary(x);
    const siblings = itemList.filter((o) => String(o.cat) === String(it.cat) && o.item !== it.item);
    return {
      slug: "prices/" + dir(it.item), kind: "item", short: it.item + " 시세",
      title: `${it.item} 시세 · ${label}가격 (${m}월 ${day}일)`,
      desc: esc(`${dateK} 조사 기준 ${what} ${label}가격은 ${won(x.today)}원입니다. ${sent} 품종·등급별 가격과 최근 흐름.`.replace(/\s+/g, " ")),
      foot,
      body: () => `<section class="hero">
    <span class="eyebrow">${dateK} 조사 · ${esc(cats[it.cat] || "")}</span>
    <h1>${esc(it.item)} 시세</h1>
    <p class="lede">${esc(what)} ${label}가격은 ${won(x.today)}원입니다. ${esc(sent)}</p>
  </section>
  <section class="result">
    <span class="label">${esc(what)} · ${label}</span>
    <span class="big">${won(x.today)}원</span>
    <span class="sub">${[w1 != null ? "1주 전 대비 " + sign(w1) : "", y1 != null ? "1년 전 대비 " + sign(y1) : ""].filter(Boolean).join(" · ") || "비교할 이전 가격이 없습니다"}</span>
  </section>
  ${chart(x) ? `<section class="card">
    <h2>최근 한 달 흐름</h2>
    ${chart(x)}
    <p class="hint">${esc(what)} ${label}가격, 단위: 원.</p>
  </section>` : ""}
  ${it.wholesale.length ? `<section class="card">
    <h2>${esc(it.item)} 도매가격</h2>
    ${wideTable(it.wholesale)}
  </section>` : ""}
  ${it.retail.length ? `<section class="card">
    <h2>${esc(it.item)} 소매가격</h2>
    ${wideTable(it.retail)}
    <p class="hint">마트와 전통시장에서 조사한 소비자 가격입니다.</p>
  </section>` : ""}
  <section class="card prose">
    <h2>가격 읽는 법</h2>
    <ul>
      <li>가격 단위는 원이고, 각 줄의 조사 단위와 등급을 함께 확인하세요.</li>
      <li>1일 전부터 평년까지의 칸은 그때 가격과 비교한 등락률입니다. 평년은 최근 5년 가운데 최고와 최저를 뺀 3년 평균입니다.</li>
      <li>전국 평균 조사가격이라 실제 납품가나 매장 가격과는 차이가 있습니다.</li>
    </ul>
    <p>${esc(it.item)} 가격이 메뉴 원가에 주는 영향은 <a href="../../menu-cost/">메뉴 원가·마진 계산기</a>에서 확인하고, 구매처는 <a href="../../suppliers/">식자재 구매처 비교</a>에서 살펴보세요.</p>
  </section>
  ${siblings.length ? `<section class="card">
    <h2>${esc(cats[it.cat] || "같은 부류")}의 다른 품목</h2>
    <div class="chips">${siblings.map((o) => `<a href="../${enc(o.item)}/">${esc(o.item)}</a>`).join("")}</div>
    <p><a href="../">전체 시세 보기</a></p>
  </section>` : ""}`
    };
  });

  return [index, ...itemPages];
};
