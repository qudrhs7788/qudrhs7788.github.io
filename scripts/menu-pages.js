/* 메뉴 원가 페이지: 오늘 시세로 계산한 메뉴별 1인분 주재료비.
   market.js가 시세 데이터와 도우미를 넘겨 호출한다. 메뉴와 분류는 menus.js에서 관리한다. */
const M = require("./menus.js");
const R = require("./recipes.js");

module.exports = function (h) {
  const { won, esc, d, D, dateK, dir, hrefOfItem } = h;
  const cats = M.compute(d);
  const all = cats.flatMap((c) => c.menus);
  if (!all.length) return { pages: [], home: "" };

  const enc = (s) => encodeURIComponent(dir(s));
  const sign = (p) => (p > 0 ? "+" : "") + p.toFixed(1) + "%";
  const cls = (p) => (p > 0.05 ? "up" : p < -0.05 ? "down" : "mut");
  const sw = (n) => (n > 0 ? "+" : n < 0 ? "-" : "") + won(Math.abs(Math.round(n))) + "원";
  const num = (n) => (Math.round(n * 100) / 100).toLocaleString("ko-KR");
  const amount = (n, u) => u === "g" && n >= 1000 ? num(n / 1000) + "kg" : u === "ml" && n >= 1000 ? num(n / 1000) + "L" : num(n) + u;
  const foot = `자료: ${esc(d.source || "한국농수산식품유통공사 KAMIS 농산물유통정보")}의 전국 평균 조사가격으로 계산했습니다. 분량과 판매가는 예시이며 공식 기준이 아닙니다. 가게의 실제 분량과 구매 가격으로 고쳐서 보세요.`;

  /* 그릇 위에 올림 그림을 겹친다. 그릇마다 가장자리 높이가 달라 올림 위치를 맞춘다 */
  const LIFT = { ttuk: -3, bowl: 0, panv: 3, potv: 0, plate: 9, grillv: 13 };
  const icon = (m, base, big) => {
    const [v, t] = m.icon.split("+"), src = `${base}assets/menu-icons.svg#`;
    return `<svg class="micon${big ? " big" : ""}" viewBox="0 0 48 48" aria-hidden="true"><use href="${src}${v}" width="48" height="48"/>${t ? `<use href="${src}${t}" width="48" height="48" y="${LIFT[v] || 0}"/>` : ""}</svg>`;
  };
  const ups = all.filter((m) => m.pct > 0.05).sort((a, b) => b.pct - a.pct);
  const downs = all.filter((m) => m.pct < -0.05).sort((a, b) => a.pct - b.pct);
  const moverList = (arr, base, n) => arr.length ? `<ul class="rows">${arr.slice(0, n).map((m) => `
      <li class="mli">${icon(m, base ? "" : "../")}<span class="k"><a href="${base}${enc(m.n)}/">${esc(m.n)}</a> <small>1인분 ${won(Math.round(m.cost))}원</small></span><span class="v ${cls(m.pct)}">${sign(m.pct)} <small>${sw(m.diff)}</small></span></li>`).join("")}
    </ul>` : `<p class="hint">해당 메뉴가 없습니다.</p>`;

  const script = `(function () {
  var D = window.MENU; if (!D) return;
  function $(id) { return document.getElementById(id); }
  function n(s) { return Number(String(s).replace(/[^0-9.]/g, "")) || 0; }
  function won(v) { return Math.round(v).toLocaleString("ko-KR") + "원"; }
  function q(v) { return (Math.round(v * 100) / 100).toLocaleString("ko-KR"); }
  function amt(v, u) { return u === "g" && v >= 1000 ? q(v / 1000) + "kg" : u === "ml" && v >= 1000 ? q(v / 1000) + "L" : q(v) + u; }
  var uses = document.querySelectorAll(".use"), MK = "menu-manual-v1";
  function saved() { try { return JSON.parse(localStorage.getItem(MK) || "{}") || {}; } catch (e) { return {}; } }
  var mp = saved();
  Array.prototype.forEach.call(document.querySelectorAll(".mprice"), function (el) {
    var v = mp[el.getAttribute("data-k")];
    if (v > 0) el.value = Number(v).toLocaleString("ko-KR");
  });
  function prices() {
    Array.prototype.forEach.call(document.querySelectorAll(".mprice"), function (el) { D.l[Number(el.getAttribute("data-m"))][1] = n(el.value); });
  }
  function render() {
    prices();
    var now = 0, prev = 0, serv = n($("serv").value), list = "";
    D.l.forEach(function (r, i) {
      var use = n(uses[i].value), c = r[1] / r[2] * use;
      now += c; prev += (r[5] > 0 ? r[5] : r[1]) / r[2] * use;
      document.querySelector('[data-c="' + i + '"]').textContent = won(c);
      list += '<li><span class="k">' + r[0] + '</span><span class="v">' + amt(use * serv, r[6]) + ' <small>' + won(c * serv) + '</small></span></li>';
    });
    var extra = n($("extra").value), price = n($("price").value), total = now + extra, diff = now - prev;
    $("cost").textContent = won(now);
    $("chg").textContent = Math.abs(diff) < 0.5 ? "1주 전 시세로 계산해도 같습니다" : "1주 전 시세라면 " + won(prev) + ", 지금이 " + won(Math.abs(diff)) + (diff > 0 ? " 더 듭니다" : " 덜 듭니다");
    $("total").textContent = won(total);
    $("rate").textContent = price > 0 ? (total / price * 100).toFixed(1) + "%" : "판매가를 넣으세요";
    $("left").textContent = price > 0 ? won(price - total) : "-";
    [30, 35, 40].forEach(function (t) { $("t" + t).textContent = won(Math.ceil(total / (t / 100) / 100) * 100); });
    (D.s || []).forEach(function (x, i) { var el = document.querySelector('[data-s="' + i + '"]'); if (el) el.textContent = q(serv) + "인분 " + amt(x[0] * serv, x[1]); });
    $("bulk").innerHTML = list + '<li class="sum"><span class="k">' + q(serv) + '인분 재료비 <small>양념·기타 포함</small></span><span class="v">' + won(total * serv) + '</span></li>';
  }
  document.addEventListener("input", function (e) {
    var t = e.target;
    if (t.classList && t.classList.contains("mny")) { var raw = String(t.value).replace(/[^0-9]/g, ""); t.value = raw === "" ? "" : Number(raw).toLocaleString("ko-KR"); }
    if (t.classList && t.classList.contains("mprice")) {
      var m = saved(); m[t.getAttribute("data-k")] = n(t.value);
      try { localStorage.setItem(MK, JSON.stringify(m)); } catch (err) {}
    }
    render();
  });
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t.getAttribute) return;
    var s = t.getAttribute("data-serv");
    if (s) { $("serv").value = s; render(); }
    if (t.id === "take") {
      var l = D.l.map(function (r, i) {
        var u = r[6], big = u === "g" ? "kg" : u === "ml" ? "L" : "", cnt = u !== "g" && u !== "ml";
        return [r[0], r[1], big && r[2] >= 1000 ? r[2] / 1000 : r[2], n(uses[i].value), r[4], cnt ? "개" : big && r[2] >= 1000 ? big : u, cnt ? "개" : u];
      });
      var extra = n($("extra").value);
      if (extra > 0) l.push(["양념·기타", extra, 1, 1, "", "개", "개"]);
      try { localStorage.setItem("menu-cost-v1", JSON.stringify({ n: D.n, p: n($("price").value), l: l })); location.href = "../../menu-cost/"; }
      catch (err) { $("takenote").textContent = "이 브라우저에서는 저장할 수 없어 가져가지 못했습니다."; }
    }
  });
  render();
})();`;

  const page = (m) => {
    const total = m.cost + m.x;
    const siblings = cats.find((c) => c.id === m.cat).menus.filter((o) => o !== m);
    const main = m.ings[0];
    const lead = `${dateK} 조사 시세로 계산한 ${m.n} 1인분 주재료비는 ${won(Math.round(m.cost))}원입니다. ${Math.abs(m.pct) <= 0.05 ? "1주 전과 같습니다." : `1주 전보다 ${Math.abs(m.pct).toFixed(1)}% ${m.pct > 0 ? "올랐습니다" : "내렸습니다"}.`}`;
    const rc = R[m.n];
    const ld = rc ? [{ "@context": "https://schema.org", "@type": "Recipe", name: m.n, recipeCategory: m.catName, recipeCuisine: "한식", recipeYield: "1인분", totalTime: "PT" + rc.t + "M", inLanguage: "ko",
      recipeIngredient: [...m.ings.map((r) => `${r.name} ${num(r.use)}${r.u}`), ...rc.s.map(([n, q, u]) => q ? `${n} ${num(q)}${u}` : `${n} 약간`)],
      recipeInstructions: rc.steps.map((t) => ({ "@type": "HowToStep", text: t })) }] : null;
    const top = m.ings.slice().sort((a, b) => b.cost - a.cost)[0];
    const faq = [
      [`${m.n} 1인분 원가는 얼마인가요?`, `${dateK} 식자재 시세 기준으로 주재료비는 약 ${won(Math.round(m.cost))}원입니다.${m.x ? ` 양념·기타 ${won(m.x)}원(예시)을 더하면 약 ${won(Math.round(total))}원입니다.` : ""} 분량은 성인 1인분을 가정한 예시입니다.`],
      ...(m.p ? [[`${m.n} 원가율은 얼마나 되나요?`, `판매가를 ${won(m.p)}원(예시)으로 보면 재료비 원가율은 약 ${(total / m.p * 100).toFixed(1)}%입니다. 원가율을 35%에 맞추려면 판매가는 약 ${won(Math.ceil(total / 0.35 / 100) * 100)}원이 됩니다.`]] : []),
      [`${m.n}에서 재료비 비중이 가장 큰 재료는 무엇인가요?`, `${top.name}입니다. 1인분에 약 ${won(Math.round(top.cost))}원으로 주재료비의 ${Math.round(top.cost / m.cost * 100)}%를 차지합니다.`],
      [`${m.n} 원가는 지난주보다 올랐나요?`, Math.abs(m.pct) <= 0.05 ? "1주 전 시세로 계산한 값과 같습니다." : `1주 전 시세로 계산한 ${won(Math.round(m.prev))}원보다 ${Math.abs(m.pct).toFixed(1)}% ${m.pct > 0 ? "올랐습니다" : "내렸습니다"}.`]
    ];
    return {
      faq, modified: d.date, ld,
      slug: "menus/" + dir(m.n), kind: "item", short: m.n + " 원가",
      title: `${m.n} 원가 (${D.short} 시세 기준)`,
      desc: esc(`${lead} ${m.ings.map((r) => r.name).join(", ")} 가격과 원가율, 여러 인분 필요량${R[m.n] ? ", 기본 조리법" : ""}을 함께 봅니다.`),
      foot,
      body: () => `<section class="hero">
    <span class="eyebrow">${dateK} 시세 기준 · ${esc(m.catName)}</span>
    <h1 class="mhead">${icon(m, "../../", true)}${esc(m.n)} 원가</h1>
    <p class="lede">${esc(lead)} 분량은 예시이니 가게 기준으로 고쳐 보세요.</p>
  </section>
  <section class="result" aria-live="polite">
    <span class="label">1인분 주재료비</span>
    <span class="big" id="cost">${won(Math.round(m.cost))}원</span>
    <span class="sub" id="chg">${Math.abs(m.diff) < 0.5 ? "1주 전 시세로 계산해도 같습니다" : `1주 전 시세라면 ${won(Math.round(m.prev))}원, 지금이 ${won(Math.abs(Math.round(m.diff)))}원 ${m.diff > 0 ? "더 듭니다" : "덜 듭니다"}`}</span>
  </section>
  <section class="card">
    <h2>재료와 1인분 분량</h2>
    <ul class="rows mrows">${m.ings.map((r, i) => {
      const href = r.manual ? "" : hrefOfItem(r.item), p = r.w1 ? (r.price - r.w1) / r.w1 * 100 : null;
      const info = r.manual
        ? `<small>${esc(r.unit)} 가격 · 직접 입력</small><label class="inputwrap sm mp"><input class="mny mprice" data-m="${i}" data-k="${esc(r.name + "|" + r.unit)}" type="text" inputmode="numeric" value="${won(r.price)}" aria-label="${esc(r.name)} ${esc(r.unit)} 구매 가격"><span class="unit">원</span></label>`
        : `<small>${esc(r.unit)} ${won(r.price)}원 · ${r.market}${p == null || Math.abs(p) <= 0.05 ? "" : ` · <span class="${cls(p)}">${sign(p)}</span>`}</small>`;
      return `
      <li><span class="k">${href ? `<a href="../../${href}">${esc(r.name)}</a>` : `<b>${esc(r.name)}</b>`} ${info}</span><span class="v"><label class="inputwrap sm"><input class="use" type="text" inputmode="decimal" value="${num(r.use)}" aria-label="${esc(r.name)} 1인분 사용량"><span class="unit">${esc(r.u)}</span></label><b data-c="${i}">${won(Math.round(r.cost))}원</b></span></li>`;
    }).join("")}
    </ul>${m.ings.some((r) => r.manual) ? `
    <p class="hint">"직접 입력" 재료는 시세 자료에 없어 예시 가격을 넣어 두었습니다. 실제 구매 가격으로 바꾸면 이 기기에 저장되어 같은 재료를 쓰는 다른 메뉴에도 적용됩니다.</p>` : ""}
    <div class="field"><label for="extra">양념·기타 재료비 (1인분)</label>
      <div class="inputwrap"><input id="extra" class="mny" type="text" inputmode="numeric" value="${won(m.x)}" autocomplete="off"><span class="unit">원</span></div>
      <p class="hint">${m.note ? `시세에 없는 재료(${esc(m.note)}${m.missing.length ? ", " + esc(m.missing.join(", ")) : ""})는 여기에 한꺼번에 넣으세요. ` : ""}예시 금액이니 가게 기준으로 바꾸세요.</p></div>
  </section>
  <section class="card">
    <h2>판매가와 원가율</h2>
    <div class="field"><label for="price">판매가</label>
      <div class="inputwrap"><input id="price" class="mny" type="text" inputmode="numeric" value="${m.p ? won(m.p) : ""}" placeholder="0" autocomplete="off"><span class="unit">원</span></div>
      <p class="hint">${m.p ? "예시 가격입니다. 실제 판매가로 바꾸세요." : "반찬처럼 따로 팔지 않는 메뉴는 비워 두어도 됩니다."}</p></div>
    <ul class="rows">
      <li><span class="k">1인분 재료비 <small>주재료 + 양념·기타</small></span><span class="v" id="total">${won(Math.round(total))}원</span></li>
      <li class="sum"><span class="k">원가율</span><span class="v" id="rate">${m.p ? (total / m.p * 100).toFixed(1) + "%" : "판매가를 넣으세요"}</span></li>
      <li><span class="k">한 그릇 팔고 남는 금액 <small>재료비만 뺀 금액</small></span><span class="v" id="left">${m.p ? won(Math.round(m.p - total)) + "원" : "-"}</span></li>
${[30, 35, 40].map((t) => `      <li><span class="k">원가율 ${t}%에 맞는 판매가</span><span class="v" id="t${t}">${won(Math.ceil(total / (t / 100) / 100) * 100)}원</span></li>`).join("\n")}
    </ul>
    <button type="button" class="btn" id="take">원가 계산기로 가져가서 고치기</button>
    <p class="hint" id="takenote">재료와 분량이 원가 계산기에 채워집니다. 거기서 재료를 더하거나 빼고 내 메뉴로 저장할 수 있습니다. 계산기에 작성 중이던 내용은 바뀝니다.</p>
  </section>
  <section class="card">
    <h2>여러 인분 준비할 때</h2>
    <div class="field"><label for="serv">준비할 양</label>
      <div class="inputwrap"><input id="serv" type="text" inputmode="numeric" value="50" autocomplete="off"><span class="unit">인분</span></div>
      <div class="chips">${[10, 30, 50, 100].map((s) => `<button type="button" data-serv="${s}">${s}인분</button>`).join("")}</div></div>
    <ul class="rows" id="bulk">${m.ings.map((r) => `
      <li><span class="k">${esc(r.name)}</span><span class="v">${amount(r.use * 50, r.u)} <small>${won(Math.round(r.cost * 50))}원</small></span></li>`).join("")}
      <li class="sum"><span class="k">50인분 재료비 <small>양념·기타 포함</small></span><span class="v">${won(Math.round(total * 50))}원</span></li>
    </ul>
    <p class="hint">손질 전 구매 중량 기준입니다. 다듬으면서 버리는 양은 재료마다 다르니 여유를 두고 주문하세요.</p>
  </section>
  ${rc ? `<section class="card" id="recipe">
    <h2>기본 조리법 <small class="mut">예시 · 약 ${rc.t}분</small></h2>
    <h3 class="mini">양념 분량</h3>
    <ul class="rows">${rc.s.map(([n, q, u], i) => `
      <li><span class="k">${esc(n)}</span><span class="v">${q ? `${num(q)}${u} <small data-s="${i}">50인분 ${amount(q * 50, u)}</small>` : "약간"}</span></li>`).join("")}
    </ul>
    <p class="hint">왼쪽은 1인분, 오른쪽 작은 글씨는 위 "준비할 양"에 넣은 인분 기준입니다. 주재료 분량은 위의 재료 목록을 따릅니다.</p>
    <h3 class="mini">조리 순서</h3>
    <ol class="steps">${rc.steps.map((t) => `<li>${esc(t)}</li>`).join("")}</ol>
    <p class="hint">특정 업소의 레시피가 아니라 일반적인 조리 순서를 정리한 예시입니다. 여러 인분을 한 번에 만들 때는 익히는 시간과 간을 조금씩 조절하세요.</p>
  </section>` : ""}
  <section class="card faq">
    <h2>자주 묻는 질문</h2>
    ${faq.map(([q, a]) => `<div><h3>${esc(q)}</h3><p>${esc(a)}</p></div>`).join("\n    ")}
  </section>
  <section class="card prose">
    <h2>이 숫자는 어떻게 나왔나요</h2>
    <ul>
      <li>재료 가격은 ${dateK} 조사된 전국 평균 가격입니다. 도매가격이 있으면 도매, 없으면 소매가격을 썼습니다. 축산물은 소비자가격 조사라서 식당 납품가보다 높게 나올 수 있습니다.</li>
      <li>분량은 성인 1인분을 가정한 예시이고 공식 기준이 아닙니다. 가게마다 다르니 숫자를 직접 고쳐서 보세요.</li>
      <li>절대 금액보다 변동을 보세요. 주재료인 ${esc(main.name)} 값이 움직이면 이 메뉴 원가가 얼마나 달라지는지 바로 확인할 수 있습니다.</li>
    </ul>
    <p><a href="../">메뉴 전체 보기</a> · <a href="../../prices/">오늘의 식자재 시세</a></p>
  </section>
  ${siblings.length ? `<section class="card">
    <h2>${esc(m.catName)} 다른 메뉴</h2>
    <div class="chips">${siblings.map((o) => `<a href="../${enc(o.n)}/">${esc(o.n)}</a>`).join("")}</div>
  </section>` : ""}
  <script>window.MENU = ${JSON.stringify({ n: m.n, l: m.ings.map((r) => [r.name, r.price, r.qty, r.use, r.label, r.w1, r.u, r.manual ? 1 : 0]), s: rc ? rc.s.map((x) => [x[1], x[2]]) : [] })};</script>`,
      rawScript: script
    };
  };

  const index = {
    modified: d.date,
    slug: "menus", kind: "info", short: "메뉴별 원가",
    title: `메뉴별 원가 (${D.short} 시세 기준)`,
    tile: `찌개, 볶음, 구이부터 급식 반찬과 후식까지 ${all.length}개 메뉴의 1인분 주재료비를 오늘 시세로 계산하고 1주 전과 비교합니다.`,
    desc: `${dateK} 식자재 시세로 계산한 ${all.length}개 메뉴의 1인분 주재료비. 제육볶음, 된장찌개, 삼겹살구이, 비빔밥 등 메뉴별 원가와 1주 전 대비 변동, 원가율을 확인하세요.`,
    foot,
    body: () => `<section class="hero">
    <span class="eyebrow">${dateK} 시세 기준 · 매일 갱신</span>
    <h1>메뉴별 원가</h1>
    <p class="lede">오늘 시세로 계산한 1인분 주재료비입니다. 메뉴를 누르면 원가율 계산과 기본 조리법을 볼 수 있습니다.</p>
    <div class="chips">${cats.map((c) => `<a href="#${c.id}">${esc(c.name)}</a>`).join("")}<a href="../menu-cost/">내 메뉴 직접 계산하기</a></div>
  </section>
  <section class="card">
    <div class="grid2">
      <div><h3 class="mini up">1주 전보다 원가가 오른 메뉴</h3>${moverList(ups, "", 5)}</div>
      <div><h3 class="mini down">1주 전보다 원가가 내린 메뉴</h3>${moverList(downs, "", 5)}</div>
    </div>
  </section>
${cats.map((c) => `  <section class="card" id="${c.id}">
    <h2>${esc(c.name)}</h2>
    <div class="tablewrap"><table>
      <thead><tr><th>메뉴</th><th>1인분 주재료비</th><th>1주 전 대비</th></tr></thead>
      <tbody>${c.menus.map((m) => `
        <tr><td class="pn"><div class="mcell">${icon(m, "../")}<div><a href="${enc(m.n)}/">${esc(m.n)}</a>${m.ings.some((r) => r.manual) ? " <small>예시가 포함</small>" : ""}<span>${esc(m.ings.slice(0, 3).map((r) => r.name).join(", "))}${m.ings.length > 3 ? " 등" : ""}</span></div></div></td><td class="em">${won(Math.round(m.cost))}</td><td class="${cls(m.pct)}">${sign(m.pct)}</td></tr>`).join("")}
      </tbody>
    </table></div>
  </section>`).join("\n")}
  <section class="card prose">
    <h2>기준과 읽는 법</h2>
    <ul>
      <li>김치, 두부, 면, 떡처럼 시세 자료에 없는 주재료는 예시 가격으로 계산했습니다. 메뉴 페이지에서 실제 구매 가격을 넣으면 그 기기에서는 그 가격으로 계산합니다. 이 표의 금액은 예시 가격 기준입니다.</li>
      <li>주재료비는 주재료 값만 더한 금액입니다. 양념이나 육수처럼 따로 계산하기 어려운 재료는 각 메뉴 페이지에서 "양념·기타"로 따로 넣습니다.</li>
      <li>분량은 성인 1인분을 가정한 예시이고 공식 기준이 아닙니다. 손질 전 구매 중량으로 계산합니다.</li>
      <li>가격은 전국 평균 조사가격입니다. 도매가격이 있으면 도매, 없으면 소매가격을 씁니다. 축산물은 소비자가격 조사라서 실제 납품가보다 높게 나올 수 있습니다.</li>
      <li>붉은색은 1주 전보다 원가가 오른 메뉴, 푸른색은 내린 메뉴입니다.</li>
    </ul>
    <p>우리 가게 메뉴를 직접 만들려면 <a href="../menu-cost/">메뉴 원가·마진 계산기</a>를 쓰세요.</p>
  </section>`
  };

  const home = `<section class="card">
    <h2>메뉴 원가 변동 <small class="mut">1인분 주재료비</small></h2>
    <div class="grid2">
      <div><h3 class="mini up">1주 전보다 오른 메뉴</h3>${moverList(ups, "menus/", 3)}</div>
      <div><h3 class="mini down">1주 전보다 내린 메뉴</h3>${moverList(downs, "menus/", 3)}</div>
    </div>
    <div class="chips"><a href="menus/">메뉴 ${all.length}개 전체 보기</a></div>
  </section>`;

  /* ---------- 발주 목록 ---------- */
  const ING = {}, keyOf = (r) => r.manual ? "m|" + r.name + "|" + r.unit : r.label;
  all.forEach((m) => m.ings.forEach((r) => { ING[keyOf(r)] = [r.name, r.u, r.price, r.qty, r.unit, r.manual ? r.name + "|" + r.unit : ""]; }));
  const orderData = { date: dateK, ing: ING, cats: cats.map((c) => [c.name, c.menus.map((m) => [m.n, m.ings.map((r) => [keyOf(r), r.use]), (R[m.n] ? R[m.n].s : []).filter((x) => x[1] > 0)])]) };
  const orderScript = `(function () {
  var D = window.ORDER, ING = D.ing, K = "order-v1", MENUS = {};
  D.cats.forEach(function (c) { c[1].forEach(function (m) { MENUS[m[0]] = m; }); });
  function $(id) { return document.getElementById(id); }
  function get(k, d) { try { return JSON.parse(localStorage.getItem(k) || "null") || d; } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function n(s) { return Number(String(s).replace(/[^0-9.]/g, "")) || 0; }
  function won(v) { return Math.round(v).toLocaleString("ko-KR") + "원"; }
  function q(v) { return (Math.round(v * 100) / 100).toLocaleString("ko-KR"); }
  function amt(v, u) { return u === "g" && v >= 1000 ? q(v / 1000) + "kg" : u === "ml" && v >= 1000 ? q(v / 1000) + "L" : u === "g" || u === "ml" ? q(Math.ceil(v)) + u : q(Math.ceil(v - 1e-9)) + u; }
  /* 직접 입력 재료는 이 기기에 저장한 가격을 쓴다 */
  var mp = get("menu-manual-v1", {});
  Object.keys(ING).forEach(function (k) { var r = ING[k]; if (r[5] && mp[r[5]] > 0) r[2] = mp[r[5]]; });
  /* 원가 계산기에 저장한 내 메뉴 */
  var mine = get("menus-v1", []), F = { kg: 1000, L: 1000 };
  mine.forEach(function (m, i) {
    var l = [];
    (m.l || []).forEach(function (r) {
      if (!(r[2] > 0) || !(r[3] > 0)) return;
      var pu = r[5] || "g", uu = r[6] || "g", base = pu === "kg" || pu === "g" ? "g" : pu === "L" || pu === "ml" ? "ml" : "개";
      var key = r[4] && ING[r[4]] ? r[4] : "my|" + r[0] + "|" + base;
      if (!ING[key]) ING[key] = [r[0], base, r[1], r[2] * (F[pu] || 1), "", ""];
      l.push([key, r[3] * (F[uu] || 1)]);
    });
    if (l.length) MENUS["my:" + i] = [(m.n || "이름 없는 메뉴") + " (내 메뉴)", l, []];
  });
  var st = get(K, null) || { rows: [["제육볶음", 50], ["된장찌개", 50]], extra: 10, sea: false };
  st.rows = (st.rows || []).filter(function (r) { return MENUS[r[0]]; });
  $("extra").value = st.extra; $("sea").checked = !!st.sea;
  var add = $("add");
  add.innerHTML = '<option value="">메뉴 추가하기</option>' +
    (Object.keys(MENUS).some(function (k) { return k.indexOf("my:") === 0; }) ? '<optgroup label="내 메뉴">' + Object.keys(MENUS).filter(function (k) { return k.indexOf("my:") === 0; }).map(function (k) { return '<option value="' + k + '">' + esc(MENUS[k][0]) + '</option>'; }).join("") + '</optgroup>' : '') +
    D.cats.map(function (c) { return '<optgroup label="' + esc(c[0]) + '">' + c[1].map(function (m) { return '<option value="' + esc(m[0]) + '">' + esc(m[0]) + '</option>'; }).join("") + '</optgroup>'; }).join("");
  var text = "";
  function drawRows() {
    $("chosen").innerHTML = st.rows.length ? st.rows.map(function (r, i) {
      return '<li><span class="k"><b>' + esc(MENUS[r[0]][0]) + '</b></span><span class="v"><label class="inputwrap sm"><input class="sv" data-i="' + i + '" type="text" inputmode="numeric" value="' + r[1] + '" aria-label="' + esc(MENUS[r[0]][0]) + ' 인분"><span class="unit">인분</span></label><button type="button" class="del" data-rm="' + i + '">빼기</button></span></li>';
    }).join("") : '<li><span class="k">아래에서 메뉴를 골라 담으세요.</span></li>';
  }
  function render() {
    st.extra = n($("extra").value); st.sea = $("sea").checked; set(K, st);
    var k = 1 + st.extra / 100, tot = {}, sea = {}, sum = 0, serv = 0;
    st.rows.forEach(function (r) {
      var m = MENUS[r[0]]; serv += r[1];
      m[1].forEach(function (x) { var t = tot[x[0]] || (tot[x[0]] = { a: 0, m: [] }); t.a += x[1] * r[1] * k; if (t.m.indexOf(m[0]) < 0) t.m.push(m[0]); });
      m[2].forEach(function (x) { var key = x[0] + "|" + x[2]; sea[key] = (sea[key] || 0) + x[1] * r[1]; });
    });
    var list = Object.keys(tot).map(function (key) { var g = ING[key], t = tot[key]; return { g: g, a: t.a, m: t.m, c: g[3] > 0 ? g[2] / g[3] * t.a : 0 }; }).sort(function (a, b) { return b.c - a.c; });
    list.forEach(function (x) { sum += x.c; });
    $("total").textContent = st.rows.length ? "약 " + won(sum) : "0원";
    $("sub").textContent = st.rows.length ? st.rows.length + "개 메뉴 · 모두 " + q(serv) + "인분 · " + D.date + " 시세 기준" + (st.extra ? " · 여유분 " + st.extra + "% 포함" : "") : "메뉴를 담으면 재료별 합계가 나옵니다";
    $("list").innerHTML = list.map(function (x) {
      var g = x.g, box = g[4] && (g[1] === "g" || g[1] === "ml" ? g[3] >= 1000 : g[3] > 1) && x.a >= g[3] * 0.5 ? g[4] + " 단위로 " + Math.ceil(x.a / g[3] - 1e-9) + "개 · " : "";
      return '<li><span class="k">' + esc(g[0]) + ' <small>' + esc(box + x.m.join(", ")) + '</small></span><span class="v">' + amt(x.a, g[1]) + ' <small>' + won(x.c) + '</small></span></li>';
    }).join("") + (list.length ? '<li class="sum"><span class="k">예상 재료비</span><span class="v">' + won(sum) + '</span></li>' : '');
    var sl = Object.keys(sea).map(function (key) { var p = key.split("|"); return [p[0], sea[key], p[1]]; }).sort(function (a, b) { return b[1] - a[1]; });
    $("seabox").hidden = !st.sea || !sl.length;
    $("sealist").innerHTML = sl.map(function (x) { return '<li><span class="k">' + esc(x[0]) + '</span><span class="v">' + amt(x[1], x[2]) + '</span></li>'; }).join("");
    var d = new Date();
    text = "[발주 목록] " + (d.getMonth() + 1) + "월 " + d.getDate() + "일\\n" +
      st.rows.map(function (r) { return MENUS[r[0]][0] + " " + r[1] + "인분"; }).join(", ") + "\\n\\n" +
      list.map(function (x) { return "- " + x.g[0] + " " + amt(x.a, x.g[1]); }).join("\\n") +
      (st.sea && sl.length ? "\\n\\n[양념]\\n" + sl.map(function (x) { return "- " + x[0] + " " + amt(x[1], x[2]); }).join("\\n") : "") +
      "\\n\\n예상 재료비 약 " + won(sum) + " (" + D.date + " 시세 기준" + (st.extra ? ", 여유분 " + st.extra + "% 포함" : "") + ")";
  }
  add.addEventListener("change", function () {
    if (!add.value) return;
    var hit = st.rows.filter(function (r) { return r[0] === add.value; })[0];
    if (!hit) st.rows.push([add.value, 30]);
    add.value = ""; drawRows(); render();
  });
  document.addEventListener("input", function (e) {
    var t = e.target;
    if (t.classList && t.classList.contains("sv")) { st.rows[Number(t.getAttribute("data-i"))][1] = Math.round(n(t.value)); }
    render();
  });
  document.addEventListener("change", render);
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t.getAttribute) return;
    var rm = t.getAttribute("data-rm");
    if (rm != null) { st.rows.splice(Number(rm), 1); drawRows(); render(); return; }
    function say(m) { $("said").textContent = m; }
    if (t.id === "copy") {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { say("목록을 복사했습니다. 카카오톡이나 문자에 붙여 넣으세요."); }, function () { say("복사하지 못했습니다."); });
      else say("이 브라우저에서는 복사할 수 없습니다. 인쇄를 이용해 주세요.");
    }
    if (t.id === "share") { navigator.share({ title: "발주 목록", text: text }).catch(function () {}); }
    if (t.id === "print") window.print();
    if (t.id === "clear") { st.rows = []; drawRows(); render(); }
  });
  if (!navigator.share) $("share").hidden = true;
  drawRows(); render();
})();`;
  const orderPage = {
    slug: "order-list", kind: "calc", short: "발주 목록 만들기", modified: d.date,
    title: "식자재 발주 목록 만들기 (메뉴별 인분 → 재료 합계)",
    tile: "내일 팔 메뉴와 인분을 넣으면 재료별 필요량과 예상 금액을 합쳐 발주 목록으로 만들어 줍니다.",
    desc: `메뉴와 인분 수를 넣으면 재료별 필요량을 합산하고 ${dateK} 시세로 예상 재료비를 계산하는 식자재 발주 목록 도구. 카카오톡으로 복사하거나 인쇄할 수 있습니다.`,
    foot,
    faq: [
      ["발주량은 어떻게 계산되나요?", "메뉴마다 1인분 분량에 인분 수를 곱하고, 여러 메뉴에 겹치는 재료는 합칩니다. 여유분을 넣으면 그 비율만큼 더합니다. 분량은 예시 기준이며 메뉴 페이지나 원가 계산기에 저장한 내 메뉴는 저장한 분량을 씁니다."],
      ["예상 금액은 실제 구매 금액과 같은가요?", "아닙니다. 전국 평균 조사가격으로 계산한 참고 금액입니다. 실제 금액은 거래처, 등급, 구매 단위에 따라 다릅니다."]
    ],
    body: () => `<section class="hero noprint">
    <span class="eyebrow">${dateK} 시세 기준</span>
    <h1>발주 목록 만들기</h1>
    <p class="lede">팔 메뉴와 인분을 넣으면 재료별 필요량을 합쳐 줍니다. 목록은 이 기기에 저장되어 다음에 열어도 남아 있습니다.</p>
  </section>
  <section class="card noprint">
    <h2>메뉴와 인분</h2>
    <ul class="rows mrows" id="chosen"></ul>
    <div class="field"><label for="add">메뉴 담기</label>
      <div class="inputwrap"><select id="add" style="flex:1;font:inherit;font-size:17px;font-weight:700;border:0;background:transparent;color:inherit;padding:13px 0"></select></div>
      <p class="hint">원가 계산기에 저장한 메뉴가 있으면 "내 메뉴"로 함께 나옵니다.</p></div>
    <div class="field"><label for="extra">여유분</label>
      <div class="inputwrap"><input id="extra" type="text" inputmode="numeric" value="10" autocomplete="off"><span class="unit">%</span></div>
      <p class="hint">다듬으며 버리는 양과 예비분입니다. 필요 없으면 0으로 두세요.</p></div>
    <label class="check"><input type="checkbox" id="sea"> 양념 분량도 함께 보기</label>
    <button type="button" class="del" id="clear">모두 비우기</button>
  </section>
  <section class="result" aria-live="polite">
    <span class="label">예상 재료비</span>
    <span class="big" id="total">0원</span>
    <span class="sub" id="sub"></span>
  </section>
  <section class="card">
    <h2>재료별 발주량</h2>
    <ul class="rows" id="list"></ul>
    <div id="seabox" hidden>
      <h3 class="mini">양념</h3>
      <ul class="rows" id="sealist"></ul>
    </div>
    <div class="btnrow noprint">
      <button type="button" class="btn" id="copy">목록 복사</button>
      <button type="button" class="btn ghost" id="share">공유</button>
      <button type="button" class="btn ghost" id="print">인쇄</button>
    </div>
    <p class="hint noprint" id="said" aria-live="polite">"목록 복사"를 누르면 카카오톡이나 문자에 붙여 넣을 수 있는 글로 복사됩니다.</p>
  </section>
  <section class="card prose noprint">
    <h2>기준</h2>
    <ul>
      <li>분량은 손질 전 구매 중량 기준의 예시입니다. 가게 분량이 다르면 <a href="../menu-cost/">원가 계산기</a>에서 내 메뉴로 저장한 뒤 여기서 "내 메뉴"를 고르세요.</li>
      <li>"15kg 단위로 2개"는 시세 조사 단위(상자, 망)로 나눴을 때의 개수입니다. 실제 거래 단위와 다를 수 있습니다.</li>
      <li>금액은 전국 평균 조사가격으로 계산한 참고 값입니다. 양념은 금액에 포함하지 않습니다.</li>
    </ul>
  </section>
  <script>window.ORDER = ${JSON.stringify(orderData)};</script>`,
    rawScript: orderScript
  };

  /* ---------- 식단표 만들기 ---------- */
  /* 하루 한 끼의 재료비. 일품(밥·면) 요리를 고른 날은 일품 + 부찬 둘 + 김치, 그 밖은 밥 + 국 + 주찬 + 부찬 둘 + 김치 */
  function mealCost(D, o, x) {
    var c = function (k) { return D.m[k] ? D.m[k][0] : 0; };
    var sides = (c(x.s1) + c(x.s2)) * o.r2 / 100 + o.kim + (o.ds && x.ds ? c(x.ds) : 0);
    return D.m[x.main] && D.m[x.main][1] === "sp" ? c(x.main) + sides : D.rice + (c(x.soup) + c(x.main)) * o.r1 / 100 + sides;
  }
  /* 식단 자동 구성: 한 주 안에서 국과 주찬이 겹치지 않게 고르고, 1식 평균이 목표 금액에 가까워지도록 주찬과 국을 바꿔 맞춘다 */
  function mealGen(D, o, rnd) {
    function sh(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    var by = { soup: [], main: [], side: [], sp: [], ds: [] };
    Object.keys(D.m).forEach(function (k) { by[D.m[k][1]].push(k); });
    function c(k) { return D.m[k][0]; }
    var dss = sh(by.ds);
    var soups = sh(by.soup), mains = sh(by.main), sps = sh(by.sp), sides = sh(by.side), plan = [], spDay = o.sp && sps.length ? Math.floor(rnd() * o.days) : -1;
    for (var i = 0; i < o.days; i++) plan.push({ soup: soups[i % soups.length], main: i === spDay ? sps[0] : mains[i % mains.length], s1: sides[(2 * i) % sides.length], s2: sides[(2 * i + 1) % sides.length], ds: dss.length ? dss[i % dss.length] : "" });
    function avg() { var t = 0; plan.forEach(function (x) { t += mealCost(D, o, x); }); return t / plan.length; }
    function swap(slot, pool, cheaper) {
      var used = plan.map(function (x) { return x[slot]; }), days = plan.filter(function (x) { return D.m[x.main][1] !== "sp"; });
      if (!days.length) return false;
      days.sort(function (a, b) { return cheaper ? c(b[slot]) - c(a[slot]) : c(a[slot]) - c(b[slot]); });
      var day = days[0], cand = pool.filter(function (k) { return used.indexOf(k) < 0 && (cheaper ? c(k) < c(day[slot]) : c(k) > c(day[slot])); });
      if (!cand.length) return false;
      day[slot] = cand[Math.floor(rnd() * cand.length)]; return true;
    }
    for (var n = 0; n < 80; n++) {
      var a = avg();
      if (a > o.target * 1.03) { if (!swap("main", by.main, true) && !swap("soup", by.soup, true)) break; }
      else if (a < o.target * 0.93) { if (!swap("main", by.main, false) && !swap("soup", by.soup, false)) break; }
      else break;
    }
    return plan;
  }
  const SOUP_NOT = ["닭볶음탕", "굴국밥"], SIDE_MORE = ["계란찜", "잡채"], SP_MORE = ["굴국밥", "떡국", "만둣국"], SKIP = ["공깃밥", "떡볶이", "김밥", "후라이드치킨"];
  const roleOf = (m) => SKIP.includes(m.n) ? null : m.cat === "dessert" ? "ds" : SIDE_MORE.includes(m.n) || m.cat === "side" ? "side" : SP_MORE.includes(m.n) || m.cat === "rice" || m.cat === "noodle" ? "sp"
    : m.cat === "stew" && !SOUP_NOT.includes(m.n) ? "soup" : ["stew", "stirfry", "grill", "braise", "fry"].includes(m.cat) ? "main" : null;
  const riceMenu = all.find((m) => m.n === "공깃밥");
  const mealData = { date: dateK, rice: riceMenu ? Math.round(riceMenu.cost) : 300, m: {} };
  all.forEach((m) => { const r = roleOf(m); if (r) mealData.m[m.n] = [Math.round(m.cost + m.x), r]; });
  const mealOpt = { days: 5, target: 4500, r1: 70, r2: 50, kim: 300, sp: true, ds: false };
  /* 검색엔진과 AI가 읽을 수 있도록 이번 주 예시 식단을 페이지에 미리 적어 둔다. 주마다 같은 결과가 나오게 날짜로 난수를 고정한다 */
  const seedRnd = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const wk = (() => { const [y, mo, dd] = d.date.split("-").map(Number); const t = new Date(Date.UTC(y, mo - 1, dd)); const day = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - day); return t; })();
  const sample = mealGen(mealData, mealOpt, seedRnd(wk.getTime() / 86400000));
  const sampleAvg = sample.reduce((s, x) => s + mealCost(mealData, mealOpt, x), 0) / sample.length;
  const DAYS = ["월", "화", "수", "목", "금", "토", "일"];
  const wkLabel = `${wk.getUTCMonth() + 1}월 ${wk.getUTCDate()}일 주`;
  const isSp = (k) => mealData.m[k][1] === "sp";
  const mealScript = `(function () {
  var D = window.MEAL, K = "meal-v1", DAYS = ["월", "화", "수", "목", "금", "토", "일"];
  ${mealCost.toString()}
  ${mealGen.toString()}
  function $(id) { return document.getElementById(id); }
  function n(s) { return Number(String(s).replace(/[^0-9.]/g, "")) || 0; }
  function won(v) { return Math.round(v).toLocaleString("ko-KR") + "원"; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function get() { try { return JSON.parse(localStorage.getItem(K) || "null"); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(K, JSON.stringify(v)); } catch (e) {} }
  var by = { soup: [], main: [], side: [], sp: [], ds: [] };
  Object.keys(D.m).forEach(function (k) { by[D.m[k][1]].push(k); });
  Object.keys(by).forEach(function (r) { by[r].sort(function (a, b) { return a < b ? -1 : 1; }); });
  var st = get();
  if (!st || !st.plan || st.plan.some(function (x) { return !D.m[x.soup] || !D.m[x.main] || !D.m[x.s1] || !D.m[x.s2]; })) st = null;
  function opts() { return { days: Number($("days").value) || 5, target: n($("target").value), r1: n($("r1").value), r2: n($("r2").value), kim: n($("kim").value), sp: $("sp").checked, ds: $("ds").checked }; }
  if (st) { $("people").value = st.people; $("days").value = st.o.days; $("target").value = st.o.target.toLocaleString("ko-KR"); $("r1").value = st.o.r1; $("r2").value = st.o.r2; $("kim").value = st.o.kim.toLocaleString("ko-KR"); $("sp").checked = !!st.o.sp; $("ds").checked = !!st.o.ds; }
  else st = { people: n($("people").value), o: opts(), plan: D.sample };
  function sel(i, slot, list, groups) {
    var cur = st.plan[i][slot];
    function o(k) { return '<option value="' + esc(k) + '"' + (k === cur ? ' selected' : '') + '>' + esc(k.replace("후식 ", "")) + ' · ' + won(D.m[k][0]) + '</option>'; }
    return '<select class="msel" data-i="' + i + '" data-s="' + slot + '" aria-label="' + DAYS[i] + '요일 ' + ({ soup: "국", main: "주찬", s1: "부찬 1", s2: "부찬 2", ds: "후식" })[slot] + '">' +
      (groups ? groups.map(function (g) { return '<optgroup label="' + g[0] + '">' + g[1].map(o).join("") + '</optgroup>'; }).join("") : list.map(o).join("")) + '</select>';
  }
  function draw() {
    st.o = opts();
    if (st.o.ds && by.ds.length) st.plan.forEach(function (x, i) { if (!D.m[x.ds]) x.ds = by.ds[Math.floor(Math.random() * by.ds.length)]; });
    $("plan").innerHTML = st.plan.map(function (x, i) {
      var sp = D.m[x.main][1] === "sp";
      return '<div class="mday"><h3>' + DAYS[i] + '요일 <small data-c="' + i + '"></small></h3>' +
        '<label><span>주찬</span>' + sel(i, "main", null, [["주찬", by.main], ["일품 (밥·면)", by.sp]]) + '</label>' +
        (sp ? '<p class="hint">일품 요리를 고른 날은 밥과 국을 따로 넣지 않습니다.</p>' : '<label><span>국</span>' + sel(i, "soup", by.soup) + '</label>') +
        '<label><span>부찬 1</span>' + sel(i, "s1", by.side) + '</label><label><span>부찬 2</span>' + sel(i, "s2", by.side) + '</label>' +
        (st.o.ds && by.ds.length ? '<label><span>후식</span>' + sel(i, "ds", by.ds) + '</label>' : '') + '</div>';
    }).join("");
  }
  var text = "";
  function render() {
    st.people = n($("people").value); st.o = opts(); set(st);
    var o = st.o, tot = 0, lines = [];
    st.plan.forEach(function (x, i) {
      var c = mealCost(D, o, x), sp = D.m[x.main][1] === "sp"; tot += c;
      var el = document.querySelector('[data-c="' + i + '"]'); if (el) el.textContent = "1식 " + won(c);
      lines.push(DAYS[i] + ": " + (sp ? x.main : "밥, " + x.soup + ", " + x.main) + ", " + x.s1 + ", " + x.s2 + ", 김치" + (o.ds && x.ds ? ", " + x.ds.replace("후식 ", "") : "") + " (" + won(c) + ")");
    });
    var avg = tot / st.plan.length, week = tot * st.people, gap = avg - o.target;
    $("avg").textContent = won(avg);
    $("sub").textContent = (o.target > 0 ? (Math.abs(gap) < o.target * 0.03 ? "목표 " + won(o.target) + "에 맞습니다" : "목표 " + won(o.target) + "보다 " + won(Math.abs(gap)) + (gap > 0 ? " 높습니다" : " 낮습니다")) + " · " : "") + st.people.toLocaleString("ko-KR") + "명 " + st.plan.length + "일 재료비 약 " + won(week);
    $("box").className = o.target > 0 && gap > o.target * 0.03 ? "result minus" : "result";
    text = "[주간 식단표] " + D.date + " 시세 기준\\n" + lines.join("\\n") + "\\n\\n1식 평균 재료비 " + won(avg) + " · " + st.people + "명 " + st.plan.length + "일 약 " + won(week);
  }
  function make() { st.o = opts(); st.plan = mealGen(D, st.o, Math.random); draw(); render(); }
  $("make").addEventListener("click", function () { make(); $("said").textContent = "식단을 새로 짰습니다. 마음에 들지 않는 칸은 직접 바꾸세요."; });
  document.addEventListener("change", function (e) {
    var t = e.target;
    if (t.classList && t.classList.contains("msel")) { var i = Number(t.getAttribute("data-i")), s = t.getAttribute("data-s"); st.plan[i][s] = t.value; if (s === "main") draw(); render(); return; }
    if (t.id === "days") { make(); return; }
    if (t.id === "ds") { draw(); render(); return; }
    render();
  });
  document.addEventListener("input", function (e) {
    var t = e.target;
    if (t.classList && t.classList.contains("mny")) { var raw = String(t.value).replace(/[^0-9]/g, ""); t.value = raw === "" ? "" : Number(raw).toLocaleString("ko-KR"); }
    if (t.tagName === "INPUT") render();
  });
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t.id) return;
    function say(m) { $("said").textContent = m; }
    if (t.id === "copy") {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { say("식단표를 복사했습니다. 카카오톡이나 문자에 붙여 넣으세요."); }, function () { say("복사하지 못했습니다."); });
      else say("이 브라우저에서는 복사할 수 없습니다. 인쇄를 이용해 주세요.");
    }
    if (t.id === "print") window.print();
    if (t.id === "toorder") {
      var o = st.o, m = {};
      function add(k, v) { m[k] = (m[k] || 0) + v; }
      st.plan.forEach(function (x) {
        var sp = D.m[x.main][1] === "sp";
        if (sp) add(x.main, st.people); else { add("공깃밥", st.people); add(x.soup, st.people * o.r1 / 100); add(x.main, st.people * o.r1 / 100); }
        add(x.s1, st.people * o.r2 / 100); add(x.s2, st.people * o.r2 / 100);
        if (o.ds && x.ds) add(x.ds, st.people);
      });
      try { localStorage.setItem("order-v1", JSON.stringify({ rows: Object.keys(m).map(function (k) { return [k, Math.round(m[k])]; }), extra: 10, sea: false })); location.href = "../order-list/"; }
      catch (err) { say("이 브라우저에서는 저장할 수 없어 보내지 못했습니다."); }
    }
  });
  draw(); render();
})();`;
  const mealPage = {
    slug: "meal-plan", kind: "calc", short: "식단표 만들기", modified: d.date,
    title: "주간 식단표 만들기: 1식 원가까지 자동 계산 (구내식당·급식·백반)",
    tile: "국, 주찬, 부찬을 골라 일주일 식단표를 자동으로 짜고 1식 재료비와 주간 재료비를 오늘 시세로 계산합니다.",
    desc: `일주일 식단표를 자동으로 짜 주고 1식 재료비를 ${dateK} 식자재 시세로 계산하는 무료 도구. 구내식당, 단체급식, 백반집, 함바식당의 주간 식단 구성과 식단 원가 계산에 쓸 수 있습니다.`,
    foot: `자료: ${esc(d.source || "한국농수산식품유통공사 KAMIS 농산물유통정보")}의 전국 평균 조사가격. 분량과 금액은 예시이며 영양 기준을 반영한 식단이 아닙니다.`,
    faq: [
      ["일주일 식단표를 자동으로 짜 주는 무료 도구가 있나요?", `매일원가의 식단표 만들기는 국, 주찬, 부찬 두 가지, 김치로 이루어진 한 끼 식단을 5~7일 치 자동으로 구성합니다. 한 주 안에서 국과 주찬이 겹치지 않게 고르고, 넣은 1식 목표 재료비에 가깝게 맞춥니다. 회원가입 없이 무료로 쓸 수 있습니다.`],
      ["식단표의 1식 원가는 어떻게 계산되나요?", `메뉴마다 1인분 재료 분량에 ${dateK} 조사된 식자재 시세를 곱해 재료비를 구하고, 밥과 국, 주찬, 부찬, 김치를 더합니다. 급식은 단품보다 적게 담으므로 국과 주찬은 단품의 70%, 부찬은 50% 분량으로 계산하며 이 비율은 바꿀 수 있습니다. 시세가 바뀌면 원가도 매일 다시 계산됩니다.`],
      ["이번 주 예시 식단의 1식 재료비는 얼마인가요?", `${wkLabel} 예시 식단(5일)의 1식 평균 재료비는 약 ${won(Math.round(sampleAvg))}원입니다. 100명이 5일 먹는 기준으로 주간 재료비는 약 ${won(Math.round(sampleAvg * 500 / 10000))}만원입니다. 축산물은 소비자가격 기준이라 실제 납품가로 계산하면 더 낮게 나올 수 있습니다.`],
      ["영양 기준에 맞춘 식단인가요?", "아닙니다. 재료비와 메뉴 겹침만 고려한 구성입니다. 학교, 병원, 어린이집처럼 영양 기준을 지켜야 하는 급식은 영양사가 작성한 식단을 따라야 하며, 이 도구는 원가를 가늠하는 참고용으로 쓰세요."],
      ["만든 식단표로 발주량도 계산할 수 있나요?", "네. '발주 목록으로 보내기'를 누르면 식단에 들어간 메뉴와 인원수가 발주 목록으로 넘어가 재료별 필요량과 예상 금액이 합산됩니다."]
    ],
    body: () => `<section class="hero noprint">
    <span class="eyebrow">${dateK} 시세 기준</span>
    <h1>주간 식단표 만들기</h1>
    <p class="lede">일주일 식단을 자동으로 짜고 1식 재료비를 오늘 시세로 계산합니다. 구내식당, 단체급식, 백반집, 함바식당에서 식단과 원가를 함께 잡을 때 쓰세요.</p>
  </section>
  <section class="card noprint">
    <h2>조건</h2>
    <div class="grid2">
      <div class="field"><label for="people">식수 (인원)</label><div class="inputwrap"><input id="people" class="mny" type="text" inputmode="numeric" value="100" autocomplete="off"><span class="unit">명</span></div></div>
      <div class="field"><label for="days">제공 일수</label><div class="inputwrap"><select id="days" style="flex:1;font:inherit;font-size:18px;font-weight:700;border:0;background:transparent;color:inherit;padding:13px 0"><option value="5" selected>주 5일 (월~금)</option><option value="6">주 6일 (월~토)</option><option value="7">주 7일</option></select></div></div>
    </div>
    <div class="field"><label for="target">1식 목표 재료비</label><div class="inputwrap"><input id="target" class="mny" type="text" inputmode="numeric" value="4,500" autocomplete="off"><span class="unit">원</span></div>
      <p class="hint">이 금액에 가깝게 메뉴를 고릅니다. 식대에서 인건비와 관리비를 뺀, 재료에 쓸 수 있는 금액을 넣으세요.</p></div>
    <div class="grid2">
      <div class="field"><label for="r1">국·주찬 분량</label><div class="inputwrap"><input id="r1" type="text" inputmode="numeric" value="70" autocomplete="off"><span class="unit">%</span></div></div>
      <div class="field"><label for="r2">부찬 분량</label><div class="inputwrap"><input id="r2" type="text" inputmode="numeric" value="50" autocomplete="off"><span class="unit">%</span></div></div>
    </div>
    <p class="hint">단품 메뉴 1인분을 100%로 본 비율입니다. 여러 반찬을 함께 내는 급식은 단품보다 적게 담으므로 기본값을 낮게 두었습니다.</p>
    <div class="field"><label for="kim">김치·기본찬 (1식)</label><div class="inputwrap"><input id="kim" class="mny" type="text" inputmode="numeric" value="300" autocomplete="off"><span class="unit">원</span></div></div>
    <label class="check"><input type="checkbox" id="sp" checked> 주 1회 일품 요리 넣기 (비빔밥, 카레, 면 등)</label>
    <label class="check"><input type="checkbox" id="ds"> 후식 넣기 (과일, 요구르트, 떡 등)</label>
    <div class="btnrow">
      <button type="button" class="btn" id="make">식단 새로 짜기</button>
      <a class="btn ghost" href="month/">한 달 식단표 (달력) →</a>
    </div>
    <p class="hint" id="said" aria-live="polite">아래는 이번 주 예시입니다. "식단 새로 짜기"를 누르면 조건에 맞춰 다시 구성합니다.</p>
  </section>
  <section class="result" id="box" aria-live="polite">
    <span class="label">1식 평균 재료비</span>
    <span class="big" id="avg">${won(Math.round(sampleAvg))}원</span>
    <span class="sub" id="sub">100명 5일 재료비 약 ${won(Math.round(sampleAvg * 500))}원</span>
  </section>
  <section class="card">
    <h2>식단표</h2>
    <div id="plan" class="mplan">${sample.map((x, i) => `<div class="mday"><h3>${DAYS[i]}요일 <small>1식 ${won(Math.round(mealCost(mealData, mealOpt, x)))}원</small></h3><p>${isSp(x.main) ? esc(x.main) : `밥, ${esc(x.soup)}, ${esc(x.main)}`}, ${esc(x.s1)}, ${esc(x.s2)}, 김치</p></div>`).join("")}</div>
    <div class="btnrow noprint">
      <button type="button" class="btn" id="toorder">발주 목록으로 보내기</button>
      <button type="button" class="btn ghost" id="copy">식단표 복사</button>
      <button type="button" class="btn ghost" id="print">인쇄</button>
    </div>
    <p class="hint noprint">메뉴 옆 금액은 단품 1인분 재료비(양념 포함)입니다. 칸마다 다른 메뉴로 바꿀 수 있고, 바꾼 식단은 이 기기에 저장됩니다.</p>
  </section>
  <section class="card prose">
    <h2>${wkLabel} 예시 식단표와 1식 원가</h2>
    <p>${dateK} 조사된 식자재 시세로 계산한 주 5일 예시입니다. 1식 평균 재료비는 약 <b>${won(Math.round(sampleAvg))}원</b>이고, 100명 기준 주간 재료비는 약 ${won(Math.round(sampleAvg * 500 / 10000))}만원입니다.</p>
    <div class="tablewrap"><table>
      <thead><tr><th>요일</th><th>식단</th><th>1식 재료비</th></tr></thead>
      <tbody>${sample.map((x, i) => `
        <tr><td>${DAYS[i]}</td><td class="pn">${isSp(x.main) ? `<a href="../menus/${enc(x.main)}/">${esc(x.main)}</a>` : `밥 · <a href="../menus/${enc(x.soup)}/">${esc(x.soup)}</a> · <a href="../menus/${enc(x.main)}/">${esc(x.main)}</a>`}<span>${esc(x.s1)}, ${esc(x.s2)}, 김치</span></td><td class="em">${won(Math.round(mealCost(mealData, mealOpt, x)))}</td></tr>`).join("")}
      </tbody>
    </table></div>
    <p class="hint">국·주찬은 단품의 70%, 부찬은 50% 분량, 김치·기본찬 300원으로 계산했습니다. 예시 식단은 매주 바뀌고 금액은 시세에 따라 매일 다시 계산됩니다.</p>
  </section>
  <section class="card prose noprint">
    <h2>어떻게 짜고 계산하나요</h2>
    <ul>
      <li><b>구성</b>: 한 끼를 밥, 국, 주찬, 부찬 두 가지, 김치로 봅니다. 일품 요리(비빔밥, 면)를 고른 날은 일품과 부찬, 김치로 구성합니다.</li>
      <li><b>겹침 방지</b>: 한 주 안에서 국과 주찬이 겹치지 않게 고릅니다. 국 ${Object.values(mealData.m).filter((v) => v[1] === "soup").length}가지, 주찬 ${Object.values(mealData.m).filter((v) => v[1] === "main").length}가지, 부찬 ${Object.values(mealData.m).filter((v) => v[1] === "side").length}가지, 일품 ${Object.values(mealData.m).filter((v) => v[1] === "sp").length}가지, 후식 ${Object.values(mealData.m).filter((v) => v[1] === "ds").length}가지 가운데 고릅니다.</li>
      <li><b>목표 금액 맞추기</b>: 1식 평균이 목표보다 높으면 비싼 주찬과 국을 더 싼 것으로, 낮으면 반대로 바꿉니다.</li>
      <li><b>원가</b>: 메뉴별 1인분 재료 분량에 오늘 시세를 곱합니다. 축산물은 소비자가격 조사라서 식당 납품가보다 높게 나올 수 있습니다. 메뉴별 재료와 분량은 <a href="../menus/">메뉴별 원가</a>에서 볼 수 있습니다.</li>
      <li><b>영양</b>: 열량이나 영양소 기준은 반영하지 않습니다. 영양 기준이 필요한 급식은 영양사의 식단을 따르세요.</li>
    </ul>
    <p>한 달 치를 달력으로 보려면 <a href="month/">${mLabel} 월간 식단표</a>를 쓰세요.</p>
    <p>식단 짜는 요령은 <a href="../guides/${enc("식단표-짜는-법")}/">식단표 짜는 법과 1식 재료비 잡기</a> 글에 정리했습니다.</p>
  </section>
  <script>window.MEAL = ${JSON.stringify(Object.assign({}, mealData, { sample }))};</script>`,
    rawScript: mealScript
  };

  /* ---------- 월간 식단표 (달력) ---------- */
  /* 한 달 치 자동 구성. slots는 배식하는 날의 주 번호 목록. 국·주찬·부찬을 차례로 돌려 가까운 날에 겹치지 않게 하고, 월 평균을 목표 금액에 맞춘다 */
  function monthGen(D, o, slots, rnd) {
    function sh(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    var by = { soup: [], main: [], side: [], sp: [], ds: [] };
    Object.keys(D.m).forEach(function (k) { by[D.m[k][1]].push(k); });
    function c(k) { return D.m[k][0]; }
    var soups = sh(by.soup), mains = sh(by.main), sps = sh(by.sp), sides = sh(by.side), dss = sh(by.ds), plan = [], spAt = {}, weeks = {};
    slots.forEach(function (w, i) { (weeks[w] = weeks[w] || []).push(i); });
    if (o.sp && sps.length) Object.keys(weeks).forEach(function (w) { var l = weeks[w]; if (l.length >= 3) spAt[l[Math.floor(rnd() * l.length)]] = 1; });
    var mi = 0, si = 0;
    slots.forEach(function (w, i) {
      plan.push({ soup: soups[i % soups.length], main: spAt[i] ? sps[si++ % sps.length] : mains[mi++ % mains.length], s1: sides[(2 * i) % sides.length], s2: sides[(2 * i + 1) % sides.length], ds: dss.length ? dss[i % dss.length] : "" });
    });
    function avg() { var t = 0; plan.forEach(function (x) { t += mealCost(D, o, x); }); return plan.length ? t / plan.length : 0; }
    function swap(slot, pool, cheaper) {
      var idx = []; plan.forEach(function (x, i) { if (D.m[x.main][1] !== "sp") idx.push(i); });
      if (!idx.length) return false;
      idx.sort(function (a, b) { return cheaper ? c(plan[b][slot]) - c(plan[a][slot]) : c(plan[a][slot]) - c(plan[b][slot]); });
      for (var n = 0; n < Math.min(4, idx.length); n++) {
        var i = idx[n], near = [];
        for (var j = Math.max(0, i - 5); j <= Math.min(plan.length - 1, i + 5); j++) near.push(plan[j][slot]);
        var cand = pool.filter(function (k) { return near.indexOf(k) < 0 && (cheaper ? c(k) < c(plan[i][slot]) : c(k) > c(plan[i][slot])); });
        if (cand.length) { plan[i][slot] = cand[Math.floor(rnd() * cand.length)]; return true; }
      }
      return false;
    }
    for (var n = 0; n < 300; n++) {
      var a = avg();
      if (a > o.target * 1.02) { if (!swap("main", by.main, true) && !swap("soup", by.soup, true)) break; }
      else if (a < o.target * 0.95) { if (!swap("main", by.main, false) && !swap("soup", by.soup, false)) break; }
      else break;
    }
    return plan;
  }
  /* 달력 틀: 월요일부터 시작하는 주 단위 날짜 배열 (빈 칸은 0) */
  function monthGrid(y, m) {
    var first = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7, last = new Date(Date.UTC(y, m, 0)).getUTCDate(), rows = [], row = [];
    for (var i = 0; i < first; i++) row.push(0);
    for (var dd = 1; dd <= last; dd++) { row.push(dd); if (row.length === 7) { rows.push(row); row = []; } }
    if (row.length) { while (row.length < 7) row.push(0); rows.push(row); }
    return rows;
  }
  /* 이 달에 배식하는 날짜와 주 번호 */
  function monthSlots(grid, days, off) {
    var dates = [], weeks = [];
    grid.forEach(function (row, w) { row.forEach(function (dd, col) { if (dd && col < days && off.indexOf(dd) < 0) { dates.push(dd); weeks.push(w); } }); });
    return { dates: dates, weeks: weeks };
  }
  const mBase = (() => { const [y, mo, dd] = d.date.split("-").map(Number); const t = new Date(Date.UTC(y, mo - 1, dd + 10)); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1 }; })();
  const mGrid = monthGrid(mBase.y, mBase.m), mSl = monthSlots(mGrid, 5, []);
  const mPlan = monthGen(mealData, mealOpt, mSl.weeks, seedRnd(mBase.y * 12 + mBase.m));
  const mByDate = {}; mSl.dates.forEach((dd, i) => { mByDate[dd] = mPlan[i]; });
  const mAvg = mPlan.reduce((s, x) => s + mealCost(mealData, mealOpt, x), 0) / mPlan.length;
  const mLabel = `${mBase.y}년 ${mBase.m}월`;
  const cellHtml = (x, o) => { const sp = isSp(x.main); return `<b>${esc(x.main)}</b>${sp ? "" : `<span>${esc(x.soup)}</span>`}<span>${esc(x.s1)}</span><span>${esc(x.s2)}</span><i>${won(Math.round(mealCost(mealData, o, x)))}원</i>`; };
  const monthScript = `(function () {
  var D = window.MEAL, B = window.MONTH, K = "meal-month-v1", DAYS = ["월", "화", "수", "목", "금", "토", "일"];
  ${mealCost.toString()}
  ${monthGen.toString()}
  ${monthGrid.toString()}
  ${monthSlots.toString()}
  function $(id) { return document.getElementById(id); }
  function n(s) { return Number(String(s).replace(/[^0-9.]/g, "")) || 0; }
  function won(v) { return Math.round(v).toLocaleString("ko-KR") + "원"; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function nm(k) { return String(k).replace("후식 ", ""); }
  function get() { try { return JSON.parse(localStorage.getItem(K) || "null"); } catch (e) { return null; } }
  function save() { try { localStorage.setItem(K, JSON.stringify(st)); } catch (e) {} }
  var by = { soup: [], main: [], side: [], sp: [], ds: [] };
  Object.keys(D.m).forEach(function (k) { by[D.m[k][1]].push(k); });
  Object.keys(by).forEach(function (r) { by[r].sort(function (a, b) { return a < b ? -1 : 1; }); });
  /* 고를 수 있는 달: 기준 달부터 석 달 */
  var months = [0, 1, 2].map(function (i) { var t = new Date(Date.UTC(B.y, B.m - 1 + i, 1)); return [t.getUTCFullYear(), t.getUTCMonth() + 1]; });
  $("ym").innerHTML = months.map(function (v) { return '<option value="' + v[0] + '-' + v[1] + '">' + v[0] + '년 ' + v[1] + '월</option>'; }).join("");
  function opts() { return { days: Number($("days").value) || 5, target: n($("target").value), r1: n($("r1").value), r2: n($("r2").value), kim: n($("kim").value), sp: $("sp").checked, ds: $("ds").checked }; }
  function ok(x) { return x && D.m[x.soup] && D.m[x.main] && D.m[x.s1] && D.m[x.s2]; }
  var st = get();
  if (st && st.plan && Object.keys(st.plan).every(function (k) { return ok(st.plan[k]); }) && months.some(function (v) { return v[0] + "-" + v[1] === st.ym; })) {
    $("ym").value = st.ym; $("people").value = st.people; $("days").value = st.o.days; $("target").value = st.o.target.toLocaleString("ko-KR"); $("r1").value = st.o.r1; $("r2").value = st.o.r2; $("kim").value = st.o.kim.toLocaleString("ko-KR"); $("sp").checked = !!st.o.sp; $("ds").checked = !!st.o.ds;
  } else { st = { ym: B.y + "-" + B.m, people: n($("people").value), o: opts(), off: [], plan: B.plan }; }
  var sel = 0, text = "";
  function ym() { var p = st.ym.split("-"); return [Number(p[0]), Number(p[1])]; }
  function make() {
    var v = ym(), g = monthGrid(v[0], v[1]), sl = monthSlots(g, st.o.days, st.off), p = monthGen(D, st.o, sl.weeks, Math.random);
    st.plan = {}; sl.dates.forEach(function (dd, i) { st.plan[dd] = p[i]; });
  }
  function fill(dd) {
    /* 휴무를 풀거나 일수를 늘려 새로 생긴 날은 그날만 채운다 */
    var p = monthGen(D, st.o, [0], Math.random)[0]; st.plan[dd] = p;
  }
  function draw() {
    var v = ym(), g = monthGrid(v[0], v[1]), o = st.o, tot = 0, cnt = 0, lines = [];
    $("mtitle").textContent = v[0] + "년 " + v[1] + "월 식단표";
    var html = '<table class="cal"><thead><tr>' + DAYS.map(function (x, i) { return '<th' + (i >= 5 ? ' class="we"' : '') + '>' + x + '</th>'; }).join("") + '<th class="wk">주간</th></tr></thead><tbody>';
    g.forEach(function (row, w) {
      var wt = 0, wc = 0;
      html += '<tr>' + row.map(function (dd, col) {
        if (!dd) return '<td class="no"></td>';
        var serve = col < o.days, off = st.off.indexOf(dd) >= 0, x = st.plan[dd];
        if (serve && !off && !ok(x)) { fill(dd); x = st.plan[dd]; }
        if (!serve) return '<td class="no"><em>' + dd + '</em></td>';
        if (off) return '<td><button type="button" class="cd off' + (sel === dd ? ' on' : '') + '" data-d="' + dd + '"><em>' + dd + '</em><span>휴무</span></button></td>';
        var c = mealCost(D, o, x), sp = D.m[x.main][1] === "sp"; tot += c; cnt++; wt += c; wc++;
        lines.push(v[1] + "/" + dd + "(" + DAYS[col] + ") " + (sp ? x.main : "밥, " + x.soup + ", " + x.main) + ", " + x.s1 + ", " + x.s2 + ", 김치" + (o.ds && x.ds ? ", " + nm(x.ds) : "") + " · " + won(c));
        return '<td><button type="button" class="cd' + (sel === dd ? ' on' : '') + '" data-d="' + dd + '"><em>' + dd + '</em><b>' + esc(x.main) + '</b>' + (sp ? '' : '<span>' + esc(x.soup) + '</span>') + '<span>' + esc(x.s1) + '</span><span>' + esc(x.s2) + '</span>' + (o.ds && x.ds ? '<span>' + esc(nm(x.ds)) + '</span>' : '') + '<i>' + won(c) + '</i></button></td>';
      }).join("") + '<td class="wk">' + (wc ? '<i>평균 ' + won(wt / wc) + '</i><button type="button" class="wkb" data-w="' + w + '">발주</button>' : '') + '</td></tr>';
    });
    /* 편집 칸은 목록을 다시 그리기 전에 제자리로 돌려놓는다 */
    $("edithome").appendChild($("edit"));
    $("cal").innerHTML = html + '</tbody></table>';
    /* 휴대폰용: 주찬만 적은 작은 달력과, 날짜별로 세로로 적은 목록 */
    var mini = DAYS.slice(0, o.days).map(function (x) { return '<span class="hd">' + x + '</span>'; }).join(""), list = "";
    g.forEach(function (row, w) {
      var wt = 0, wc = 0, items = "";
      row.forEach(function (dd, col) {
        if (col >= o.days) return;
        if (!dd) { mini += '<span class="mc no"></span>'; return; }
        var off = st.off.indexOf(dd) >= 0, x = st.plan[dd], on = sel === dd ? ' on' : '';
        if (off) {
          mini += '<button type="button" class="mc off' + on + '" data-d="' + dd + '"><em>' + dd + '</em><b>휴무</b></button>';
          items += '<button type="button" class="dayb off' + on + '" data-d="' + dd + '" id="d' + dd + '"><span class="dt">' + v[1] + '월 ' + dd + '일 (' + DAYS[col] + ')<i>휴무</i></span></button>';
          return;
        }
        var c = mealCost(D, o, x), sp = D.m[x.main][1] === "sp"; wt += c; wc++;
        mini += '<button type="button" class="mc' + on + '" data-d="' + dd + '"><em>' + dd + '</em><b>' + esc(x.main) + '</b></button>';
        items += '<button type="button" class="dayb' + on + '" data-d="' + dd + '" id="d' + dd + '"><span class="dt">' + v[1] + '월 ' + dd + '일 (' + DAYS[col] + ')<i>' + won(c) + '</i></span><b>' + esc(x.main) + '</b>' +
          (sp ? '' : '<span class="l">' + esc(x.soup) + '</span>') + '<span class="l">' + esc(x.s1) + '</span><span class="l">' + esc(x.s2) + '</span>' + (o.ds && x.ds ? '<span class="l">' + esc(nm(x.ds)) + '</span>' : '') + '</button>';
      });
      if (items) list += '<h3 class="wkh">' + (w + 1) + '주차' + (wc ? ' <small>1식 평균 ' + won(wt / wc) + '</small><button type="button" class="wkb" data-w="' + w + '">발주</button>' : '') + '</h3>' + items;
    });
    $("calm").style.gridTemplateColumns = "repeat(" + o.days + ", 1fr)";
    $("calm").innerHTML = mini; $("mlist").innerHTML = list;
    var avg = cnt ? tot / cnt : 0, gap = avg - o.target;
    $("avg").textContent = won(avg);
    $("sub").textContent = (o.target > 0 && cnt ? (Math.abs(gap) < o.target * 0.03 ? "목표 " + won(o.target) + "에 맞습니다" : "목표 " + won(o.target) + "보다 " + won(Math.abs(gap)) + (gap > 0 ? " 높습니다" : " 낮습니다")) + " · " : "") + "배식 " + cnt + "일 · " + st.people.toLocaleString("ko-KR") + "명 한 달 재료비 약 " + won(tot * st.people);
    $("box").className = o.target > 0 && gap > o.target * 0.03 ? "result minus" : "result";
    text = "[" + v[0] + "년 " + v[1] + "월 식단표] " + D.date + " 시세 기준\\n" + lines.join("\\n") + "\\n\\n1식 평균 재료비 " + won(avg) + " · 배식 " + cnt + "일 · " + st.people + "명 약 " + won(tot * st.people);
    edit(); save();
    /* 휴대폰에서는 고른 날짜 바로 아래에 편집 칸을 둔다 */
    var at = sel && window.matchMedia && window.matchMedia("(max-width: 700px)").matches ? $("d" + sel) : null;
    if (at) at.parentNode.insertBefore($("edit"), at.nextSibling);
  }
  function opt(list, cur) { return list.map(function (k) { return '<option value="' + esc(k) + '"' + (k === cur ? ' selected' : '') + '>' + esc(nm(k)) + ' · ' + won(D.m[k][0]) + '</option>'; }).join(""); }
  function edit() {
    var box = $("edit");
    if (!sel) { box.hidden = true; return; }
    var v = ym(), col = (new Date(Date.UTC(v[0], v[1] - 1, sel)).getUTCDay() + 6) % 7, off = st.off.indexOf(sel) >= 0, x = st.plan[sel];
    box.hidden = false;
    var h = '<h3>' + v[1] + '월 ' + sel + '일 (' + DAYS[col] + ')' + (off || !ok(x) ? '' : ' <small>1식 ' + won(mealCost(D, st.o, x)) + '</small>') + '</h3>';
    if (!off && ok(x)) {
      var sp = D.m[x.main][1] === "sp";
      h += '<label><span>주찬</span><select class="msel" data-s="main"><optgroup label="주찬">' + opt(by.main, x.main) + '</optgroup><optgroup label="일품 (밥·면)">' + opt(by.sp, x.main) + '</optgroup></select></label>' +
        (sp ? '<p class="hint">일품 요리를 고른 날은 밥과 국을 따로 넣지 않습니다.</p>' : '<label><span>국</span><select class="msel" data-s="soup">' + opt(by.soup, x.soup) + '</select></label>') +
        '<label><span>부찬 1</span><select class="msel" data-s="s1">' + opt(by.side, x.s1) + '</select></label><label><span>부찬 2</span><select class="msel" data-s="s2">' + opt(by.side, x.s2) + '</select></label>' +
        (st.o.ds && by.ds.length ? '<label><span>후식</span><select class="msel" data-s="ds">' + opt(by.ds, D.m[x.ds] ? x.ds : by.ds[0]) + '</select></label>' : '');
    }
    h += '<label class="check"><input type="checkbox" id="offc"' + (off ? ' checked' : '') + '> 이 날은 휴무 (공휴일 등)</label><button type="button" class="del" id="closee">닫기</button>';
    box.innerHTML = h;
  }
  function settings() { st.people = n($("people").value); st.o = opts(); }
  $("make").addEventListener("click", function () { settings(); sel = 0; make(); draw(); $("said").textContent = "식단을 새로 짰습니다. 날짜를 누르면 그날 메뉴를 바꿀 수 있습니다."; });
  document.addEventListener("change", function (e) {
    var t = e.target;
    if (t.classList && t.classList.contains("msel")) { st.plan[sel][t.getAttribute("data-s")] = t.value; draw(); return; }
    if (t.id === "offc") { var i = st.off.indexOf(sel); if (t.checked && i < 0) st.off.push(sel); if (!t.checked && i >= 0) { st.off.splice(i, 1); if (!ok(st.plan[sel])) fill(sel); } draw(); return; }
    if (t.id === "ym") { st.ym = t.value; st.off = []; settings(); sel = 0; make(); draw(); return; }
    if (t.id === "days") { settings(); sel = 0; make(); draw(); return; }
    if (t.id === "sp" || t.id === "ds") { settings(); if (st.o.ds) Object.keys(st.plan).forEach(function (k) { if (!D.m[st.plan[k].ds] && by.ds.length) st.plan[k].ds = by.ds[Math.floor(Math.random() * by.ds.length)]; }); draw(); return; }
  });
  document.addEventListener("input", function (e) {
    var t = e.target;
    if (t.classList && t.classList.contains("mny")) { var raw = String(t.value).replace(/[^0-9]/g, ""); t.value = raw === "" ? "" : Number(raw).toLocaleString("ko-KR"); }
    if (t.tagName === "INPUT" && t.type !== "checkbox") { settings(); draw(); }
  });
  document.addEventListener("click", function (e) {
    var t = e.target, b = t.closest ? t.closest(".cd, .dayb, .mc") : null;
    function say(m) { $("said2").textContent = m; }
    if (b && b.getAttribute("data-d")) {
      var same = sel === Number(b.getAttribute("data-d")) && !b.classList.contains("mc");
      sel = same ? 0 : Number(b.getAttribute("data-d")); draw();
      var go = b.classList.contains("mc") ? $("d" + sel) : $("edit");
      if (sel && go) go.scrollIntoView({ block: b.classList.contains("mc") ? "start" : "nearest", behavior: "smooth" });
      return;
    }
    if (t.id === "closee") { sel = 0; draw(); return; }
    if (t.classList && t.classList.contains("wkb")) {
      var v = ym(), g = monthGrid(v[0], v[1]), row = g[Number(t.getAttribute("data-w"))], o = st.o, m = {};
      function add(k, q) { m[k] = (m[k] || 0) + q; }
      row.forEach(function (dd, col) {
        if (!dd || col >= o.days || st.off.indexOf(dd) >= 0 || !ok(st.plan[dd])) return;
        var x = st.plan[dd], sp = D.m[x.main][1] === "sp";
        if (sp) add(x.main, st.people); else { add("공깃밥", st.people); add(x.soup, st.people * o.r1 / 100); add(x.main, st.people * o.r1 / 100); }
        add(x.s1, st.people * o.r2 / 100); add(x.s2, st.people * o.r2 / 100);
        if (o.ds && x.ds && D.m[x.ds]) add(x.ds, st.people);
      });
      try { localStorage.setItem("order-v1", JSON.stringify({ rows: Object.keys(m).map(function (k) { return [k, Math.round(m[k])]; }), extra: 10, sea: false })); location.href = "../../order-list/"; }
      catch (err) { say("이 브라우저에서는 저장할 수 없어 보내지 못했습니다."); }
      return;
    }
    if (t.id === "copy") {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { say("식단표를 복사했습니다. 카카오톡이나 문자에 붙여 넣으세요."); }, function () { say("복사하지 못했습니다."); });
      else say("이 브라우저에서는 복사할 수 없습니다. 인쇄를 이용해 주세요.");
    }
    if (t.id === "print") window.print();
  });
  draw();
})();`;
  const monthPage = {
    slug: "meal-plan/month", kind: "item", short: `${mLabel} 식단표 (월간 달력)`, modified: d.date,
    title: `${mLabel} 식단표 만들기: 한 달 식단 달력과 1식 원가`,
    desc: `${mLabel} 한 달 식단표를 달력으로 자동 구성하고 1식 재료비와 월 재료비를 ${dateK} 식자재 시세로 계산하는 무료 도구. 구내식당, 단체급식, 백반집 월간 식단표 작성과 인쇄에 쓸 수 있습니다.`,
    foot: `자료: ${esc(d.source || "한국농수산식품유통공사 KAMIS 농산물유통정보")}의 전국 평균 조사가격. 분량과 금액은 예시이며 영양 기준을 반영한 식단이 아닙니다. 공휴일은 자동으로 빠지지 않으니 날짜를 눌러 휴무로 표시하세요.`,
    faq: [
      [`${mLabel} 식단표 예시가 있나요?`, `이 페이지에 ${mLabel} 평일 ${mPlan.length}일 치 예시 식단표가 달력으로 실려 있습니다. 국과 주찬이 가까운 날에 겹치지 않게 구성했고, 1식 평균 재료비는 약 ${won(Math.round(mAvg))}원입니다(${dateK} 시세 기준).`],
      ["한 달 식단표를 자동으로 짜 주는 무료 도구가 있나요?", "매일원가의 월간 식단표는 달과 식수, 1식 목표 재료비를 넣으면 한 달 식단을 달력 형태로 자동 구성합니다. 날짜를 눌러 메뉴를 바꾸거나 휴무로 표시할 수 있고, 인쇄와 복사, 주 단위 발주 목록 만들기를 지원합니다. 회원가입 없이 무료입니다."],
      ["월간 식단표의 한 달 재료비는 어떻게 계산되나요?", `날마다 밥, 국, 주찬, 부찬 두 가지, 김치의 재료비를 오늘 시세로 계산해 1식 재료비를 구하고, 배식 일수와 식수를 곱합니다. 예시 식단을 100명에게 ${mPlan.length}일 제공하면 약 ${won(Math.round(mAvg * mPlan.length * 100 / 10000))}만원입니다.`],
      ["공휴일은 어떻게 처리하나요?", "공휴일은 자동으로 빠지지 않습니다. 달력에서 해당 날짜를 누르고 '이 날은 휴무'를 선택하면 식단과 재료비 계산에서 빠집니다."]
    ],
    body: () => `<style>@media print { @page { size: A4 landscape; margin: 8mm; } }</style>
  <section class="hero noprint">
    <span class="eyebrow">${dateK} 시세 기준</span>
    <h1>월간 식단표 만들기</h1>
    <p class="lede">한 달 식단을 달력으로 자동 구성하고 1식 재료비와 한 달 재료비를 계산합니다. 날짜를 누르면 그날 메뉴를 바꿀 수 있습니다.</p>
    <div class="chips"><a href="../">← 주간 식단표로</a></div>
  </section>
  <section class="card noprint">
    <h2>조건</h2>
    <div class="grid2">
      <div class="field"><label for="ym">달</label><div class="inputwrap"><select id="ym" style="flex:1;font:inherit;font-size:18px;font-weight:700;border:0;background:transparent;color:inherit;padding:13px 0"><option value="${mBase.y}-${mBase.m}">${mLabel}</option></select></div></div>
      <div class="field"><label for="days">제공 요일</label><div class="inputwrap"><select id="days" style="flex:1;font:inherit;font-size:18px;font-weight:700;border:0;background:transparent;color:inherit;padding:13px 0"><option value="5" selected>월~금</option><option value="6">월~토</option><option value="7">매일</option></select></div></div>
    </div>
    <div class="grid2">
      <div class="field"><label for="people">식수 (인원)</label><div class="inputwrap"><input id="people" class="mny" type="text" inputmode="numeric" value="100" autocomplete="off"><span class="unit">명</span></div></div>
      <div class="field"><label for="target">1식 목표 재료비</label><div class="inputwrap"><input id="target" class="mny" type="text" inputmode="numeric" value="4,500" autocomplete="off"><span class="unit">원</span></div></div>
    </div>
    <div class="grid2">
      <div class="field"><label for="r1">국·주찬 분량</label><div class="inputwrap"><input id="r1" type="text" inputmode="numeric" value="70" autocomplete="off"><span class="unit">%</span></div></div>
      <div class="field"><label for="r2">부찬 분량</label><div class="inputwrap"><input id="r2" type="text" inputmode="numeric" value="50" autocomplete="off"><span class="unit">%</span></div></div>
    </div>
    <div class="field"><label for="kim">김치·기본찬 (1식)</label><div class="inputwrap"><input id="kim" class="mny" type="text" inputmode="numeric" value="300" autocomplete="off"><span class="unit">원</span></div></div>
    <label class="check"><input type="checkbox" id="sp" checked> 주 1회 일품 요리 넣기 (비빔밥, 카레, 면 등)</label>
    <label class="check"><input type="checkbox" id="ds"> 후식 넣기 (과일, 요구르트, 떡 등)</label>
    <button type="button" class="btn" id="make">한 달 식단 새로 짜기</button>
    <p class="hint" id="said" aria-live="polite">아래는 ${mLabel} 예시입니다. "한 달 식단 새로 짜기"를 누르면 조건에 맞춰 다시 구성합니다.</p>
  </section>
  <section class="result" id="box" aria-live="polite">
    <span class="label">1식 평균 재료비</span>
    <span class="big" id="avg">${won(Math.round(mAvg))}원</span>
    <span class="sub" id="sub">배식 ${mPlan.length}일 · 100명 한 달 재료비 약 ${won(Math.round(mAvg * mPlan.length * 100))}원</span>
  </section>
  <section class="card calcard">
    <h2 id="mtitle">${mLabel} 식단표</h2>
    <div class="tablewrap" id="cal"><table class="cal">
      <thead><tr>${DAYS.map((x, i) => `<th${i >= 5 ? ' class="we"' : ""}>${x}</th>`).join("")}<th class="wk">주간</th></tr></thead>
      <tbody>${mGrid.map((row) => { const cs = row.map((dd, col) => dd && col < 5 ? mealCost(mealData, mealOpt, mByDate[dd]) : null).filter((v) => v != null); return `
        <tr>${row.map((dd, col) => !dd ? '<td class="no"></td>' : col >= 5 ? `<td class="no"><em>${dd}</em></td>` : `<td><div class="cd"><em>${dd}</em>${cellHtml(mByDate[dd], mealOpt)}</div></td>`).join("")}<td class="wk">${cs.length ? `<i>평균 ${won(Math.round(cs.reduce((a, b) => a + b, 0) / cs.length))}원</i>` : ""}</td></tr>`; }).join("")}
      </tbody>
    </table></div>
    <div id="calm" class="calm noprint"></div>
    <div id="mlist" class="mlist noprint"></div>
    <div id="edithome"><div id="edit" class="mday editbox noprint" hidden></div></div>
    <div class="btnrow noprint">
      <button type="button" class="btn" id="print">달력 인쇄</button>
      <button type="button" class="btn ghost" id="copy">식단표 복사</button>
    </div>
    <p class="hint noprint" id="said2" aria-live="polite">날짜를 누르면 메뉴를 바꾸거나 휴무로 표시할 수 있습니다. 주마다 있는 "발주"를 누르면 그 주 재료 필요량이 발주 목록으로 넘어갑니다. 인쇄는 가로 방향 A4에 맞춰집니다.</p>
  </section>
  <section class="card prose noprint">
    <h2>${mLabel} 예시 식단표에 대해</h2>
    <p>위 달력은 ${dateK} 조사된 식자재 시세로 계산한 ${mLabel} 평일 ${mPlan.length}일 치 예시입니다. 1식 평균 재료비는 약 <b>${won(Math.round(mAvg))}원</b>이고, 100명에게 제공하면 한 달 재료비는 약 ${won(Math.round(mAvg * mPlan.length * 100 / 10000))}만원입니다. 금액은 시세에 따라 매일 다시 계산됩니다.</p>
    <ul>
      <li><b>구성</b>: 한 끼는 밥, 국, 주찬, 부찬 두 가지, 김치입니다. 일품 요리를 고른 날은 일품과 부찬, 김치로 구성합니다.</li>
      <li><b>겹침 방지</b>: 국과 주찬, 부찬을 차례로 돌려 가까운 날에 같은 메뉴가 나오지 않게 합니다.</li>
      <li><b>분량</b>: 국·주찬은 단품 1인분의 70%, 부찬은 50%로 계산하며 바꿀 수 있습니다.</li>
      <li><b>휴무</b>: 공휴일은 자동으로 빠지지 않습니다. 날짜를 눌러 휴무로 표시하세요.</li>
      <li><b>영양</b>: 열량과 영양소 기준은 반영하지 않습니다. 영양 기준이 필요한 급식은 영양사의 식단을 따르세요.</li>
    </ul>
    <p>일주일 단위로 보려면 <a href="../">주간 식단표</a>를, 식단 짜는 요령은 <a href="../../guides/${enc("식단표-짜는-법")}/">식단표 짜는 법</a>을 보세요. 메뉴별 재료와 분량은 <a href="../../menus/">메뉴별 원가</a>에 있습니다.</p>
  </section>
  <script>window.MEAL = ${JSON.stringify(mealData)}; window.MONTH = ${JSON.stringify({ y: mBase.y, m: mBase.m, plan: mByDate })};</script>`,
    rawScript: monthScript
  };

  /* 품목별로 그 재료를 쓰는 메뉴 */
  const byItem = {};
  all.forEach((m) => m.ings.forEach((r) => { if (r.item) (byItem[r.item] = byItem[r.item] || []).push({ n: m.n, href: "menus/" + enc(m.n) + "/" }); }));
  return { pages: [index, orderPage, mealPage, monthPage, ...all.map(page)], home, byItem };
};
