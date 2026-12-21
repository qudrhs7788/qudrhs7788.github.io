/* 식자재 시세 페이지 묶음: 전체 시세, 품목별, 품종·부위별, 지역별, 주간 브리핑.
   data/prices.json이 있을 때만 만들어진다(없으면 빈 배열). */
const fs = require("fs");
const path = require("path");

module.exports = function (h) {
  const { won } = h;
  const DATA = path.join(__dirname, "..", "data");
  const file = path.join(DATA, "prices.json");
  if (!fs.existsSync(file)) return [];
  let d;
  try { d = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { return []; }
  if (!d || !Array.isArray(d.wholesale) || !Array.isArray(d.retail) || !(d.wholesale.length + d.retail.length)) return [];

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const dk = (s) => { const [y, m, day] = String(s).split("-").map(Number); return { y, m, day, full: `${y}년 ${m}월 ${day}일`, short: `${m}월 ${day}일` }; };
  const D = dk(d.date), dateK = D.full;
  const cats = d.categories || {};
  const source = esc(d.source || "한국농수산식품유통공사 KAMIS 농산물유통정보");
  const foot = `자료: ${source}. 전국 평균 조사가격이며 실제 구매 가격은 지역, 거래처, 물량에 따라 다릅니다. 매일 아침 자동으로 갱신합니다.`;
  const pct = (a, b) => (a && b ? (a - b) / b * 100 : null);
  const sign = (p) => (p > 0 ? "+" : "") + p.toFixed(1) + "%";
  const cls = (p) => (p > 0.05 ? "up" : p < -0.05 ? "down" : "mut");
  const chg = (p) => p == null ? '<td class="mut">-</td>' : `<td class="${cls(p)}">${sign(p)}</td>`;
  // 품종 표기에서 "(4kg)" 같은 단위 꼬리를 떼고, 품목명이나 단위와 같으면 생략
  const kindOf = (x) => { const k = String(x.kind || "").replace(/\([^)]*\)\s*$/, "").trim(); return k && k !== x.item && k !== x.unit ? k : ""; };
  const tail = (x) => esc(x.unit) + (x.rank && x.rank !== kindOf(x) ? " · " + esc(x.rank) : "");
  const dir = (s) => String(s).trim().replace(/[\s/\\?#%&()]+/g, "-").replace(/-+$/, "");
  const enc = (s) => encodeURIComponent(dir(s));

  /* ---------- 묶기: 품목, 품종·부위 ---------- */
  const items = new Map();
  const add = (list, key) => list.forEach((x) => {
    if (!items.has(x.item)) items.set(x.item, { name: x.item, item: x.item, cat: x.cat, wholesale: [], retail: [], kinds: [] });
    items.get(x.item)[key].push(x);
  });
  add(d.wholesale, "wholesale"); add(d.retail, "retail");
  const itemList = [...items.values()];
  for (const it of itemList) {
    const ks = new Map();
    for (const [key, list] of [["wholesale", it.wholesale], ["retail", it.retail]]) {
      for (const x of list) {
        const k = kindOf(x);
        if (!k || /^(\d|XL)/.test(k)) continue;   // 20kg, XL10구처럼 포장 단위뿐인 구분은 제외
        if (!ks.has(k)) ks.set(k, { name: it.item + " " + k, item: it.item, kind: k, cat: it.cat, wholesale: [], retail: [], parent: it });
        ks.get(k)[key].push(x);
      }
    }
    if (ks.size > 1) it.kinds = [...ks.values()];
  }
  const kindList = itemList.flatMap((it) => it.kinds);
  const slugOf = (g) => "prices/" + dir(g.kind ? g.item + "-" + g.kind : g.item);
  const hrefOf = (g) => enc(g.kind ? g.item + "-" + g.kind : g.item) + "/";
  const rep = (g) => {
    const pick = (l) => l.find((x) => x.rank === "상품") || l[0];
    return g.wholesale.length ? { row: pick(g.wholesale), label: "도매" } : { row: pick(g.retail), label: "소매" };
  };
  const byCat = Object.keys(cats).map((c) => [c, itemList.filter((it) => String(it.cat) === String(c))]).filter((p) => p[1].length);

  /* ---------- 지역별 도매가격 ---------- */
  const regions = d.regions && typeof d.regions === "object" ? Object.keys(d.regions).filter((r) => Array.isArray(d.regions[r]) && d.regions[r].length) : [];
  const rkey = (x) => [x.item, x.kind, x.rank].join("|");
  const rmap = {};
  regions.forEach((r) => { rmap[r] = new Map(d.regions[r].map((x) => [rkey(x), x.today])); });
  const regionCells = (x) => {
    const vals = regions.map((r) => rmap[r].get(rkey(x)) || null), have = vals.filter(Boolean);
    if (have.length < 2) return null;
    const lo = Math.min(...have), hi = Math.max(...have);
    return { html: vals.map((v) => v ? `<td class="${hi > lo && v === lo ? "down" : hi > lo && v === hi ? "up" : ""}">${won(v)}</td>` : '<td class="mut">-</td>').join(""), lo, hi };
  };
  const regionTable = (rows, nameCell) => {
    const body = rows.map((x) => { const c = regionCells(x); return c ? `
        <tr><td class="pn">${nameCell(x)}<span>${tail(x)}</span></td>${c.html}</tr>` : ""; }).join("");
    return body ? `<div class="tablewrap"><table>
      <thead><tr><th>품목</th>${regions.map((r) => `<th>${esc(r)}</th>`).join("")}</tr></thead>
      <tbody>${body}
      </tbody>
    </table></div>` : "";
  };

  /* ---------- 등락 ---------- */
  const movers = itemList.filter((it) => it.wholesale.length).map((it) => { const r = rep(it).row; return { it, x: r, p: pct(r.today, r.w1) }; }).filter((v) => v.p != null);
  const ups = movers.filter((v) => v.p > 0.05).sort((a, b) => b.p - a.p);
  const downs = movers.filter((v) => v.p < -0.05).sort((a, b) => a.p - b.p);
  const moverList = (arr, c, base, n) => arr.length ? `<ul class="rows">${arr.slice(0, n).map((v) => `
      <li><span class="k"><a href="${base}${hrefOf(v.it)}">${esc(v.it.item)}</a>${kindOf(v.x) ? " " + esc(kindOf(v.x)) : ""} <small>${tail(v.x)}</small></span><span class="v ${c}">${sign(v.p)} <small>${won(v.x.today)}원</small></span></li>`).join("")}
    </ul>` : `<p class="hint">해당 품목이 없습니다.</p>`;

  /* ---------- 품목 찾기 ---------- */
  const finder = (base) => `<div class="field">
      <label for="q">품목 찾기</label>
      <div class="inputwrap"><input id="q" type="search" placeholder="예: 양파, 삼겹살, 고등어" autocomplete="off" style="text-align:left;font-size:17px;font-weight:600"></div>
    </div>
    <p class="hint" id="qnone" hidden>찾는 품목이 없습니다. 다른 이름으로 검색해 보세요.</p>
    <div class="itemgroup" id="often"><h3>자주 찾는 품목</h3><div class="chips">${suggest.map((k) => `<a href="${base}${watchIndex[k][4].replace(/^prices\//, "")}">${esc(watchIndex[k][0])}</a>`).join("")}</div></div>
    <div class="groups">${byCat.map(([c, list]) => `<details class="itemgroup"><summary>${esc(cats[c])} <small>${list.length}개</small></summary><div class="chips">${list.map((it) => `<a href="${base}${hrefOf(it)}">${esc(it.item)}</a>${it.kinds.map((k) => `<a href="${base}${hrefOf(k)}" data-sub hidden>${esc(k.name)}</a>`).join("")}`).join("")}</div></details>`).join("\n    ")}</div>`;
  const finderScript = `(function () {
  var q = document.getElementById("q"); if (!q) return;
  q.addEventListener("input", function () {
    var v = q.value.trim(), any = false;
    document.getElementById("often").hidden = !!v;
    Array.prototype.forEach.call(document.querySelectorAll("details.itemgroup"), function (g) {
      var shown = 0;
      Array.prototype.forEach.call(g.querySelectorAll("a"), function (a) {
        var sub = a.hasAttribute("data-sub"), ok = v ? a.textContent.indexOf(v) >= 0 : !sub;
        a.hidden = !ok; if (ok) shown++;
      });
      g.hidden = !shown; g.open = !!v && shown > 0; if (shown) any = true;
    });
    document.getElementById("qnone").hidden = any;
  });
})();`;

  /* ---------- 표, 차트, 문장 ---------- */
  const wideTable = (rows) => `<div class="tablewrap"><table>
      <thead><tr><th>품종 · 등급</th><th>가격</th><th>1일 전</th><th>1주 전</th><th>1개월 전</th><th>1년 전</th><th>평년</th></tr></thead>
      <tbody>${rows.map((x) => `
        <tr><td class="pn">${esc(kindOf(x) || x.item)}<span>${tail(x)}</span></td><td class="em">${won(x.today)}</td>${chg(pct(x.today, x.d1))}${chg(pct(x.today, x.w1))}${chg(pct(x.today, x.m1))}${chg(pct(x.today, x.y1))}${chg(pct(x.today, x.avg))}</tr>`).join("")}
      </tbody>
    </table></div>`;
  const catTable = (list, base) => `<div class="tablewrap"><table>
      <thead><tr><th>품목</th><th>가격</th><th>1주 전</th><th>1년 전</th><th>평년</th></tr></thead>
      <tbody>${list.map((it) => { const x = rep(it).row; return `
        <tr><td class="pn"><a href="${base}${hrefOf(it)}">${esc(it.item)}</a>${kindOf(x) ? ` <small>${esc(kindOf(x))}</small>` : ""}<span>${tail(x)}</span></td><td class="em">${won(x.today)}</td>${chg(pct(x.today, x.w1))}${chg(pct(x.today, x.y1))}${chg(pct(x.today, x.avg))}</tr>`; }).join("")}
      </tbody>
    </table></div>`;
  const chart = (x) => {
    const pts = [["1개월 전", x.m1, 30], ["2주 전", x.w2, 14], ["1주 전", x.w1, 7], ["조사일", x.today, 0]].filter((p) => p[1]);
    if (pts.length < 3) return "";
    const W = 320, H = 150, L = 16, R = 16, T = 26, B = 28;
    const vals = pts.map((p) => p[1]), lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
    const far = pts[0][2] || 1, X = (i) => L + (W - L - R) * (1 - pts[i][2] / far), Y = (v) => T + (H - T - B) * (1 - (v - lo) / span);
    const line = pts.map((p, i) => `${X(i).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(" ");
    const anchor = (i) => (i === 0 ? "start" : i === pts.length - 1 ? "end" : "middle");
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="최근 한 달 가격 흐름">
      <polygon class="ch-area" points="${X(0).toFixed(1)},${H - B} ${line} ${W - R},${H - B}"/>
      <polyline class="ch-line" points="${line}"/>
      ${pts.map((p, i) => `<circle class="ch-dot${i === pts.length - 1 ? " last" : ""}" cx="${X(i).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="${i === pts.length - 1 ? 4.5 : 3}"/><text class="ch-val" x="${X(i).toFixed(1)}" y="${(Y(p[1]) - 9).toFixed(1)}" text-anchor="${anchor(i)}">${won(p[1])}</text><text class="ch-lab" x="${X(i).toFixed(1)}" y="${H - 8}" text-anchor="${anchor(i)}">${p[0]}</text>`).join("")}
    </svg>`;
  };
  const summary = (x) => {
    const w1 = pct(x.today, x.w1), y1 = pct(x.today, x.y1), av = pct(x.today, x.avg), out = [];
    const flat = (p) => Math.abs(p) <= 0.05;
    if (w1 != null) out.push(flat(w1) ? "1주 전과 같습니다" : `1주 전보다 ${Math.abs(w1).toFixed(1)}% ${w1 > 0 ? "올랐습니다" : "내렸습니다"}`);
    if (y1 != null) out.push(flat(y1) ? "1년 전과 같습니다" : `1년 전보다는 ${Math.abs(y1).toFixed(1)}% ${y1 > 0 ? "높습니다" : "낮습니다"}`);
    if (av != null) out.push(flat(av) ? "평년과 같은 수준입니다" : `평년보다는 ${Math.abs(av).toFixed(1)}% ${av > 0 ? "높습니다" : "낮습니다"}`);
    return out.map((s) => s + ".").join(" ");
  };

  const liteLabel = (it, x) => `${x.item}${kindOf(x) ? " " + kindOf(x) : ""} ${x.unit}${x.rank && x.rank !== kindOf(x) ? " " + x.rank : ""} (${it.wholesale.length ? "도매" : "소매"})`;

  /* ---------- 관심 품목, 내 메뉴 (기기에만 저장) ---------- */
  const keyOf = (g) => dir(g.kind ? g.item + "-" + g.kind : g.item);
  const watchScript = `(function () {
  var b = document.querySelector(".watch"); if (!b) return;
  var K = "watch-v1", k = b.getAttribute("data-key");
  function get() { try { return JSON.parse(localStorage.getItem(K) || "[]") || []; } catch (e) { return []; } }
  function paint() { var on = get().indexOf(k) >= 0; b.setAttribute("aria-pressed", on ? "true" : "false"); b.textContent = on ? "★ 관심 품목에서 빼기" : "☆ 관심 품목에 추가"; }
  b.addEventListener("click", function () {
    var l = get(), i = l.indexOf(k); if (i >= 0) l.splice(i, 1); else l.push(k);
    try { localStorage.setItem(K, JSON.stringify(l)); } catch (e) {}
    paint();
  });
  paint();
})();`;
  const watchIndex = {};
  [...itemList, ...kindList].forEach((g) => {
    const x = rep(g).row, p = pct(x.today, x.w1);
    watchIndex[keyOf(g)] = [g.name, x.unit + (x.rank && x.rank !== kindOf(x) ? " · " + x.rank : ""), x.today, p == null ? null : Math.round(p * 10) / 10, "prices/" + hrefOf(g)];
  });
  const suggest = ["양파", "배추", "무", "파-대파", "깐마늘-국산", "돼지-삼겹살", "닭", "계란", "쌀", "고등어"].filter((k) => watchIndex[k]);
  const mineScript = `(function () {
  var P = window.PRICE_INDEX || {}, L = window.PRICE_LABELS || {}, K = "watch-v1";
  function get(k, d) { try { return JSON.parse(localStorage.getItem(k) || "null") || d; } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function won(n) { return Math.round(n).toLocaleString("ko-KR"); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function sign(p) { return (p > 0 ? "+" : "") + p.toFixed(1) + "%"; }
  function paint() {
    var w = get(K, []).filter(function (k) { return P[k]; });
    document.getElementById("watchlist").innerHTML = w.length ? w.map(function (k) {
      var r = P[k], c = r[3] == null ? "mut" : r[3] > 0.05 ? "up" : r[3] < -0.05 ? "down" : "mut";
      return '<li><span class="k"><a href="' + r[4] + '">' + esc(r[0]) + '</a> <small>' + esc(r[1]) + '</small></span><span class="v ' + c + '">' + (r[3] == null ? "" : sign(r[3]) + " ") + '<small>' + won(r[2]) + '원</small> <button type="button" class="del" data-rm="' + esc(k) + '" aria-label="' + esc(r[0]) + ' 빼기">빼기</button></span></li>';
    }).join("") : '<li><span class="k">관심 품목을 고르면 오늘 가격과 1주 전 대비 변동을 여기에 모아 보여줍니다.</span></li>';
    Array.prototype.forEach.call(document.querySelectorAll("#suggest [data-add]"), function (b) { b.hidden = w.indexOf(b.getAttribute("data-add")) >= 0; });
    var ms = get("menus-v1", []);
    document.getElementById("mymenus").innerHTML = ms.length ? ms.map(function (m) {
      var now = 0, prev = 0, linked = 0;
      (m.l || []).forEach(function (r) {
        if (!(r[2] > 0)) return;
        var fu = function (u) { return u === "kg" || u === "L" ? 1000 : 1; };
        var c = r[1] / (r[2] * fu(r[5])) * (r[3] * fu(r[6])), ref = r[4] && L[r[4]];
        now += c;
        if (ref && ref[0] > 0 && ref[1] > 0) { prev += c * ref[1] / ref[0]; linked++; } else prev += c;
      });
      if (!(m.p > 0)) return "";
      var a = now / m.p * 100, b = prev / m.p * 100, d = a - b;
      var note = linked ? "1주 전 시세라면 " + b.toFixed(1) + "%" : "시세에서 가져온 재료가 없어 변동을 계산하지 않습니다";
      return '<li><span class="k"><a href="menu-cost/">' + esc(m.n || "이름 없는 메뉴") + '</a> <small>' + note + '</small></span><span class="v">원가율 ' + a.toFixed(1) + '%' +
        (linked && Math.abs(d) >= 0.05 ? ' <small class="' + (d > 0 ? "up" : "down") + '">' + (d > 0 ? "+" : "") + d.toFixed(1) + '%p</small>' : '') + '</span></li>';
    }).join("") : '<li><span class="k">원가 계산기에서 메뉴를 저장하면, 시세 변동에 따라 원가율이 어떻게 달라졌는지 보여줍니다.</span><span class="v"><a href="menu-cost/">계산기 열기</a></span></li>';
  }
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t.getAttribute) return;
    var a = t.getAttribute("data-add"), r = t.getAttribute("data-rm"), l = get(K, []);
    if (a) { if (l.indexOf(a) < 0) l.push(a); set(K, l); paint(); }
    if (r) { var i = l.indexOf(r); if (i >= 0) l.splice(i, 1); set(K, l); paint(); }
  });
  paint();
})();`;

  const NOTES = require("./item-notes.js");
  /* ---------- 메뉴별 원가 ---------- */
  const menu = require("./menu-pages.js")({ won, esc, d, D, dateK, dir, hrefOfItem: (name) => items.has(name) ? "prices/" + hrefOf(items.get(name)) : "" });

  /* ---------- 1kg(또는 1개) 환산 가격 ---------- */
  const unitOf = require("./menus.js").unitOf;
  const per1 = (x) => {
    const { qty, u } = unitOf(x.unit);
    if (u === "g") return qty === 1000 ? null : { v: x.today / qty * 1000, l: "1kg" };
    if (u === "ml") return qty === 1000 ? null : { v: x.today / qty * 1000, l: "1L" };
    return qty > 1 ? { v: x.today / qty, l: "1" + u } : null;
  };
  const faqHtml = (faq) => `<section class="card faq">
    <h2>자주 묻는 질문</h2>
    ${faq.map(([q, a]) => `<div><h3>${esc(q)}</h3><p>${esc(a)}</p></div>`).join("\n    ")}
  </section>`;

  /* ---------- 품목·품종 상세 페이지 ---------- */
  const detail = (g) => {
    const { row: x, label } = rep(g);
    const k = kindOf(x), w1 = pct(x.today, x.w1), y1 = pct(x.today, x.y1);
    const what = `${g.item}${k ? ` ${k}` : ""} ${x.unit}${x.rank && x.rank !== k ? " " + x.rank : ""}`;
    const sent = summary(x);
    const siblings = g.kind ? g.parent.kinds.filter((o) => o !== g) : itemList.filter((o) => String(o.cat) === String(g.cat) && o !== g);
    const reg = regions.length ? regionTable(g.wholesale, (r) => esc(kindOf(r) || r.item)) : "";
    const p1 = per1(x), uses = menu.byItem[g.item] || [], note = NOTES[g.item];
    const faq = [[`${what} 가격은 얼마인가요?`, `${dateK} 조사 기준 전국 평균 ${label}가격은 ${won(x.today)}원입니다.`]];
    if (p1) faq.push([`${g.name} ${p1.l} 가격은 얼마인가요?`, `${x.unit} ${label}가격 ${won(x.today)}원을 나누어 계산하면 ${p1.l}에 약 ${won(Math.round(p1.v))}원입니다(${dateK} 조사, ${x.rank && x.rank !== k ? x.rank + " " : ""}기준).`]);
    if (sent) faq.push([`${g.name} 가격은 올랐나요, 내렸나요?`, `${what} ${label}가격은 ${sent}`]);
    const r0 = g.retail.find((r) => r.rank === "상품") || g.retail[0];
    if (g.wholesale.length && r0) faq.push([`${g.name} 소매가격은 얼마인가요?`, `마트와 전통시장에서 조사한 ${g.item}${kindOf(r0) ? " " + kindOf(r0) : ""} ${r0.unit} 소매가격은 ${won(r0.today)}원입니다(${dateK} 조사).`]);
    if (note) faq.push([`${g.item}의 제철과 값이 오르는 때는 언제인가요?`, note.s], [`${g.item} 보관은 어떻게 하나요?`, note.k]);
    return {
      /* 품종·부위별 세부 페이지는 품목 페이지와 내용이 겹쳐 검색에서 뺀다 */
      noindex: !!g.kind,
      faq, modified: d.date, source: "https://www.kamis.or.kr/",
      rawScript: watchScript,
      slug: slugOf(g), kind: "item", short: g.name + " 시세",
      title: `${g.name} 시세 · ${label}가격 (${D.short})`,
      desc: esc(`${dateK} 조사 기준 ${what} ${label}가격은 ${won(x.today)}원입니다. ${sent} 등급별 가격과 최근 흐름.`.replace(/\s+/g, " ")),
      foot,
      body: () => `<section class="hero">
    <span class="eyebrow">${dateK} 조사 · ${esc(cats[g.cat] || "")}</span>
    <h1>${esc(g.name)} 시세</h1>
    <p class="lede">${esc(what)} ${label}가격은 ${won(x.today)}원입니다. ${esc(sent)}</p>
    <button type="button" class="btn ghost watch" data-key="${esc(keyOf(g))}" aria-pressed="false">☆ 관심 품목에 추가</button>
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
  ${!g.kind && g.kinds.length ? `<section class="card">
    <h2>품종·부위별로 보기</h2>
    <div class="chips">${g.kinds.map((o) => `<a href="../${hrefOf(o)}">${esc(o.kind)}</a>`).join("")}</div>
  </section>` : ""}
  ${p1 ? `<section class="card">
    <h2>${p1.l}로 환산하면</h2>
    <ul class="rows">
      <li><span class="k">${esc(what)} <small>${label}가격</small></span><span class="v">${won(x.today)}원</span></li>
      <li class="sum"><span class="k">${p1.l}당</span><span class="v">약 ${won(Math.round(p1.v))}원</span></li>
    </ul>
  </section>` : ""}
  ${g.wholesale.length ? `<section class="card">
    <h2>${esc(g.name)} 도매가격</h2>
    ${wideTable(g.wholesale)}
  </section>` : ""}
  ${g.retail.length ? `<section class="card">
    <h2>${esc(g.name)} 소매가격</h2>
    ${wideTable(g.retail)}
    <p class="hint">마트와 전통시장에서 조사한 소비자 가격입니다.</p>
  </section>` : ""}
  ${reg ? `<section class="card">
    <h2>지역별 도매가격</h2>
    ${reg}
    <p class="hint">단위: 원. 푸른색은 가장 싼 지역, 붉은색은 가장 비싼 지역입니다. <a href="../regions/">전체 지역별 시세</a></p>
  </section>` : ""}
  ${note ? `<section class="card prose" id="note">
    <h2>${esc(g.item)} 고르는 법과 보관</h2>
    <h3>제철과 가격이 움직이는 때</h3><p>${esc(note.s)}</p>
    <h3>고르는 법</h3><p>${esc(note.p)}</p>
    <h3>보관</h3><p>${esc(note.k)}</p>
    <h3>식당에서 쓸 때</h3><p>${esc(note.u)}</p>
    <p class="hint">일반적으로 알려진 내용을 정리한 것으로 산지와 해, 품질에 따라 다를 수 있습니다. 손질로 줄어드는 양은 대략적인 범위입니다. <a href="../../guides/${encodeURIComponent("손질-손실률")}/">손실률을 원가에 넣는 법</a></p>
  </section>` : ""}
  ${uses.length ? `<section class="card">
    <h2>${esc(g.item)}${/[가-힣]$/.test(g.item) && (g.item.charCodeAt(g.item.length - 1) - 44032) % 28 ? "을" : "를"} 쓰는 메뉴</h2>
    <div class="chips">${uses.map((u) => `<a href="../../${u.href}">${esc(u.n)}</a>`).join("")}</div>
    <p class="hint">오늘 시세로 계산한 메뉴별 1인분 원가를 볼 수 있습니다.</p>
  </section>` : ""}
  ${faqHtml(faq)}
  <section class="card prose">
    <h2>가격 읽는 법</h2>
    <ul>
      <li>가격 단위는 원이고, 각 줄의 조사 단위와 등급을 함께 확인하세요.</li>
      <li>1일 전부터 평년까지의 칸은 그때 가격과 비교한 등락률입니다. 평년은 최근 5년 가운데 최고와 최저를 뺀 3년 평균입니다.</li>
      <li>전국 평균 조사가격이라 실제 납품가나 매장 가격과는 차이가 있습니다.</li>
    </ul>
    <p>${esc(g.item)} 가격이 메뉴 원가에 주는 영향은 <a href="../../menu-cost/">메뉴 원가·마진 계산기</a>에서 확인하고, 구매처는 <a href="../../suppliers/">식자재 구매처 비교</a>에서 살펴보세요.</p>
  </section>
  ${g.kind ? `<section class="card">
    <h2>${esc(g.item)}의 다른 품종·부위</h2>
    <div class="chips"><a href="../${hrefOf(g.parent)}">${esc(g.item)} 전체</a>${siblings.map((o) => `<a href="../${hrefOf(o)}">${esc(o.kind)}</a>`).join("")}</div>
    <p><a href="../">전체 시세 보기</a></p>
  </section>` : siblings.length ? `<section class="card">
    <h2>${esc(cats[g.cat] || "같은 부류")}의 다른 품목</h2>
    <div class="chips">${siblings.map((o) => `<a href="../${hrefOf(o)}">${esc(o.item)}</a>`).join("")}</div>
    <p><a href="../">전체 시세 보기</a></p>
  </section>` : ""}`
    };
  };

  /* ---------- 주간 브리핑 ---------- */
  let snaps = [];
  try {
    const bd = path.join(DATA, "briefings");
    snaps = fs.readdirSync(bd).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(fs.readFileSync(path.join(bd, f), "utf8"))).filter((s) => s && s.key && s.total).sort((a, b) => (a.key < b.key ? 1 : -1));
  } catch (e) { snaps = []; }
  const itemHref = (name, base) => items.has(name) ? `<a href="${base}prices/${hrefOf(items.get(name))}">${esc(name)}</a>` : esc(name);
  const snapTable = (rows, base) => `<div class="tablewrap"><table>
      <thead><tr><th>품목</th><th>1주 전</th><th>조사일</th><th>변동</th></tr></thead>
      <tbody>${rows.map((r) => `
        <tr><td class="pn">${itemHref(r.item, base)}${r.kind ? ` <small>${esc(r.kind)}</small>` : ""}<span>${esc(r.unit)}${r.rank && r.rank !== r.kind ? " · " + esc(r.rank) : ""}</span></td><td>${won(r.w1)}</td><td class="em">${won(r.today)}</td><td class="${cls(r.p)}">${sign(r.p)}</td></tr>`).join("")}
      </tbody>
    </table></div>`;
  const mood = (c) => c.up > c.down * 1.5 ? "오른 품목이 더 많았습니다" : c.down > c.up * 1.5 ? "내린 품목이 더 많았습니다" : "오른 품목과 내린 품목이 비슷했습니다";
  const briefingPage = (s) => {
    const sd = dk(s.date), u = s.ups[0], dn = s.downs[0];
    const lead = `${sd.full} 조사 기준으로 1주 전과 비교할 수 있는 도매 품목 ${s.total.all}개 가운데 ${s.total.up}개가 오르고 ${s.total.down}개가 내렸습니다.`;
    return {
      slug: "briefing/" + s.key, kind: "item", short: s.label + " 시세 브리핑",
      title: `${s.label} 식자재 시세 브리핑`,
      desc: esc(`${lead}${u ? ` 가장 많이 오른 품목은 ${u.item}(${sign(u.p)})` : ""}${dn ? `, 가장 많이 내린 품목은 ${dn.item}(${sign(dn.p)})입니다.` : "."}`),
      foot: `자료: ${source}. 전국 평균 도매 조사가격을 1주 전과 비교해 자동으로 정리한 내용입니다.`,
      body: () => `<section class="hero">
    <span class="eyebrow">${sd.full} 조사 기준</span>
    <h1>${esc(s.label)} 식자재 시세 브리핑</h1>
    <p class="lede">${esc(lead)}</p>
  </section>
  <section class="card">
    <h2>부류별 흐름</h2>
    <ul class="rows wide">${s.cats.map((c) => `
      <li><span class="k">${esc(c.name)}</span><span class="v">비교 품목 ${c.all}개 중 ${c.up}개 상승, ${c.down}개 하락. ${mood(c)}.</span></li>`).join("")}
    </ul>
  </section>
  ${s.ups.length ? `<section class="card">
    <h2>많이 오른 재료</h2>
    ${snapTable(s.ups, "../../")}
    <p class="hint">단위: 원. 이 재료를 많이 쓰는 메뉴는 <a href="../../menu-cost/">원가 계산기</a>로 원가율을 다시 확인해 보세요.</p>
  </section>` : ""}
  ${s.menus && (s.menus.ups.length || s.menus.downs.length) ? `<section class="card">
    <h2>원가가 움직인 메뉴 <small class="mut">1인분 주재료비</small></h2>
    <ul class="rows">${[...s.menus.ups, ...s.menus.downs].map((m) => `
      <li><span class="k"><a href="../../menus/${enc(m.n)}/">${esc(m.n)}</a> <small>${won(m.prev)}원 → ${won(m.cost)}원</small></span><span class="v ${cls(m.p)}">${sign(m.p)}</span></li>`).join("")}
    </ul>
    <p class="hint">예시 분량으로 계산한 주재료비입니다. 자세한 기준은 <a href="../../menus/">메뉴별 원가</a>에서 볼 수 있습니다.</p>
  </section>` : ""}
  ${s.downs.length ? `<section class="card">
    <h2>많이 내린 재료</h2>
    ${snapTable(s.downs, "../../")}
    <p class="hint">단위: 원. 값이 내린 재료는 이번 주 반찬이나 계절 메뉴에 활용해 볼 만합니다.</p>
  </section>` : ""}
  <section class="card prose">
    <h2>이 브리핑은 어떻게 만드나요</h2>
    <p>매주 첫 조사일의 전국 평균 도매가격을 1주 전 가격과 비교해 자동으로 정리합니다. 품목마다 대표 품종의 상품 등급을 기준으로 삼았습니다. 가격이 움직인 이유(날씨, 출하량 등)는 다루지 않습니다.</p>
    <p><a href="../../prices/">오늘의 전체 시세</a> · <a href="../">지난 브리핑 모음</a></p>
  </section>`
    };
  };
  const briefingIndex = snaps.length ? [{
    slug: "briefing", kind: "info", short: "주간 시세 브리핑",
    title: "주간 식자재 시세 브리핑",
    tile: "한 주 동안 많이 오른 재료와 내린 재료를 매주 정리합니다. 최신: " + snaps[0].label,
    desc: "매주 식자재 도매가격이 1주 전보다 얼마나 오르고 내렸는지 정리한 주간 시세 브리핑 모음입니다.",
    foot: `자료: ${source}.`,
    body: () => `<section class="hero">
    <span class="eyebrow">매주 갱신</span>
    <h1>주간 식자재 시세 브리핑</h1>
    <p class="lede">한 주 동안 많이 오른 재료와 내린 재료를 정리합니다. 발주와 메뉴 구성에 참고하세요.</p>
  </section>
  <section class="card">
    <h2>브리핑 목록</h2>
    <ul class="rows">${snaps.map((s) => `
      <li><span class="k"><a href="${s.key}/">${esc(s.label)}</a> <small>${dk(s.date).full} 조사 기준</small></span><span class="v"><span class="up">▲${s.total.up}</span> <span class="down">▼${s.total.down}</span></span></li>`).join("")}
    </ul>
  </section>`
  }] : [];

  /* ---------- 지역별 시세 ---------- */
  const regionPage = regions.length ? [{
    slug: "prices/regions", kind: "info", short: "지역별 식자재 시세",
    title: `지역별 식자재 도매가격 (${D.short})`,
    tile: `${regions.join(", ")} 도매시장의 품목별 가격을 나란히 비교합니다.`,
    desc: `${dateK} 조사 기준 ${regions.join(", ")} 도매시장의 채소, 과일, 수산물 등 품목별 도매가격 비교.`,
    foot,
    body: () => `<section class="hero">
    <span class="eyebrow">${dateK} 조사</span>
    <h1>지역별 식자재 도매가격</h1>
    <p class="lede">${regions.join(", ")} 도매시장의 가격을 품목별로 나란히 놓았습니다. 같은 품목이라도 지역에 따라 값이 다릅니다.</p>
  </section>
${byCat.map(([c, list]) => { const t = regionTable(list.filter((it) => it.wholesale.length).map((it) => rep(it).row), (r) => `<a href="../${hrefOf(items.get(r.item))}">${esc(r.item)}</a>${kindOf(r) ? ` <small>${esc(kindOf(r))}</small>` : ""}`); return t ? `  <section class="card">
    <h2>${esc(cats[c])}</h2>
    ${t}
  </section>` : ""; }).join("\n")}
  <section class="card prose">
    <h2>표 읽는 법</h2>
    <ul>
      <li>단위는 원이며 품목마다 대표 품종의 도매가격입니다.</li>
      <li>줄마다 가장 싼 지역은 푸른색, 가장 비싼 지역은 붉은색으로 표시했습니다.</li>
      <li>그날 조사되지 않은 지역은 빈칸(-)입니다.</li>
    </ul>
    <p><a href="../">전국 평균 시세 보기</a></p>
  </section>`
  }] : [];

  /* ---------- 전체 시세 ---------- */
  const quick = (base) => `<div class="chips"><a href="${base}prices/1kg/">1kg 가격표</a><a href="${base}prices/monthly/">한 달 변동</a><a href="${base}prices/yearly/">1년 변동</a>${regions.length ? `<a href="${base}prices/regions/">지역별 시세</a>` : ""}${snaps.length ? `<a href="${base}briefing/">주간 브리핑</a>` : ""}</div>`;
  const index = {
    modified: d.date, source: "https://www.kamis.or.kr/",
    slug: "prices", kind: "info", short: "오늘의 식자재 시세",
    title: `식자재 도매 시세 (${D.short} 조사)`,
    tile: `${D.short} 조사 기준 농수축산물 ${itemList.length}개 품목의 도매·소매 가격과 등락을 정리했습니다.`,
    desc: `${dateK} 조사 기준 채소, 과일, 축산물, 수산물 등 ${itemList.length}개 품목의 도매가격과 소매가격. 1주 전, 1년 전, 평년 대비 등락률을 함께 봅니다.`,
    foot,
    body: () => `<section class="hero">
    <span class="eyebrow">${dateK} 조사</span>
    <h1>오늘의 식자재 시세</h1>
    <p class="lede">전국 도매시장과 소매점 조사가격입니다. 품목을 누르면 품종·등급별 가격과 최근 흐름을 볼 수 있습니다.</p>
    ${quick("../")}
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
    <h2><a href="${enc(cats[c])}/">${esc(cats[c])}</a></h2>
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
      quick: quick(""), finder: finder("prices/"), script: finderScript + "\n" + mineScript,
      mine: `<section class="card" id="mine">
    <h2>내 관심 품목</h2>
    <ul class="rows" id="watchlist"><li><span class="k">관심 품목을 고르면 오늘 가격과 1주 전 대비 변동을 여기에 모아 보여줍니다.</span></li></ul>
    <div id="suggest" class="field">
      <p class="hint">자주 쓰는 재료를 눌러 추가하세요. 각 품목 페이지에서도 추가할 수 있습니다.</p>
      <div class="chips">${suggest.map((k) => `<button type="button" data-add="${esc(k)}">+ ${esc(watchIndex[k][0])}</button>`).join("")}</div>
    </div>
    <h2>내 메뉴 원가</h2>
    <ul class="rows" id="mymenus"><li><span class="k">원가 계산기에서 메뉴를 저장하면, 시세 변동에 따라 원가율이 어떻게 달라졌는지 보여줍니다.</span><span class="v"><a href="menu-cost/">계산기 열기</a></span></li></ul>
    <p class="hint">관심 품목과 메뉴는 이 기기에만 저장됩니다. <a href="my/">내 가게에서 모아 보기</a></p>
    <script>window.PRICE_INDEX = ${JSON.stringify(watchIndex)}; window.PRICE_LABELS = ${JSON.stringify(Object.fromEntries(itemList.flatMap((it) => (it.wholesale.length ? it.wholesale : it.retail).map((x) => [liteLabel(it, x), [x.today, x.w1 || 0]]))))};</script>
  </section>`
    },
    /* 원가 계산기용: [이름, 가격, 수량, 단위종류] */
    lite: byCat.map(([c, list]) => [cats[c], list.flatMap((it) => (it.wholesale.length ? it.wholesale : it.retail).map((x) => {
      const mm = /^([\d.]+)\s*(kg|g|L|ml)?/i.exec(x.unit) || [];
      const n = Number(mm[1]) || 1, u = (mm[2] || "").toLowerCase();
      const qty = u === "kg" || u === "l" ? n * 1000 : n;
      return [liteLabel(it, x), x.today, qty, u === "kg" || u === "g" ? "g" : u === "l" || u === "ml" ? "ml" : "개"];
    }))])
  };

  index.home.menus = menu.home;

  /* ---------- 내 가게: 저장한 메뉴와 관심 품목을 한 화면에 ---------- */
  const myScript = `(function () {
  var P = window.PRICE_INDEX || {}, L = window.PRICE_LABELS || {}, KEYS = ["watch-v1", "menus-v1", "menu-cost-v1", "menu-manual-v1", "order-v1", "target-v1"];
  function $(id) { return document.getElementById(id); }
  function get(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function won(n) { return Math.round(n).toLocaleString("ko-KR") + "원"; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function sign(p) { return (p > 0 ? "+" : "") + p.toFixed(1) + "%"; }
  function fu(u) { return u === "kg" || u === "L" ? 1000 : 1; }
  $("target").value = get("target-v1", 35);
  function paint() {
    var target = Number($("target").value) || 0; set("target-v1", target);
    var ms = get("menus-v1", []), rates = [], over = 0;
    $("menus").innerHTML = ms.length ? ms.map(function (m) {
      var now = 0, saved = 0, linked = 0;
      (m.l || []).forEach(function (r) {
        if (!(r[2] > 0)) return;
        var per = (r[3] * fu(r[6])) / (r[2] * fu(r[5])), ref = r[4] && L[r[4]];
        saved += r[1] * per;
        if (ref && ref[0] > 0) { now += ref[0] * per; linked++; } else now += r[1] * per;
      });
      var name = esc(m.n || "이름 없는 메뉴"), diff = now - saved;
      var info = "재료비 " + won(now) + (m.p > 0 ? " · 판매가 " + won(m.p) : "") + (linked && Math.abs(diff) >= 1 ? ' · 저장할 때보다 <span class="' + (diff > 0 ? "up" : "down") + '">' + (diff > 0 ? "+" : "−") + won(Math.abs(diff)) + '</span>' : "");
      if (!(m.p > 0)) return '<li class="mli"><span class="k"><a href="../menu-cost/">' + name + '</a> <small>' + info + '</small></span><span class="v mut">판매가 없음</span></li>';
      var rate = now / m.p * 100, bad = target > 0 && rate > target; rates.push(rate); if (bad) over++;
      return '<li class="mli"><span class="k"><a href="../menu-cost/">' + name + '</a> <small>' + info + '</small>' +
        (bad ? '<small class="up">목표에 맞추려면 판매가 ' + won(Math.ceil(now / (target / 100) / 100) * 100) + '</small>' : '') + '</span>' +
        '<span class="v">' + rate.toFixed(1) + '% ' + (bad ? '<span class="badge warn">목표 초과</span>' : '<span class="badge">양호</span>') + '</span></li>';
    }).join("") : '<li><span class="k">아직 저장한 메뉴가 없습니다. 원가 계산기에서 메뉴를 만들어 저장하거나, 메뉴별 원가에서 메뉴를 골라 "원가 계산기로 가져가서 고치기"를 누른 뒤 저장하세요.</span></li>';
    var box = $("box");
    if (rates.length) {
      var avg = rates.reduce(function (a, b) { return a + b; }, 0) / rates.length;
      box.className = over ? "result minus" : "result";
      $("avg").textContent = avg.toFixed(1) + "%";
      $("sub").textContent = "메뉴 " + rates.length + "개 평균 · " + (over ? over + "개가 목표 " + target + "%를 넘습니다" : "모두 목표 " + target + "% 안쪽입니다");
    } else { box.className = "result"; $("avg").textContent = "-"; $("sub").textContent = "판매가가 있는 메뉴를 저장하면 평균 원가율이 나옵니다"; }
    var w = get("watch-v1", []).filter(function (k) { return P[k]; });
    $("watch").innerHTML = w.length ? w.map(function (k) {
      var r = P[k], c = r[3] == null ? "mut" : r[3] > 0.05 ? "up" : r[3] < -0.05 ? "down" : "mut";
      return '<li><span class="k"><a href="../' + r[4] + '">' + esc(r[0]) + '</a> <small>' + esc(r[1]) + '</small></span><span class="v ' + c + '">' + (r[3] == null ? "" : sign(r[3]) + " ") + '<small>' + won(r[2]) + '</small> <button type="button" class="del" data-rm="' + esc(k) + '" aria-label="' + esc(r[0]) + ' 빼기">빼기</button></span></li>';
    }).join("") : '<li><span class="k">관심 품목이 없습니다. 아래에서 자주 쓰는 재료를 눌러 추가하세요.</span></li>';
    Array.prototype.forEach.call(document.querySelectorAll("#suggest [data-add]"), function (b) { b.hidden = w.indexOf(b.getAttribute("data-add")) >= 0; });
  }
  document.addEventListener("input", function (e) { if (e.target.id === "target") paint(); });
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t.getAttribute) return;
    var a = t.getAttribute("data-add"), r = t.getAttribute("data-rm"), l = get("watch-v1", []);
    if (a) { if (l.indexOf(a) < 0) l.push(a); set("watch-v1", l); paint(); }
    if (r) { var i = l.indexOf(r); if (i >= 0) l.splice(i, 1); set("watch-v1", l); paint(); }
    if (t.id === "export") {
      var o = {}; KEYS.forEach(function (k) { var v = get(k, null); if (v != null) o[k] = v; });
      var d = new Date(), a2 = document.createElement("a");
      a2.href = URL.createObjectURL(new Blob([JSON.stringify(o)], { type: "application/json" }));
      a2.download = "내가게-" + d.getFullYear() + ("0" + (d.getMonth() + 1)).slice(-2) + ("0" + d.getDate()).slice(-2) + ".json";
      document.body.appendChild(a2); a2.click(); a2.remove();
      $("said").textContent = "백업 파일을 내려받았습니다. 다른 기기에서는 '백업 파일 불러오기'로 불러오세요.";
    }
    if (t.id === "import") $("file").click();
  });
  $("file").addEventListener("change", function () {
    var f = this.files && this.files[0]; if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
      try {
        var o = JSON.parse(rd.result), n = 0;
        KEYS.forEach(function (k) { if (o[k] != null && typeof o[k] !== "function") { set(k, o[k]); n++; } });
        if (!n) throw new Error("empty");
        $("target").value = get("target-v1", 35); paint();
        $("said").textContent = "불러왔습니다. 이 기기에 있던 내용은 파일 내용으로 바뀌었습니다.";
      } catch (e) { $("said").textContent = "이 사이트에서 내보낸 파일이 아니어서 불러오지 못했습니다."; }
    };
    rd.readAsText(f); this.value = "";
  });
  paint();
})();`;
  const myPage = {
    slug: "my", kind: "site", short: "내 가게",
    title: "내 가게: 내 메뉴 원가율과 관심 품목",
    tile: "저장한 메뉴의 오늘 원가율과 목표 초과 여부, 관심 품목 가격을 한 화면에서 봅니다.",
    desc: "저장한 메뉴의 원가율을 오늘 식자재 시세로 다시 계산해 목표 원가율을 넘는 메뉴를 알려 주고, 관심 품목 가격 변동을 함께 보여줍니다.",
    foot: "메뉴와 관심 품목은 이 기기의 브라우저에만 저장됩니다. 브라우저 기록을 지우면 함께 지워지니 가끔 파일로 백업해 두세요.",
    body: () => `<section class="hero">
    <span class="eyebrow">${dateK} 시세 기준</span>
    <h1>내 가게</h1>
    <p class="lede">저장한 메뉴를 오늘 시세로 다시 계산해 원가율이 목표를 넘는 메뉴를 알려 줍니다.</p>
  </section>
  <section class="result" id="box" aria-live="polite">
    <span class="label">내 메뉴 평균 원가율</span>
    <span class="big" id="avg">-</span>
    <span class="sub" id="sub"></span>
  </section>
  <section class="card">
    <h2>내 메뉴</h2>
    <div class="field"><label for="target">목표 원가율</label>
      <div class="inputwrap"><input id="target" type="number" inputmode="decimal" step="1" value="35"><span class="unit">%</span></div>
      <p class="hint">이 비율을 넘는 메뉴에 표시를 붙입니다. 업종에 따라 30~40% 사이로 잡는 경우가 많습니다.</p></div>
    <ul class="rows" id="menus"></ul>
    <p class="hint">시세에서 가져온 재료는 오늘 가격으로 다시 계산합니다. 직접 넣은 재료는 저장한 가격 그대로입니다.</p>
    <div class="btnrow">
      <a class="btn" href="../menu-cost/">원가 계산기</a>
      <a class="btn ghost" href="../order-list/">발주 목록</a>
      <a class="btn ghost" href="../menus/">메뉴별 원가</a>
    </div>
  </section>
  <section class="card">
    <h2>관심 품목</h2>
    <ul class="rows" id="watch"></ul>
    <div id="suggest" class="field">
      <p class="hint">자주 쓰는 재료를 눌러 추가하세요. 각 품목 페이지에서도 추가할 수 있습니다.</p>
      <div class="chips">${suggest.map((k) => `<button type="button" data-add="${esc(k)}">+ ${esc(watchIndex[k][0])}</button>`).join("")}</div>
    </div>
  </section>
  <section class="card">
    <h2>내 자료 백업</h2>
    <p class="hint">저장한 메뉴, 관심 품목, 발주 목록을 파일로 받아 두면 휴대폰을 바꾸거나 브라우저 기록을 지워도 다시 불러올 수 있습니다.</p>
    <div class="btnrow">
      <button type="button" class="btn ghost" id="export">파일로 백업</button>
      <button type="button" class="btn ghost" id="import">백업 파일 불러오기</button>
    </div>
    <input type="file" id="file" accept="application/json,.json" hidden>
    <p class="hint" id="said" aria-live="polite"></p>
  </section>
  <script>window.PRICE_INDEX = ${JSON.stringify(watchIndex)}; window.PRICE_LABELS = ${JSON.stringify(Object.fromEntries(itemList.flatMap((it) => (it.wholesale.length ? it.wholesale : it.retail).map((x) => [liteLabel(it, x), [x.today, x.w1 || 0]]))))};</script>`,
    rawScript: myScript
  };

  /* ---------- 블로그에 옮겨 쓸 주간 글 (운영자용, 검색 제외) ---------- */
  const SITE_URL = "https://qudrhs7788.github.io/";
  const blogPages = (() => {
    const s = snaps.slice().sort((a, b) => (a.key < b.key ? 1 : -1))[0];
    if (!s) return [];
    const nm = (x) => `${x.item}${x.kind && x.kind !== x.item ? " " + x.kind : ""}`;
    const line = (x) => `<li><b>${esc(nm(x))}</b> ${esc(x.unit)}${x.rank && x.rank !== x.kind ? " " + esc(x.rank) : ""}: ${won(x.w1)}원 → ${won(x.today)}원 (${sign(x.p)})</li>`;
    const up = s.ups.slice(0, 5), dn = s.downs.slice(0, 5), mu = s.menus || { ups: [], downs: [] };
    const dk = (() => { const [y, m, dd] = s.date.split("-").map(Number); return `${y}년 ${m}월 ${dd}일`; })();
    const title = `${s.label} 식자재 시세${up[0] ? `: ${up[0].item} ${Math.abs(up[0].p).toFixed(1)}% 오르고` : ":"}${dn[0] ? ` ${dn[0].item} ${Math.abs(dn[0].p).toFixed(1)}% 내려` : ""}`;
    const tags = ["식자재시세", "식자재가격", "도매가격", "농산물시세", "식당창업", "자영업", "원가관리", ...up.slice(0, 2).map((x) => x.item + "가격"), ...dn.slice(0, 2).map((x) => x.item + "가격")];
    const link = (href, t) => `<a href="${SITE_URL}${href}">${t}</a>`;
    const post = `<p>${dk} 조사 기준으로 식당에서 많이 쓰는 식자재 ${s.total.all}개 품목의 도매가격을 1주 전과 비교했습니다. ${s.total.up}개가 오르고 ${s.total.down}개가 내렸으며 ${s.total.flat}개는 변동이 없었습니다.</p>
${up.length ? `<h3>1주 전보다 많이 오른 식자재</h3>
<ul>
${up.map(line).join("\n")}
</ul>` : ""}
${dn.length ? `<h3>1주 전보다 많이 내린 식자재</h3>
<ul>
${dn.map(line).join("\n")}
</ul>` : ""}
<h3>부류별 흐름</h3>
<ul>
${s.cats.map((c) => `<li><b>${esc(c.name)}</b>: ${c.all}개 품목 중 ${c.up}개 상승, ${c.down}개 하락</li>`).join("\n")}
</ul>
${mu.ups.length || mu.downs.length ? `<h3>원가가 움직인 메뉴</h3>
<p>이번 주 시세로 계산한 1인분 주재료비입니다. 분량은 예시 기준입니다.</p>
<ul>
${[...mu.ups.slice(0, 3), ...mu.downs.slice(0, 3)].map((m) => `<li><b>${esc(m.n)}</b>: ${won(m.prev)}원 → ${won(m.cost)}원 (${sign(m.p)})</li>`).join("\n")}
</ul>` : ""}
<h3>매일원가에서 더 자세히 보기</h3>
<ul>
<li>${link("briefing/" + s.key + "/", s.label + " 주간 시세 브리핑 전체")}</li>
<li>${link("prices/", "품목별 오늘 시세와 최근 흐름")}</li>
<li>${link("menus/", "메뉴별 1인분 원가")}</li>
</ul>
<p>자료: 한국농수산식품유통공사 KAMIS 농산물유통정보의 전국 평균 도매가격(상품 등급 기준). 실제 구매 가격은 지역과 거래처에 따라 다릅니다.</p>`;
    return [{
      slug: "blog-post", kind: "site", noindex: true, short: "블로그용 주간 글",
      title: "블로그용 주간 글 (운영자용)",
      desc: "티스토리 등 블로그에 옮겨 쓸 주간 식자재 시세 글입니다.",
      foot: "이 페이지는 운영자용이며 검색에 노출되지 않습니다.",
      body: () => `<section class="hero">
    <span class="eyebrow">운영자용 · ${esc(s.label)}</span>
    <h1>블로그용 주간 글</h1>
    <p class="lede">아래 단추로 제목, 본문, 태그를 차례로 복사해 블로그 글쓰기 화면에 붙여 넣으세요. 매주 첫 조사일 시세로 새로 만들어집니다.</p>
  </section>
  <section class="card">
    <h2>1. 제목</h2>
    <p id="bt" class="copybox">${esc(title)}</p>
    <button type="button" class="btn" data-copy="bt">제목 복사</button>
  </section>
  <section class="card">
    <h2>2. 본문</h2>
    <div id="bb" class="copybox prose">${post}</div>
    <button type="button" class="btn" data-copy="bb" data-rich="1">본문 복사</button>
    <button type="button" class="btn ghost" data-copy="bb" data-html="1">HTML로 복사</button>
    <p class="hint">"본문 복사"는 글쓰기 화면(기본 모드)에 그대로 붙여 넣는 용도입니다. 서식이 깨지면 글쓰기 화면을 HTML 모드로 바꾸고 "HTML로 복사"를 쓰세요.</p>
  </section>
  <section class="card">
    <h2>3. 태그</h2>
    <p id="bg" class="copybox">${esc(tags.join(", "))}</p>
    <button type="button" class="btn" data-copy="bg">태그 복사</button>
    <p class="hint" id="copied" aria-live="polite"></p>
  </section>
  <section class="card prose">
    <h2>올릴 때 참고</h2>
    <ul>
      <li>카테고리는 "식자재 시세"처럼 따로 만들어 기존 글과 구분하는 것이 좋습니다.</li>
      <li>글 앞뒤에 직접 한두 문장을 덧붙이면 자동으로 만든 글처럼 보이지 않습니다. 예: 이번 주 눈에 띄는 품목에 대한 생각.</li>
      <li>본문 끝의 링크 세 개는 지우지 마세요. 블로그에서 사이트로 들어오는 길입니다.</li>
    </ul>
  </section>`,
      rawScript: `(function () {
  function done(t) { document.getElementById("copied").textContent = t; }
  function legacy(el) {
    var r = document.createRange(); r.selectNodeContents(el);
    var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    var ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
    s.removeAllRanges(); return ok;
  }
  document.addEventListener("click", function (e) {
    var b = e.target; if (!b.getAttribute || !b.getAttribute("data-copy")) return;
    var el = document.getElementById(b.getAttribute("data-copy")), label = b.textContent.replace(" 복사", "").replace("로", "");
    var ok = function () { done(label + " 복사했습니다. 블로그 글쓰기 화면에 붙여 넣으세요."); };
    var fail = function () { done(legacy(el) ? label + " 복사했습니다." : "복사하지 못했습니다. 글을 길게 눌러 직접 복사해 주세요."); };
    try {
      if (b.getAttribute("data-rich") && window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
        navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([el.innerHTML], { type: "text/html" }), "text/plain": new Blob([el.innerText], { type: "text/plain" }) })]).then(ok, fail);
      } else if (b.getAttribute("data-rich")) { fail(); }
      else if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(b.getAttribute("data-html") ? el.innerHTML.trim() : el.innerText.trim()).then(ok, fail); }
      else fail();
    } catch (err) { fail(); }
  });
})();`
    }];
  })();

  /* ---------- 부류별 시세, 1kg 가격표, 기간별 변동 ---------- */
  const catSlug = (c) => "prices/" + dir(cats[c]);
  const nameCell = (it, x) => `<td class="pn"><a href="../${hrefOf(it)}">${esc(it.item)}</a>${kindOf(x) ? ` <small>${esc(kindOf(x))}</small>` : ""}<span>${tail(x)}</span></td>`;
  const kgTable = (list) => `<div class="tablewrap"><table>
      <thead><tr><th>품목</th><th>환산 가격</th><th>1주 전</th></tr></thead>
      <tbody>${list.map((it) => { const r = rep(it), x = r.row, q = per1(x); return `
        <tr><td class="pn"><a href="../${hrefOf(it)}">${esc(it.item)}</a>${kindOf(x) ? ` <small>${esc(kindOf(x))}</small>` : ""}<span>${tail(x)} ${won(x.today)}원</span></td><td class="em">${q ? `${won(Math.round(q.v))}<small> /${q.l.replace(/^1/, "")}</small>` : `${won(x.today)}<small> /${esc(x.unit)}</small>`}</td>${chg(pct(x.today, x.w1))}</tr>`; }).join("")}
      </tbody>
    </table></div>`;
  const catPages = byCat.map(([c, list]) => {
    const mv = list.map((it) => ({ it, x: rep(it).row })).map((v) => ({ ...v, p: pct(v.x.today, v.x.w1) })).filter((v) => v.p != null);
    const up = mv.filter((v) => v.p > 0.05).sort((a, b) => b.p - a.p), dn = mv.filter((v) => v.p < -0.05).sort((a, b) => a.p - b.p);
    const lead = `${dateK} 조사 기준 ${cats[c]} ${list.length}개 품목 가운데 1주 전보다 ${up.length}개가 오르고 ${dn.length}개가 내렸습니다.`;
    const faq = [[`${cats[c]} 가격은 지난주보다 올랐나요?`, lead + (up[0] ? ` 가장 많이 오른 품목은 ${up[0].it.item}(${sign(up[0].p)})` : "") + (dn[0] ? `${up[0] ? "," : ""} 가장 많이 내린 품목은 ${dn[0].it.item}(${sign(dn[0].p)})입니다.` : up[0] ? "입니다." : "")]];
    return {
      slug: catSlug(c), kind: "item", short: cats[c] + " 시세", faq, modified: d.date, source: "https://www.kamis.or.kr/",
      title: `${cats[c]} 시세 · 도매가격 (${D.short})`,
      desc: esc(`${lead} ${list.slice(0, 6).map((it) => it.item).join(", ")} 등 품목별 가격과 1kg 환산 가격.`),
      foot,
      body: () => `<section class="hero">
    <span class="eyebrow">${dateK} 조사</span>
    <h1>${esc(cats[c])} 시세</h1>
    <p class="lede">${esc(lead)}</p>
    <div class="chips">${byCat.filter(([o]) => o !== c).map(([o]) => `<a href="../${enc(cats[o])}/">${esc(cats[o])}</a>`).join("")}</div>
  </section>
  <section class="card">
    <div class="grid2">
      <div><h3 class="mini up">1주 전보다 오른 품목</h3>${moverList(up, "up", "../", 5)}</div>
      <div><h3 class="mini down">1주 전보다 내린 품목</h3>${moverList(dn, "down", "../", 5)}</div>
    </div>
  </section>
  <section class="card">
    <h2>${esc(cats[c])} 품목별 가격</h2>
    ${kgTable(list)}
    <p class="hint">단위: 원. 대표 품종의 가격이며, 도매가격이 있으면 도매, 없으면 소매가격입니다. 환산 가격은 조사 단위 가격을 1kg(또는 1개)로 나눈 값이고, 품목 아래 작은 글씨가 조사 단위와 원래 가격입니다.</p>
  </section>
  ${faqHtml(faq)}
  <section class="card prose"><p><a href="../">전체 시세 보기</a> · <a href="../1kg/">식자재 1kg 가격표</a> · <a href="../../menus/">메뉴별 원가</a></p></section>`
    };
  });
  const kgRows = itemList.map((it) => ({ it, x: rep(it).row })).filter((v) => { const q = per1(v.x); return q && q.l === "1kg"; });
  const kgPage = {
    slug: "prices/1kg", kind: "item", short: "식자재 1kg 가격표", modified: d.date, source: "https://www.kamis.or.kr/",
    title: `식자재 1kg 가격표 (${D.short})`,
    desc: `${dateK} 조사 기준 양파, 배추, 무, 감자, 돼지고기, 소고기 등 ${kgRows.length}개 품목의 가격을 1kg 기준으로 환산한 표입니다.`,
    faq: ["양파", "감자", "무", "돼지"].filter((n) => items.has(n)).map((n) => { const it = items.get(n), x = rep(it).row, q = per1(x); return q ? [`${n} 1kg 가격은 얼마인가요?`, `${dateK} 조사 기준 ${n}${kindOf(x) ? " " + kindOf(x) : ""} ${x.unit} ${rep(it).label}가격 ${won(x.today)}원을 환산하면 1kg에 약 ${won(Math.round(q.v))}원입니다.`] : null; }).filter(Boolean),
    foot,
    body: () => `<section class="hero">
    <span class="eyebrow">${dateK} 조사</span>
    <h1>식자재 1kg 가격표</h1>
    <p class="lede">20kg 상자, 100g처럼 품목마다 다른 조사 단위를 1kg 기준으로 바꿔 한눈에 비교할 수 있게 정리했습니다.</p>
  </section>
${byCat.map(([c, list]) => { const l = list.filter((it) => kgRows.some((v) => v.it === it)); return l.length ? `  <section class="card">
    <h2>${esc(cats[c])}</h2>
    ${kgTable(l)}
  </section>` : ""; }).join("\n")}
  ${faqHtml(kgPage.faq)}
  <section class="card prose">
    <h2>환산 기준</h2>
    <p>조사 단위 가격을 무게로 나눈 단순 환산입니다. 상자째 사는 도매가격을 나눈 값이라 낱개로 살 때의 가격과는 다릅니다. 축산물은 100g 소비자가격을 10배 한 값입니다.</p>
    <p><a href="../">전체 시세 보기</a></p>
  </section>`
  };
  const spanPage = (field, slug, word, short) => {
    const mv = itemList.map((it) => ({ it, x: rep(it).row })).filter((v) => v.it.wholesale.length).map((v) => ({ ...v, p: pct(v.x.today, v.x[field]) })).filter((v) => v.p != null);
    if (mv.length < 10) return null;
    const up = mv.filter((v) => v.p > 0.05).sort((a, b) => b.p - a.p), dn = mv.filter((v) => v.p < -0.05).sort((a, b) => a.p - b.p);
    const lead = `${dateK} 조사 기준 도매 품목 ${mv.length}개 가운데 ${word}보다 ${up.length}개가 오르고 ${dn.length}개가 내렸습니다.`;
    const tbl = (arr) => `<div class="tablewrap"><table>
      <thead><tr><th>품목</th><th>${word}</th><th>조사일</th><th>변동</th></tr></thead>
      <tbody>${arr.slice(0, 15).map((v) => `
        <tr>${nameCell(v.it, v.x)}<td>${won(v.x[field])}</td><td class="em">${won(v.x.today)}</td><td class="${cls(v.p)}">${sign(v.p)}</td></tr>`).join("")}
      </tbody>
    </table></div>`;
    const faq = [[`${word}보다 가장 많이 오른 식자재는 무엇인가요?`, up.length ? `${dateK} 조사 기준 ${up.slice(0, 3).map((v) => `${v.it.item}(${sign(v.p)})`).join(", ")} 순으로 많이 올랐습니다.` : "오른 품목이 없습니다."],
      [`${word}보다 가장 많이 내린 식자재는 무엇인가요?`, dn.length ? `${dateK} 조사 기준 ${dn.slice(0, 3).map((v) => `${v.it.item}(${sign(v.p)})`).join(", ")} 순으로 많이 내렸습니다.` : "내린 품목이 없습니다."]];
    return {
      slug: "prices/" + slug, kind: "item", short, faq, modified: d.date, source: "https://www.kamis.or.kr/",
      title: `${word}보다 오른 식자재, 내린 식자재 (${D.short})`,
      desc: esc(`${lead} ${faq[0][1]}`), foot,
      body: () => `<section class="hero">
    <span class="eyebrow">${dateK} 조사 · 도매가격</span>
    <h1>${word}보다 오른 식자재, 내린 식자재</h1>
    <p class="lede">${esc(lead)}</p>
  </section>
  <section class="card"><h2>${word}보다 많이 오른 품목</h2>${tbl(up)}</section>
  <section class="card"><h2>${word}보다 많이 내린 품목</h2>${tbl(dn)}</section>
  ${faqHtml(faq)}
  <section class="card prose"><p>단위: 원. 품목마다 대표 품종의 상품 등급 도매가격을 비교했습니다. <a href="../">전체 시세 보기</a> · <a href="../../briefing/">주간 브리핑</a></p></section>`
    };
  };
  const spanPages = [spanPage("m1", "monthly", "1개월 전", "한 달 시세 변동"), spanPage("y1", "yearly", "1년 전", "1년 시세 변동")].filter(Boolean);

  return [index, myPage, ...blogPages, ...catPages, kgPage, ...spanPages, ...menu.pages, ...regionPage, ...briefingIndex, ...snaps.map(briefingPage), ...itemList.map(detail), ...kindList.map(detail)];
};
