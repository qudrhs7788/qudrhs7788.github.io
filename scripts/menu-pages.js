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
    tile: `제육볶음, 된장찌개 등 ${all.length}개 메뉴의 1인분 주재료비를 오늘 시세로 계산하고 1주 전과 비교합니다.`,
    desc: `${dateK} 식자재 시세로 계산한 ${all.length}개 메뉴의 1인분 주재료비. 제육볶음, 된장찌개, 삼겹살구이, 비빔밥 등 메뉴별 원가와 1주 전 대비 변동, 원가율을 확인하세요.`,
    foot,
    body: () => `<section class="hero">
    <span class="eyebrow">${dateK} 시세 기준 · 매일 갱신</span>
    <h1>메뉴별 원가</h1>
    <p class="lede">오늘 시세로 계산한 1인분 주재료비입니다. 메뉴를 누르면 분량과 판매가를 고쳐 원가율을 볼 수 있습니다.</p>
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
        <tr><td class="pn"><div class="mcell">${icon(m, "../")}<div><a href="${enc(m.n)}/">${esc(m.n)}</a>${m.ings.some((r) => r.manual) ? " <small>예시가 포함</small>" : ""}${R[m.n] ? " <small>· 조리법</small>" : ""}<span>${esc(m.ings.slice(0, 3).map((r) => r.name).join(", "))}${m.ings.length > 3 ? " 등" : ""}</span></div></div></td><td class="em">${won(Math.round(m.cost))}</td><td class="${cls(m.pct)}">${sign(m.pct)}</td></tr>`).join("")}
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

  /* 품목별로 그 재료를 쓰는 메뉴 */
  const byItem = {};
  all.forEach((m) => m.ings.forEach((r) => { if (r.item) (byItem[r.item] = byItem[r.item] || []).push({ n: m.n, href: "menus/" + enc(m.n) + "/" }); }));
  return { pages: [index, ...all.map(page)], home, byItem };
};
