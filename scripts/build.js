/* 사이트 전체 페이지를 생성합니다:  node scripts/build.js
   새 페이지는 아래 pages 배열에 추가하면 첫 화면·사이트맵에 자동으로 들어갑니다. */
const fs = require("fs");
const path = require("path");
const TAX = require("../assets/tax.js");
const SUP = require("./suppliers.js");

const ROOT = path.join(__dirname, "..");
const SITE = "매일원가";
const BASE_URL = "https://qudrhs7788.github.io/";
const UPDATED = "2026년 12월";
const won = (n) => Math.round(n).toLocaleString("ko-KR");

/* 첫 화면의 "홈 화면에 추가" 안내. 설치할 수 있는 환경에서만 보인다. */
const INSTALL_HTML = `<section class="card install" id="install" hidden>
    <div class="install-row">
      <img src="assets/icon-192.png" alt="" width="44" height="44">
      <div><h2>홈 화면에 추가</h2><p class="hint" id="installtext">앱처럼 아이콘을 눌러 바로 열 수 있습니다. 설치 파일을 받지 않습니다.</p></div>
    </div>
    <div class="install-row">
      <button type="button" class="btn" id="installbtn" hidden>홈 화면에 추가</button>
      <button type="button" class="btn ghost" id="installclose">다음에</button>
    </div>
  </section>`;
const INSTALL_JS = `(function () {
  var card = document.getElementById("install"); if (!card) return;
  var btn = document.getElementById("installbtn"), text = document.getElementById("installtext"), saved = null;
  var standalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
  var off = false; try { off = localStorage.getItem("install-off") === "1"; } catch (e) {}
  if (standalone || off) return;
  var ua = navigator.userAgent || "", ios = /iPhone|iPad|iPod/.test(ua), mobile = ios || /Android/.test(ua);
  var inapp = /KAKAOTALK|NAVER\\(|Instagram|FBAN|FBAV|Line\\//.test(ua);
  function show(msg, withBtn) { if (msg) text.textContent = msg; btn.hidden = !withBtn; card.hidden = false; }
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); saved = e;
    show("앱처럼 아이콘을 눌러 바로 열 수 있습니다. 설치 파일을 받지 않습니다.", true);
  });
  btn.addEventListener("click", function () {
    if (!saved) return;
    saved.prompt();
    if (saved.userChoice && saved.userChoice.then) saved.userChoice.then(function (r) { if (r && r.outcome === "accepted") card.hidden = true; });
    saved = null; btn.hidden = true;
  });
  window.addEventListener("appinstalled", function () { card.hidden = true; });
  document.getElementById("installclose").addEventListener("click", function () {
    card.hidden = true; try { localStorage.setItem("install-off", "1"); } catch (e) {}
  });
  if (inapp) show("카카오톡이나 네이버 앱 안에서는 추가할 수 없습니다. 오른쪽 위 메뉴에서 '다른 브라우저로 열기'를 눌러 Chrome, 삼성 인터넷, Safari로 연 뒤 추가하세요.", false);
  else if (ios) show("Safari 아래쪽의 공유 버튼을 누른 뒤 '홈 화면에 추가'를 선택하세요. 앱처럼 아이콘이 생깁니다.", false);
  else if (mobile) setTimeout(function () { if (!saved && card.hidden) show("브라우저 오른쪽 위 메뉴(⋮)에서 '홈 화면에 추가' 또는 '앱 설치'를 누르세요. 앱처럼 아이콘이 생깁니다.", false); }, 2500);
})();`;

function layout(p) {
  const up = p.slug ? "../".repeat(p.slug.split("/").length) : "";
  const url = BASE_URL + (p.slug ? encodeURI(p.slug) + "/" : "");
  const others = pages.filter((x) => x.slug && x.slug !== p.slug && x.kind !== "site" && x.kind !== "item");
  const related = p.slug
    ? `<nav class="related" aria-label="다른 페이지">${others.map((x) => `<a href="${up}${x.slug}/">${x.short}</a>`).join("")}</nav>`
    : "";
  /* 검색엔진과 AI 검색이 읽는 구조화 데이터 */
  const plain = (t) => String(t).replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"');
  const ld = [p.slug
    ? Object.assign({ "@context": "https://schema.org", "@type": "WebPage", name: plain(p.title), description: plain(p.desc), url, inLanguage: "ko", isPartOf: { "@type": "WebSite", name: SITE, url: BASE_URL } }, p.modified ? { dateModified: p.modified } : {}, p.source ? { isBasedOn: p.source } : {})
    : { "@context": "https://schema.org", "@type": "WebSite", name: SITE, url: BASE_URL, inLanguage: "ko", description: plain(p.desc), potentialAction: { "@type": "SearchAction", target: BASE_URL + "search/?q={search_term_string}", "query-input": "required name=search_term_string" } }];
  if (p.faq && p.faq.length) ld.push({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: p.faq.map(([q, a]) => ({ "@type": "Question", name: plain(q), acceptedAnswer: { "@type": "Answer", text: plain(a) } })) });
  if (p.ld) ld.push(...p.ld);
  const ldHtml = ld.map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`).join("\n");
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">${p.noindex ? '\n<meta name="robots" content="noindex">' : ""}
<title>${p.title}${p.slug ? " | " + SITE : ""}</title>
<meta name="description" content="${p.desc}">
<meta name="google-site-verification" content="2Y_k-1xH0o_hJFX5LqlXi3c5dYWXifCvO_8VsIPym78">
<meta name="naver-site-verification" content="d7eef8fa942895db8be284f56f6bc8d4748539f9">
<meta name="msvalidate.01" content="09BE47281511CA4E8264E2A9A2AA27EB">
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7978871626352573" crossorigin="anonymous"></script>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-XH398QXXSH"></script>
<script>window.dataLayer = window.dataLayer || []; function gtag() { dataLayer.push(arguments); } gtag("js", new Date()); gtag("config", "G-XH398QXXSH");</script>
<link rel="canonical" href="${url}">
${ldHtml}
<meta property="og:type" content="website">
<meta property="og:title" content="${p.title}">
<meta property="og:description" content="${p.desc}">
<meta property="og:url" content="${url}">
<meta property="og:site_name" content="${SITE}">
<link rel="manifest" href="${up}manifest.webmanifest">
<meta name="theme-color" content="#56651b">
<link rel="icon" href="${up}assets/icon-192.png">
<link rel="apple-touch-icon" href="${up}assets/icon-192.png">
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="${up}assets/style.css">
<script>try { if (localStorage.getItem("big-text") === "1") document.documentElement.classList.add("big"); } catch (e) {}</script>
</head>
<body>
<header class="top"><div class="top-in">
  <a class="brand" href="${up || "./"}"><i></i>${SITE}</a>
  <button type="button" class="fz" id="fz" aria-pressed="false">글자 크게</button>
</div>
<form class="sbar" action="${up}search/" method="get" role="search">
  <div class="sbox"><input type="search" name="q" id="sq" placeholder="품목·메뉴·계산기 검색" aria-label="사이트 검색" autocomplete="off" enterkeyhint="search"><button type="submit" aria-label="검색">${svg("search")}</button></div>
</form>
</header>
<nav class="gnb" aria-label="분류"><div class="gnb-in">${[
  ["", "홈"], ["prices/", "시세"], ["menus/", "메뉴 원가"], ["order-list/", "발주"], ["meal-plan/", "식단표"], ["my/", "내 가게"], ["guides/", "가이드"], ["menu-cost/", "원가 계산기"], ["suppliers/", "구매처"], ["briefing/", "주간 브리핑"]
].map(([h, t]) => {
  const here = h === "" ? !p.slug : p.slug === h.slice(0, -1) || p.slug.startsWith(h);
  return `<a href="${(up + h) || "./"}"${here ? ' aria-current="page"' : ""}>${t}</a>`;
}).join("")}</div></nav>
<main class="wrap">
${p.body}
${related}
<footer class="foot">
  <p>${p.foot || "계산 결과는 참고용 예상 금액이며 실제 금액과 다를 수 있습니다."}</p>
  <p>기준: ${UPDATED} 현재 시행 중인 요율과 세법 · <a href="${up || "./"}">${SITE} 전체 보기</a></p>
  <p><a href="${up}about/">사이트 소개</a> · <a href="${up}privacy/">개인정보처리방침</a> · <a href="${up}contact/">문의</a></p>
</footer>
</main>
<nav class="tabbar" aria-label="주요 메뉴">${[
  ["", "홈", '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"/>'],
  ["prices/", "시세", '<path d="M4 20V10h3v10zM10.500 20V4h3v16zM17 20v-7h3v7z"/>'],
  ["menus/", "메뉴", '<path d="M3 11h18a9 8 0 0 1-18 0zM9 20h6v1.500H9zM8 8c-1-1 1-2 0-3.500M12 8c-1-1 1-2 0-3.500M16 8c-1-1 1-2 0-3.500" stroke="currentColor" stroke-width="1.200" stroke-linecap="round"/>'],
  ["order-list/", "발주", '<path d="M6 2h12a1 1 0 0 1 1 1v18l-3-2-2 2-2-2-2 2-2-2-3 2V3a1 1 0 0 1 1-1zm2 5v2h8V7zm0 4v2h8v-2zm0 4v2h5v-2z" fill-rule="evenodd"/>'],
  ["my/", "내 가게", '<path d="M3 9l1.500-5h15L21 9a3 3 0 0 1-2 2.800V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8.200A3 3 0 0 1 3 9zm4 4v6h4v-4h2v4h4v-6z" fill-rule="evenodd"/>']
].map(([h, t, d]) => {
  const here = h === "" ? !p.slug : h === "my/" ? p.slug === "my" || p.slug === "menu-cost" : p.slug === h.slice(0, -1) || p.slug.startsWith(h);
  return `<a href="${(up + h) || "./"}"${here ? ' aria-current="page"' : ""}><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${d}</svg>${t}</a>`;
}).join("")}</nav>
<script>(function () {
  var b = document.getElementById("fz"), h = document.documentElement;
  function paint() { var on = h.classList.contains("big"); b.setAttribute("aria-pressed", on ? "true" : "false"); b.textContent = on ? "글자 보통" : "글자 크게"; }
  b.addEventListener("click", function () { var on = h.classList.toggle("big"); try { localStorage.setItem("big-text", on ? "1" : "0"); } catch (e) {} paint(); });
  paint();
  /* 지금 보는 분류 탭이 화면 안에 오도록 옆으로 민다 */
  var cur = document.querySelector(".gnb a[aria-current]");
  if (cur && cur.scrollIntoView) { var g = document.querySelector(".gnb"); g.scrollLeft = Math.max(0, cur.offsetLeft - 16); }
  /* 화면보다 넓은 표에는 옆으로 밀어 보라는 안내를 붙인다 */
  function hints() {
    Array.prototype.forEach.call(document.querySelectorAll(".tablewrap"), function (w) {
      var wide = w.scrollWidth > w.clientWidth + 4, prev = w.previousElementSibling, has = prev && prev.className === "hint swipe";
      if (wide && !has) { var n = document.createElement("p"); n.className = "hint swipe"; n.textContent = "표를 옆으로 밀면 나머지 칸이 보입니다 →"; w.parentNode.insertBefore(n, w); }
      if (!wide && has) prev.parentNode.removeChild(prev);
    });
  }
  hints(); window.addEventListener("resize", hints); b.addEventListener("click", hints);
})();</script>
${p.script ? `<script src="${up}assets/tax.js"></script>\n<script src="${up}assets/ui.js"></script>\n<script>\n${p.script}\n</script>` : ""}${p.rawScript ? `<script>\n${p.rawScript}\n</script>` : ""}
<script>if ("serviceWorker" in navigator) { navigator.serviceWorker.register("${up}sw.js").catch(function () {}); }</script>
</body>
</html>
`;
}

const money = (id, label, value, unit, hint, quick) => `<div class="field">
      <label for="${id}">${label}</label>
      <div class="inputwrap"><input id="${id}" data-money type="text" inputmode="numeric" autocomplete="off" value="${value}" placeholder="0"><span class="unit">${unit}</span></div>${
        quick ? `\n      <div class="quick">${quick.map(([t, v]) => `<button type="button" data-for="${id}" data-v="${v}">${t}</button>`).join("")}</div>` : ""}${
        hint ? `\n      <p class="hint">${hint}</p>` : ""}
    </div>`;
const stepper = (id, label, value, min, max, hint) => `<div class="field">
      <span class="label" id="${id}-l">${label}</span>
      <div class="stepper" data-min="${min}" data-max="${max}" role="group" aria-labelledby="${id}-l">
        <button type="button" data-d="-1" aria-label="${label} 줄이기">−</button>
        <output id="${id}">${value}</output>
        <button type="button" data-d="1" aria-label="${label} 늘리기">+</button>
      </div>${hint ? `\n      <p class="hint">${hint}</p>` : ""}
    </div>`;

/* ---------- 연봉 실수령액 표 (정적 생성) ---------- */
function salaryRows() {
  const list = [];
  for (let a = 2000; a <= 10000; a += 100) list.push(a);
  for (let a = 10500; a <= 20000; a += 500) list.push(a);
  return list.map((a) => {
    const r = TAX.netPay({ annual: a * 10000, nontaxMonthly: 200000, family: 1, kids: 0 });
    const name = a >= 10000 ? (a % 10000 === 0 ? a / 10000 + "억" : Math.floor(a / 10000) + "억 " + won(a % 10000) + "만") : won(a) + "만";
    return `<tr><td>${name}원</td><td class="em">${won(r.net)}</td><td>${won(r.deduct)}</td><td>${won(r.ins.pension)}</td><td>${won(r.ins.health)}</td><td>${won(r.ins.care)}</td><td>${won(r.ins.employ)}</td><td>${won(r.incomeTax)}</td><td>${won(r.localTax)}</td></tr>`;
  }).join("\n          ");
}
function rows2027() {
  const list = [];
  for (let a = 2400; a <= 10000; a += 200) list.push(a);
  for (let a = 11000; a <= 20000; a += 1000) list.push(a);
  return list.map((a) => {
    const o = { annual: a * 10000, nontaxMonthly: 200000, family: 1, kids: 0 };
    const r26 = TAX.netPay(o), r27 = TAX.netPay({ ...o, rates: TAX.RATES_2027 });
    const d = r27.net - r26.net;
    const name = a >= 10000 ? (a % 10000 === 0 ? a / 10000 + "억" : Math.floor(a / 10000) + "억 " + won(a % 10000) + "만") : won(a) + "만";
    return `<tr><td>${name}원</td><td>${won(r26.net)}</td><td class="em">${won(r27.net)}</td><td>${won(d)}</td><td>${won(d * 12)}</td><td>${won(r27.ins.pension)}</td><td>${won(r27.ins.health)}</td><td>${won(r27.ins.care)}</td></tr>`;
  }).join("\n          ");
}
const diff27 = (a) => { const o = { annual: a * 10000, nontaxMonthly: 200000, family: 1, kids: 0 }; return TAX.netPay(o).net - TAX.netPay({ ...o, rates: TAX.RATES_2027 }).net; };
const ex = (m) => TAX.insurance(m);
const insRow = (m) => { const i = ex(m * 10000); return `<tr><td>${won(m)}만원</td><td>${won(i.pension)}</td><td>${won(i.health)}</td><td>${won(i.care)}</td><td>${won(i.employ)}</td><td class="em">${won(i.total)}</td></tr>`; };

/* 바로 가기와 분류 탭에 쓰는 아이콘 (24x24) */
const ICON = {
  price: '<path d="M4 20V10h3v10zM10.500 20V4h3v16zM17 20v-7h3v7z"/>',
  menu: '<path d="M3 11h18a9 8 0 0 1-18 0zM9 20h6v1.500H9z"/><path d="M8 8c-1-1 1-2 0-3.500M12 8c-1-1 1-2 0-3.500M16 8c-1-1 1-2 0-3.500" fill="none" stroke="currentColor" stroke-width="1.300" stroke-linecap="round"/>',
  order: '<path d="M6 2h12a1 1 0 0 1 1 1v18l-3-2-2 2-2-2-2 2-2-2-3 2V3a1 1 0 0 1 1-1zm2 5v2h8V7zm0 4v2h8v-2zm0 4v2h5v-2z" fill-rule="evenodd"/>',
  my: '<path d="M3 9l1.500-5h15L21 9a3 3 0 0 1-2 2.800V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8.200A3 3 0 0 1 3 9zm4 4v6h4v-4h2v4h4v-6z" fill-rule="evenodd"/>',
  calc: '<path d="M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm1.500 2.500v4h9v-4zM8 12.500v2h2v-2zm3 0v2h2v-2zm3 0v2h2v-2zM8 16v2h2v-2zm3 0v2h2v-2zm3 0v2h2v-2z" fill-rule="evenodd"/>',
  guide: '<path d="M5 3h10a3 3 0 0 1 3 3v15H8a3 3 0 0 1-3-3zm3 13a1 1 0 0 0 0 2h8v-2zM8 7v2h7V7zm0 4v2h5v-2z" fill-rule="evenodd"/>',
  shop: '<path d="M3 6h11v9H3zM14 9h4l3 3v3h-7zM7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/>',
  brief: '<path d="M4 4h13v14a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2zm3 3v4h7V7zm0 6v2h7v-2zm11-4h2v9a1 1 0 0 1-2 0z" fill-rule="evenodd"/>',
  search: '<path d="M10.500 3a7.500 7.500 0 0 1 5.900 12.100l4.300 4.300-1.400 1.400-4.300-4.300A7.500 7.500 0 1 1 10.500 3zm0 2a5.500 5.500 0 1 0 0 11 5.500 5.500 0 0 0 0-11z"/>'
};
const svg = (k) => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ICON[k]}</svg>`;
const GUIDES = require("./guides.js");
const GUIDE_DATE = "2026-12-21";

const pages = [
  /* ---------- 첫 화면 ---------- */
  {
    slug: "", title: SITE + " | 오늘의 식자재 시세와 가게 운영 계산기", short: "홈",
    desc: "매일 갱신되는 식자재 도매·소매 시세, 구매처 비교, 메뉴 원가와 인건비 계산까지. 가게 운영에 필요한 숫자를 한곳에서 확인하세요.",
    get rawScript() { const pp = pages.find((x) => x.slug === "prices"); return (pp ? pp.home.script + "\n" : "") + INSTALL_JS; },
    body: () => {
      const tile = (slug, tag) => { const p = pages.find((x) => x.slug === slug); return `
    <li><a class="tile" href="${p.slug}/"><span class="tag">${tag}</span><strong>${p.short}</strong><span class="d">${p.tile}</span></a></li>`; };
      const pp = pages.find((x) => x.slug === "prices");
      const top = pp ? `<section class="hero">
    <span class="eyebrow">${pp.home.dateK} 조사 · 매일 갱신</span>
    <h1>오늘 식자재 시세와 메뉴 원가</h1>
    <p class="lede">농수축산물 ${pp.home.count}개 품목의 가격을 매일 받아 메뉴 원가와 발주량으로 계산합니다.</p>
    <div class="chips hot">${["양파", "대파", "삼겹살", "계란", "제육볶음 원가", "원가율", "식단표", "배달 수수료"].map((w) => `<a href="search/?q=${encodeURIComponent(w)}">${w}</a>`).join("")}</div>
  </section>
  <nav class="svc" aria-label="바로 가기">
    <a href="prices/"><i>${svg("price")}</i>오늘 시세</a>
    <a href="menus/"><i>${svg("menu")}</i>메뉴 원가</a>
    <a href="order-list/"><i>${svg("order")}</i>발주 목록</a>
    <a href="my/"><i>${svg("my")}</i>내 가게</a>
    <a href="menu-cost/"><i>${svg("calc")}</i>원가 계산기</a>
    <a href="guides/"><i>${svg("guide")}</i>가이드</a>
    <a href="suppliers/"><i>${svg("shop")}</i>구매처</a>
    <a href="meal-plan/"><i>${svg("brief")}</i>식단표</a>
  </nav>
  ${INSTALL_HTML}
  ${pp.home.mine}
  <section class="card">
    <h2>이번 주 가격 변동 <small class="mut">도매</small></h2>
    ${pp.home.movers}
    <a class="btn" href="prices/">전체 시세 보기</a>
    ${pp.home.quick}
  </section>
  ${pp.home.menus || ""}
  <section class="card">
    <h2>읽을거리 <small class="mut">식당 운영 가이드</small></h2>
    <ul class="rows glist">${GUIDES.slice(0, 5).map((g) => `
      <li><a href="guides/${encodeURI(g.slug)}/"><b>${g.title}</b><span>${g.tile}</span></a></li>`).join("")}
    </ul>
    <div class="chips"><a href="guides/">가이드 ${GUIDES.length}편 전체 보기</a></div>
  </section>
  <section class="card">
    ${pp.home.finder}
  </section>` : `<section class="hero">
    <span class="eyebrow">식당·카페 사장님을 위한</span>
    <h1>식자재부터 인건비까지,<br>가게 숫자를 한곳에서</h1>
    <p class="lede">어디서 살지 비교하고, 메뉴 원가와 직원 급여를 바로 계산하세요. 가입 없이 무료입니다.</p>
  </section>`;
      const has = (slug) => pages.find((x) => x.slug === slug);
      return `${top}
  <h2 class="section-title" id="calc">식자재와 메뉴</h2>
  <ul class="tiles">${has("menus") ? tile("menus", "메뉴") : ""}${tile("guides", "가이드")}${has("order-list") ? tile("order-list", "발주") : ""}${has("meal-plan") ? tile("meal-plan", "식단") : ""}${tile("menu-cost", "계산기")}${has("my") ? tile("my", "내 가게") : ""}${has("briefing") ? tile("briefing", "브리핑") : ""}${has("prices/regions") ? tile("prices/regions", "시세") : ""}${tile("suppliers", "비교")}
  </ul>
  <h2 class="section-title">매출과 이익</h2>
  <ul class="tiles">${tile("monthly-profit", "계산기")}${tile("delivery-fee", "계산기")}${tile("break-even", "계산기")}${tile("vat", "계산기")}
  </ul>
  <h2 class="section-title">직원과 인건비</h2>
  <ul class="tiles">${tile("labor-cost", "계산기")}${tile("weekly-holiday-pay", "계산기")}${tile("minimum-wage-2027", "정보")}${tile("severance", "계산기")}${tile("insurance-rates", "정보")}
  </ul>
  <details class="more">
    <summary>급여·세금 계산기 더 보기 <small>직장인용 6개</small></summary>
    <ul class="tiles">${tile("salary", "계산기")}${tile("year-end-tax", "계산기")}${tile("freelancer-tax", "계산기")}${tile("salary-table", "정보")}${tile("salary-2027", "정보")}${tile("parental-leave", "계산기")}
    </ul>
  </details>`;
    }
  },

  /* ---------- 식자재 구매처 비교 ---------- */
  {
    slug: "suppliers", kind: "info", short: "식자재 구매처 비교",
    title: "식자재 구매처 비교: 식봄·오더플러스·배민상회 등 7곳",
    tile: "식봄, 오더플러스, 배민상회 등 온라인 식자재 구매처 7곳의 배송 조건과 특징을 나란히 정리했습니다.",
    desc: "식당 식자재 어디서 살까? 식봄, 오더플러스, 배민상회, 푸드팡, 식자재왕몰, 베스트온, 온리원푸드넷의 배송 조건, 주문 마감, 특징을 공개 자료 기준으로 비교합니다.",
    foot: "각 업체의 공개 자료(공식 소개, 앱 소개, 보도)를 정리한 것으로, 직접 이용한 후기가 아닙니다. 어느 업체로부터도 대가를 받지 않았습니다. 조건은 수시로 바뀌니 주문 전에 각 업체에서 확인하세요.",
    body: () => `<section class="hero">
    <span class="eyebrow">${SUP.checked} 조사</span>
    <h1>식자재 구매처 비교</h1>
    <p class="lede">온라인으로 식자재를 살 수 있는 곳 ${SUP.list.length}곳을 공개 자료 기준으로 정리했습니다. 가격은 날마다 달라 싣지 않았고, 배송 조건과 성격을 비교합니다.</p>
  </section>
  <section class="card">
    <h2>상황별로 먼저 볼 곳</h2>
    <ul class="rows">${SUP.list.map((x) => `
      <li><span class="k">${x.fit}</span><span class="v"><a href="#${x.id}">${x.name.split(" (")[0]}</a></span></li>`).join("")}
    </ul>
    <p class="hint">각 업체가 스스로 내세우는 특징을 기준으로 나눈 것입니다.</p>
  </section>
  <section class="card">
    <h2>한눈에 비교</h2>
    <div class="tablewrap"><table>
      <thead><tr><th>구매처</th><th>형태</th><th>앱 평점</th></tr></thead>
      <tbody>${SUP.list.map((x) => `
        <tr><td><a href="#${x.id}">${x.name.split(" (")[0]}</a></td><td>${x.type}</td><td>${x.rating ? (x.rating[2] ? `${x.rating[1]} (${x.rating[2]}개)` : "평가 적음") : "확인 못함"}</td></tr>`).join("")}
      </tbody>
    </table></div>
    <p class="hint">앱 평점은 App Store 기준이며 평가 수가 수십 개라 참고만 하세요.</p>
  </section>
${SUP.list.map((x) => `  <section class="card" id="${x.id}">
    <div style="display:flex;flex-direction:column;gap:6px">
      <span class="eyebrow">${x.type}</span>
      <h2>${x.name}</h2>
      <p class="hint">운영: ${x.operator}</p>
    </div>
    <p>${x.oneLine}</p>
    <ul class="rows wide">${x.facts.map((f) => `
      <li><span class="k">${f[0]}</span><span class="v">${f[1]}</span></li>`).join("")}${x.rating && x.rating[2] ? `
      <li><span class="k">앱 평점</span><span class="v">${x.rating[0]} ${x.rating[1]}점 (평가 ${x.rating[2]}개)</span></li>` : ""}
    </ul>
    <div class="btnrow">
      <a class="btn" href="${encodeURI(SUP.detail[x.id].slug)}/">장점과 확인할 점 자세히</a>
      <a class="btn ghost" href="${x.link[1]}" rel="noopener nofollow">${x.link[0]} 열기</a>
    </div>
    <p class="hint">출처: ${x.src.map((l) => `<a href="${l[1]}" rel="noopener nofollow">${l[0]}</a>`).join(" · ")}</p>
  </section>`).join("\n")}
  <section class="card prose">
    <h2>고를 때 확인할 것</h2>
    <ul>
      <li>우리 가게 주소로 배송되는지. 대부분 지역마다 가능한 판매자와 상품이 다릅니다.</li>
      <li>무료배송 기준 금액과 주문 마감 시간. 하루 사용량이 적으면 배송비가 단가 차이보다 클 수 있습니다.</li>
      <li>가게 안까지 넣어 주는지, 문 앞에 두는지. 새벽 배송은 출입 방법을 미리 알려야 합니다.</li>
      <li>품질 문제가 생겼을 때 교환·환불 절차와 고객센터 운영 시간.</li>
      <li>첫 구매 쿠폰은 한 번뿐입니다. 평소 가격으로 비교하세요.</li>
    </ul>
    <p>단가를 정했다면 <a href="../menu-cost/">메뉴 원가·마진 계산기</a>로 메뉴별 원가율을 확인해 보세요.</p>
  </section>
  <section class="card faq">
    <h2>자주 묻는 질문</h2>
    <div><h3>사업자가 아니어도 살 수 있나요?</h3><p>대부분 사업자 회원을 대상으로 하고, 사업장 주소로만 배송하는 곳이 많습니다. 가입 조건은 업체마다 다르니 가입 화면에서 확인하세요.</p></div>
    <div><h3>오픈마켓과 직영몰, 거래처 전용 시스템은 뭐가 다른가요?</h3><p>오픈마켓은 여러 유통사가 입점해 있어 같은 상품의 가격을 비교할 수 있지만, 배송 조건이 판매자마다 다릅니다. 직영몰은 한 회사가 팔고 배송해 조건이 일정합니다. 거래처 전용 시스템은 유통사와 공급 계약을 맺은 사업자만 쓰는 주문 창구입니다.</p></div>
    <div><h3>왜 가격은 비교하지 않나요?</h3><p>식자재 가격은 날마다, 지역마다, 쿠폰에 따라 달라서 고정된 표로는 정확하지 않습니다. 실제 가격은 각 업체 앱에서 가게 주소를 넣고 확인하는 것이 맞습니다.</p></div>
  </section>`
  },

  /* ---------- 메뉴 원가 ---------- */
  {
    slug: "menu-cost", kind: "calc", short: "메뉴 원가·마진 계산기",
    title: "메뉴 원가·마진 계산기",
    tile: "재료 단가와 1인분 사용량을 넣으면 메뉴 원가율과 마진, 목표 원가율에 맞는 판매가를 계산합니다.",
    desc: "식당·카페 메뉴 원가 계산기. 재료 구매가와 1인분 사용량으로 원가율, 마진, 목표 원가율에 맞는 적정 판매가를 계산합니다.",
    foot: "재료비만 계산합니다. 인건비, 임대료, 수수료, 부가세는 포함하지 않았습니다. 입력한 내용은 이 기기에만 저장됩니다.",
    body: () => `<section class="hero">
    <span class="eyebrow">식당·카페 사장님용</span>
    <h1>메뉴 원가·마진 계산기</h1>
    <p class="lede">재료를 얼마에 사서 1인분에 얼마나 쓰는지 넣으면 원가율이 바로 나옵니다.</p>
  </section>
  <section class="card" aria-label="메뉴">
    <div class="grid2">
      <div class="field"><label for="mname">메뉴 이름</label>
        <div class="inputwrap"><input id="mname" type="text" value="김치찌개" style="text-align:left;font-size:17px" autocomplete="off"></div></div>
      <div class="field"><label for="price">판매가</label>
        <div class="inputwrap"><input id="price" class="mny" type="text" inputmode="numeric" value="9,000" autocomplete="off"><span class="unit">원</span></div></div>
    </div>
  </section>
  <section class="card" aria-label="재료">
    <h2>재료</h2>
    <p class="hint">산 가격과 산 양, 1인분에 쓰는 양을 넣으세요. 단위는 kg, g, L, ml, 개 중에서 고를 수 있습니다. 예: 10kg 한 박스를 89,000원에 사서 1인분에 80g을 쓴다면 구매량 10 kg, 사용량 80 g.</p>
    <div id="ings" class="ings"></div>
    <button type="button" class="btn ghost" id="add">재료 추가</button>
    ${(() => { const pp = pages.find((x) => x.slug === "prices"); return pp ? `<div class="field" id="pickwrap">
      <label for="pick">오늘 시세에서 재료 가져오기</label>
      <div class="inputwrap"><select id="pick" style="flex:1;font:inherit;font-size:16px;font-weight:600;border:0;background:transparent;color:inherit;padding:13px 0">
        <option value="">품목을 고르세요</option>${pp.lite.map(([cat, rows], ci) => `
        <optgroup label="${cat}">${rows.map((r, ri) => `<option value="${ci}-${ri}">${r[0].replace(/"/g, "")} ${Math.round(r[1]).toLocaleString("ko-KR")}원</option>`).join("")}</optgroup>`).join("")}
      </select></div>
      <p class="hint">${pp.home.dateK} 조사 전국 평균 가격입니다. 고르면 구매 가격과 단위가 채워지고, 1인분 사용량만 넣으면 됩니다. 실제 구매 가격으로 고쳐 쓰세요.</p>
      <script>window.PRICE_ROWS = ${JSON.stringify(pp.lite.map(([cat, rows]) => rows))};</script>
    </div>
    <button type="button" class="btn ghost" id="sync">시세에서 가져온 재료를 오늘 가격으로 바꾸기</button>
    <p class="hint" id="syncnote" hidden></p>` : ""; })()}
  </section>
  <section class="result" id="box" aria-live="polite">
    <span class="label">원가율</span>
    <span class="big" id="rate">0%</span>
    <span class="sub" id="sub"></span>
  </section>
  <section class="card">
    <h2>계산 내역</h2>
    <ul class="rows" id="rows"></ul>
  </section>
  <section class="card">
    <h2>저장한 메뉴</h2>
    <button type="button" class="btn" id="savemenu">이 메뉴 저장</button>
    <p class="hint" id="savenote">저장한 메뉴는 첫 화면의 "내 메뉴 원가"에 나오고, 시세가 바뀌면 원가율 변화를 함께 보여줍니다.</p>
    <ul class="rows" id="saved"></ul>
  </section>
  <section class="card">
    <h2>목표 원가율에 맞는 판매가</h2>
    <ul class="rows" id="targets"></ul>
    <p class="hint">지금 재료비를 그대로 두고 원가율을 맞추려면 받아야 하는 가격입니다.</p>
  </section>
  <section class="card prose">
    <h2>원가율은 어떻게 보나요</h2>
    <p>원가율은 판매가에서 재료비가 차지하는 비율입니다. 외식업에서는 흔히 30~35% 안팎을 기준으로 삼지만, 업종과 가격대에 따라 다릅니다. 재료비 비중이 높은 고깃집이나 횟집은 40%를 넘기도 하고, 카페 음료는 더 낮습니다.</p>
    <p>원가율이 높게 나오면 판매가를 올리거나, 1인분 사용량을 조정하거나, 더 싼 구매처를 찾는 세 가지 방법이 있습니다. 구매처는 <a href="../suppliers/">식자재 구매처 비교</a>에서 볼 수 있습니다.</p>
  </section>
  <section class="card faq">
    <h2>자주 묻는 질문</h2>
    <div><h3>손질하면 버리는 부분은 어떻게 넣나요?</h3><p>실제로 쓰는 양 기준으로 넣으세요. 양파 15kg을 사서 다듬고 13kg을 쓴다면 구매량에 13 kg을 넣으면 됩니다.</p></div>
    <div><h3>양념이나 육수처럼 여러 재료가 섞인 건요?</h3><p>한 번 만들 때 든 재료비 합계를 구매 가격에, 만들어진 양을 구매량에 넣으면 됩니다.</p></div>
    <div><h3>배달 수수료와 포장비는요?</h3><p>이 계산기는 재료비만 봅니다. 배달 메뉴는 포장 용기를 재료로 추가하고, 수수료는 남는 금액에서 따로 빼서 보세요.</p></div>
  </section>`,
    rawScript: `(function () {
  var KEY = "menu-cost-v1", MK = "menus-v1";
  var DEF = [["돼지고기 앞다리", 89000, 10, 80, "", "kg", "g"], ["김치", 22000, 10, 150, "", "kg", "g"], ["두부", 1500, 300, 75, "", "g", "g"], ["대파·양념", 5000, 1, 30, "", "kg", "g"], ["공깃밥(쌀)", 55000, 20, 110, "", "kg", "g"]];
  var UNITS = ["kg", "g", "L", "ml", "개"], F = { kg: 1000, L: 1000 };
  function f(u) { return F[u] || 1; }
  function dim(u) { return u === "kg" || u === "g" ? "w" : u === "L" || u === "ml" ? "v" : "c"; }
  /* 재료 한 줄의 1인분 금액. 단위 종류가 다르면 -1 */
  function rowCost(r) {
    if (!(r[2] > 0)) return 0;
    if (r[5] && r[6] && dim(r[5]) !== dim(r[6])) return -1;
    return r[1] / (r[2] * f(r[5])) * (r[3] * f(r[6]));
  }
  function opts(sel) { return UNITS.map(function (u) { return '<option' + (u === sel ? ' selected' : '') + '>' + u + '</option>'; }).join(""); }
  var box = document.getElementById("ings"), L = {};
  (window.PRICE_ROWS || []).forEach(function (g) { g.forEach(function (r) { L[r[0]] = r; }); });
  function $(id) { return document.getElementById(id); }
  function num(s) { return Number(String(s).replace(/[^0-9.]/g, "")) || 0; }
  function comma(n) { return n === "" ? "" : Number(n).toLocaleString("ko-KR"); }
  function won(n) { return Math.round(n).toLocaleString("ko-KR") + "원"; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function load(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function rowHtml(r, i) {
    var ref = r[4] || "";
    return '<div class="ing" data-i="' + i + '" data-ref="' + esc(ref) + '">' +
      '<div class="ing-head"><input class="nm" type="text" aria-label="재료 이름" placeholder="재료 이름" value="' + esc(r[0]) + '">' + (ref ? '<span class="linked">시세 연동</span>' : '') + '<button type="button" class="del" aria-label="이 재료 삭제">삭제</button></div>' +
      '<div class="ing-grid">' +
      '<label class="full">구매 가격<span class="inputwrap sm"><input class="mny pc" type="text" inputmode="numeric" value="' + comma(r[1]) + '"><span class="unit">원</span></span></label>' +
      '<label>구매량<span class="inputwrap sm"><input class="mny pu" type="text" inputmode="decimal" value="' + comma(r[2]) + '"><select class="un pun" aria-label="구매량 단위">' + opts(r[5]) + '</select></span></label>' +
      '<label>1인분 사용량<span class="inputwrap sm"><input class="mny us" type="text" inputmode="decimal" value="' + comma(r[3]) + '"><select class="un usn" aria-label="사용량 단위">' + opts(r[6]) + '</select></span></label>' +
      '</div><p class="ing-cost"></p></div>';
  }
  function read() {
    return Array.prototype.map.call(box.querySelectorAll(".ing"), function (el) {
      return [el.querySelector(".nm").value, num(el.querySelector(".pc").value), num(el.querySelector(".pu").value), num(el.querySelector(".us").value), el.getAttribute("data-ref") || "", el.querySelector(".pun").value, el.querySelector(".usn").value];
    });
  }
  /* 예전에 저장한 재료(단위 없이 g·ml·개 숫자)는 단위를 붙여 준다 */
  function norm(r) {
    if (r[5] && r[6]) return r;
    var kind = r[4] && L[r[4]] ? L[r[4]][3] : "g", o = r.slice(0, 5);
    if (kind === "개") { o[5] = "개"; o[6] = "개"; return o; }
    var big = kind === "ml" ? "L" : "kg";
    if (o[2] >= 1000) { o[2] = o[2] / 1000; o[5] = big; } else o[5] = kind;
    o[6] = kind; return o;
  }
  function draw(list) { box.innerHTML = list.map(norm).map(rowHtml).join(""); }
  function cur() { return { n: $("mname").value, p: num($("price").value), l: read() }; }
  function costOf(l) { var t = 0; l.forEach(function (r) { var c = rowCost(r); if (c > 0) t += c; }); return t; }
  function render() {
    var list = read(), price = num($("price").value), total = 0;
    Array.prototype.forEach.call(box.querySelectorAll(".ing"), function (el, i) {
      var r = list[i], c = rowCost(r);
      if (c > 0) total += c;
      el.querySelector(".ing-cost").textContent = c < 0 ? "구매량과 사용량의 단위 종류가 다릅니다 (무게, 부피, 개수)" : r[2] > 0 ? "1인분 " + won(c) : "구매량을 입력하세요";
    });
    var rate = price > 0 ? total / price * 100 : 0;
    $("box").className = "result" + (price > 0 && rate > 40 ? " minus" : "");
    $("rate").textContent = price > 0 ? rate.toFixed(1) + "%" : "판매가를 입력하세요";
    $("sub").textContent = price > 0 ? "한 그릇 팔면 재료비를 빼고 " + won(price - total) + " 남습니다" : "";
    $("rows").innerHTML =
      '<li><span class="k">판매가</span><span class="v">' + won(price) + '</span></li>' +
      '<li><span class="k">1인분 재료비</span><span class="v">' + won(total) + '</span></li>' +
      '<li class="sum"><span class="k">재료비를 뺀 금액</span><span class="v">' + won(price - total) + '</span></li>' +
      '<li><span class="k">하루 50그릇 팔 때 <small>재료비를 뺀 금액</small></span><span class="v">' + won((price - total) * 50) + '</span></li>';
    $("targets").innerHTML = [30, 35, 40].map(function (t) {
      var up = Math.ceil(total / (t / 100) / 100) * 100;
      return '<li><span class="k">원가율 ' + t + '%</span><span class="v">' + won(up) + '</span></li>';
    }).join("");
    store(KEY, cur());
  }
  function drawSaved() {
    var ms = load(MK) || [];
    $("saved").innerHTML = ms.map(function (m, i) {
      var rate = m.p > 0 ? (costOf(m.l || []) / m.p * 100).toFixed(1) + "%" : "-";
      return '<li><span class="k">' + esc(m.n || "이름 없는 메뉴") + ' <small>판매가 ' + won(m.p || 0) + ' · 원가율 ' + rate + '</small></span><span class="v"><button type="button" class="del" data-load="' + i + '">불러오기</button> <button type="button" class="del" data-drop="' + i + '">삭제</button></span></li>';
    }).join("");
  }
  var s = load(KEY), start = DEF;
  if (s && s.l && s.l.length) { start = s.l; $("mname").value = s.n || ""; $("price").value = comma(s.p || 0); }
  draw(start);
  document.addEventListener("input", function (e) {
    var t = e.target;
    if (t.classList && t.classList.contains("mny")) {
      var raw = String(t.value).replace(/[^0-9.]/g, "");
      if (raw !== "" && raw.slice(-1) !== ".") t.value = comma(raw);
    }
    render();
  });
  box.addEventListener("click", function (e) {
    if (e.target.classList.contains("del")) { var l = read(); l.splice(Number(e.target.closest(".ing").getAttribute("data-i")), 1); draw(l); render(); }
  });
  var pick = $("pick");
  if (pick) pick.addEventListener("change", function () {
    var v = pick.value.split("-"); if (v.length !== 2 || !window.PRICE_ROWS) return;
    var r = window.PRICE_ROWS[Number(v[0])][Number(v[1])]; if (!r) return;
    var l = read().filter(function (x) { return x[0] || x[1] || x[2] || x[3]; });
    var name = r[0], cut = name.lastIndexOf(" ("); if (cut > 0) name = name.slice(0, cut);
    l.push(norm([name, Math.round(r[1]), r[2], 0, r[0]])); draw(l); render(); pick.value = "";
    var u = box.querySelectorAll(".us"); u[u.length - 1].focus();
  });
  var sync = $("sync");
  if (sync) sync.addEventListener("click", function () {
    var l = read(), n = 0;
    l.forEach(function (r) { if (r[4] && L[r[4]] && Math.round(L[r[4]][1]) !== r[1]) { r[1] = Math.round(L[r[4]][1]); n++; } });
    draw(l); render();
    $("syncnote").hidden = false;
    $("syncnote").textContent = n ? "재료 " + n + "개의 가격을 오늘 시세로 바꿨습니다." : "바꿀 재료가 없습니다. 시세에서 가져온 재료만 바뀝니다.";
  });
  $("add").addEventListener("click", function () { var l = read(); l.push(["", 0, 0, 0, "", "kg", "g"]); draw(l); render(); var n = box.querySelectorAll(".nm"); n[n.length - 1].focus(); });
  $("savemenu").addEventListener("click", function () {
    var ms = load(MK) || [], c = cur(); if (!c.n) c.n = "이름 없는 메뉴";
    var i = -1; ms.forEach(function (m, k) { if (m.n === c.n) i = k; });
    if (i >= 0) ms[i] = c; else ms.push(c);
    store(MK, ms); drawSaved();
    $("savenote").textContent = '"' + c.n + '" 메뉴를 저장했습니다. 같은 이름으로 저장하면 덮어씁니다.';
  });
  $("saved").addEventListener("click", function (e) {
    var a = e.target.getAttribute("data-load"), d = e.target.getAttribute("data-drop"), ms = load(MK) || [];
    if (a != null && ms[a]) { $("mname").value = ms[a].n || ""; $("price").value = comma(ms[a].p || 0); draw(ms[a].l || []); render(); window.scrollTo(0, 0); }
    if (d != null && ms[d]) { ms.splice(Number(d), 1); store(MK, ms); drawSaved(); }
  });
  render(); drawSaved();
})();`
  },

  /* ---------- 연봉 실수령액 계산기 ---------- */
  {
    slug: "salary", kind: "calc", short: "연봉 실수령액 계산기",
    title: "2026 연봉 실수령액 계산기",
    tile: "연봉이나 월급을 넣으면 4대보험과 세금을 뺀 월 실수령액을 보여줍니다.",
    desc: "2026년 4대보험 요율과 근로소득 간이세액표를 반영한 연봉 실수령액 계산기. 국민연금, 건강보험, 소득세를 뺀 월급을 바로 확인하세요.",
    body: () => `<section class="hero">
    <span class="eyebrow">2026년 요율 반영</span>
    <h1>연봉 실수령액 계산기</h1>
    <p class="lede">4대보험과 소득세를 빼고 매달 통장에 들어오는 금액을 계산합니다.</p>
  </section>
  <section class="card" aria-label="입력">
    <fieldset><legend>기준 연도</legend>
      <div class="seg">
        <label><input type="radio" name="yr" value="2026" checked><span>2026년</span></label>
        <label><input type="radio" name="yr" value="2027"><span>2027년 (예상)</span></label>
      </div>
      <p class="note" id="yrnote" hidden>2027년은 확정된 국민연금 5%와 장기요양보험 인상만 반영한 예상입니다. 고용보험과 소득세는 2026년 기준 그대로 계산합니다.</p>
    </fieldset>
    <fieldset><legend>입력 기준</legend>
      <div class="seg">
        <label><input type="radio" name="mode" value="year" checked><span>연봉</span></label>
        <label><input type="radio" name="mode" value="month"><span>월급</span></label>
      </div>
    </fieldset>
    ${money("pay", "세전 금액", "4,000", "만원", "", [["3,000만", 3000], ["4,000만", 4000], ["5,000만", 5000], ["6,000만", 6000], ["8,000만", 8000], ["1억", 10000]])}
    <div class="grid2">
    ${stepper("family", "부양가족 수 (본인 포함)", 1, 1, 11, "")}
    ${stepper("kids", "8~20세 자녀 수", 0, 0, 10, "")}
    </div>
    ${money("nontax", "비과세 금액 (월)", "20", "만원", "식대는 월 20만원까지 세금을 내지 않습니다. 없으면 0을 넣으세요.")}
  </section>
  <section class="result" aria-live="polite">
    <span class="label">월 예상 실수령액</span>
    <span class="big" id="net">0원</span>
    <span class="sub" id="netsub"></span>
  </section>
  <section class="card">
    <h2>매달 빠지는 금액</h2>
    <ul class="rows" id="rows"></ul>
  </section>
  <section class="card prose">
    <h2>어떻게 계산하나요</h2>
    <p>2027년(예상)을 고르면 국민연금 5%, 장기요양보험 13.90%로 바꿔 계산합니다. 아래 설명은 2026년 기준입니다.</p>
    <p>4대보험은 2026년 근로자 부담 요율(국민연금 4.75%, 건강보험 3.595%, 장기요양보험은 건강보험료의 약 13.14%, 고용보험 0.9%)을 적용합니다. 국민연금은 월 659만원까지만 보험료를 매깁니다.</p>
    <p>소득세는 회사가 매달 떼는 기준인 근로소득 간이세액표(2026년 3월 시행분)의 계산 방식을 그대로 따릅니다. 지방소득세는 소득세의 10%입니다.</p>
  </section>
  <section class="card faq">
    <h2>자주 묻는 질문</h2>
    <div><h3>급여명세서와 금액이 조금 다른데요?</h3><p>회사마다 비과세 수당, 상여금 지급 방식, 건강보험 정산이 달라 차이가 날 수 있습니다. 소득세를 80%나 120%로 선택한 경우에도 달라집니다.</p></div>
    <div><h3>부양가족 수는 어떻게 세나요?</h3><p>본인을 포함해 연말정산에서 기본공제를 받는 가족 수입니다. 혼자라면 1명, 소득이 없는 배우자가 있으면 2명입니다.</p></div>
    <div><h3>여기서 뗀 세금이 최종 세금인가요?</h3><p>아닙니다. 매달 떼는 세금은 어림한 금액이고, 다음 해 연말정산에서 실제 세금과 비교해 돌려받거나 더 냅니다.</p></div>
  </section>`,
    script: `function render() {
  var mode = UI.radio("mode"), pay = UI.num("pay") * 10000;
  var annual = mode === "year" ? pay : pay * 12;
  var fam = UI.step("family"), kids = Math.min(UI.step("kids"), Math.max(0, fam - 1));
  document.getElementById("kids").textContent = kids;
  var y27 = UI.radio("yr") === "2027", R = y27 ? TAX.RATES_2027 : TAX.RATES;
  document.getElementById("yrnote").hidden = !y27;
  var r = TAX.netPay({ annual: annual, nontaxMonthly: UI.num("nontax") * 10000, family: fam, kids: kids, rates: R });
  var w = TAX.won;
  document.getElementById("net").textContent = w(Math.max(0, r.net));
  document.getElementById("netsub").textContent = annual > 0 ? "1년 합계 약 " + w(Math.max(0, r.net) * 12) + " · 세전 월 " + w(r.gross) : "세전 금액을 입력하세요.";
  var items = [["국민연금", (R.pension * 100) + "%", r.ins.pension], ["건강보험", "3.595%", r.ins.health], ["장기요양보험", "건강보험료의 " + (R.careOfHealth * 100).toFixed(2) + "%", r.ins.care],
    ["고용보험", "0.9%", r.ins.employ], ["소득세", "간이세액표", r.incomeTax], ["지방소득세", "소득세의 10%", r.localTax]];
  var html = items.map(function (i) { return '<li><span class="k">' + i[0] + ' <small>' + i[1] + '</small></span><span class="v">' + w(i[2]) + '</span></li>'; }).join("");
  html += '<li class="sum"><span class="k">공제 합계</span><span class="v">' + w(r.deduct) + '</span></li>';
  document.getElementById("rows").innerHTML = html;
}
UI.init(render);`
  },

  /* ---------- 연말정산 ---------- */
  {
    slug: "year-end-tax", kind: "calc", short: "연말정산 환급액 계산기",
    title: "연말정산 예상 환급액 계산기",
    tile: "총급여와 카드 사용액, 월세 등을 넣어 환급액 또는 추가 납부액을 미리 봅니다.",
    desc: "총급여, 신용카드 사용액, 연금저축, 월세 등 주요 항목으로 연말정산 예상 환급액과 추가 납부 세액을 미리 계산합니다.",
    foot: "주요 공제 항목만 반영한 어림 계산입니다. 주택자금, 중소기업 취업자 감면 등은 포함하지 않았으며 실제 결과는 국세청 홈택스 연말정산 미리보기로 확인하세요.",
    body: () => `<section class="hero">
    <span class="eyebrow">13월의 월급 미리 보기</span>
    <h1>연말정산 환급액 계산기</h1>
    <p class="lede">주요 항목만 넣어도 돌려받을지, 더 낼지 대략 알 수 있습니다.</p>
  </section>
  <section class="card" aria-label="입력">
    ${money("total", "총급여 (연봉에서 비과세를 뺀 금액)", "5,000", "만원", "", [["3,000만", 3000], ["4,000만", 4000], ["5,000만", 5000], ["7,000만", 7000], ["1억", 10000]])}
    <div class="grid2">
    ${stepper("family", "부양가족 수 (본인 포함)", 1, 1, 11, "")}
    ${stepper("kids", "8세 이상 자녀 수", 0, 0, 10, "")}
    </div>
    <div class="grid2">
    ${money("credit", "신용카드 (연)", "1,500", "만원", "")}
    ${money("debit", "체크카드·현금영수증 (연)", "500", "만원", "")}
    </div>
    <details class="more">
      <summary>공제 항목 더 넣기</summary>
      <div class="inner">
        <div class="grid2">
        ${money("market", "전통시장·대중교통 (연)", "", "만원", "")}
        ${money("rent", "월세 낸 금액 (연)", "", "만원", "무주택 세대주, 총급여 8,000만원 이하")}
        ${money("psave", "연금저축 납입액 (연)", "", "만원", "600만원까지")}
        ${money("irp", "IRP 납입액 (연)", "", "만원", "연금저축과 합쳐 900만원까지")}
        ${money("medical", "의료비 (연)", "", "만원", "총급여의 3%를 넘는 금액만 공제")}
        ${money("edu", "교육비 (연)", "", "만원", "")}
        ${money("ins", "보장성 보험료 (연)", "", "만원", "100만원까지")}
        ${money("don", "기부금 (연)", "", "만원", "")}
        </div>
        ${money("paid", "올해 월급에서 뗀 소득세 합계", "", "만원", "비워 두면 간이세액표 기준으로 자동 계산합니다. 급여명세서의 소득세를 모두 더한 금액입니다.")}
      </div>
    </details>
  </section>
  <section class="result" id="box" aria-live="polite">
    <span class="label" id="rlabel">예상 환급액</span>
    <span class="big" id="refund">0원</span>
    <span class="sub" id="rsub"></span>
  </section>
  <section class="card">
    <h2>계산 내역</h2>
    <ul class="rows" id="rows"></ul>
    <p class="hint" id="tip"></p>
  </section>
  <section class="card faq">
    <h2>자주 묻는 질문</h2>
    <div><h3>신용카드를 얼마나 써야 공제받나요?</h3><p>카드와 현금영수증 사용액이 총급여의 25%를 넘어야 하고, 넘는 금액에 대해서만 공제됩니다. 공제율은 신용카드 15%, 체크카드와 현금영수증 30%, 전통시장과 대중교통 40%입니다.</p></div>
    <div><h3>환급액을 늘리는 가장 쉬운 방법은?</h3><p>연말 전에 할 수 있는 것은 연금저축과 IRP 납입입니다. 합쳐서 900만원까지 납입액의 13.2%(총급여 5,500만원 이하는 16.5%)를 세금에서 빼줍니다.</p></div>
    <div><h3>월세 세액공제 조건은?</h3><p>총급여 8,000만원 이하 무주택 세대주가 국민주택규모 또는 기준시가 4억원 이하 주택에 살면서 전입신고를 한 경우, 연 1,000만원까지 월세의 15%(총급여 5,500만원 이하는 17%)를 공제받습니다.</p></div>
  </section>`,
    script: `function render() {
  var M = 10000, w = TAX.won;
  var fam = UI.step("family"), kids = Math.min(UI.step("kids"), Math.max(0, fam - 1));
  document.getElementById("kids").textContent = kids;
  var paidEl = document.getElementById("paid");
  var o = { total: UI.num("total") * M, family: fam, kids: kids, credit: UI.num("credit") * M, debit: UI.num("debit") * M,
    market: UI.num("market") * M, rent: UI.num("rent") * M, pensionSaving: UI.num("psave") * M, irp: UI.num("irp") * M,
    medical: UI.num("medical") * M, education: UI.num("edu") * M, insurancePremium: UI.num("ins") * M, donation: UI.num("don") * M,
    paid: paidEl.value.trim() === "" ? null : UI.num("paid") * M };
  var box = document.getElementById("box");
  if (o.total <= 0) {
    box.className = "result";
    document.getElementById("rlabel").textContent = "예상 환급액";
    document.getElementById("refund").textContent = "0원";
    document.getElementById("rsub").textContent = "총급여를 입력하세요.";
    document.getElementById("rows").innerHTML = ""; document.getElementById("tip").textContent = "";
    return;
  }
  var r = TAX.yearEnd(o);
  var plus = r.refund >= 0;
  box.className = "result " + (plus ? "plus" : "minus");
  document.getElementById("rlabel").textContent = plus ? "예상 환급액 (돌려받는 돈)" : "예상 추가 납부액 (더 내는 돈)";
  document.getElementById("refund").textContent = w(Math.abs(r.refund));
  document.getElementById("rsub").textContent = "지방소득세 포함 · 이미 낸 세금 " + w(r.paidIncome + r.paidLocal);
  var rows = [["근로소득공제", r.earnedDeduction], ["인적공제", r.personal], ["국민연금 보험료 공제", r.pensionYear],
    ["건강·고용보험료 공제", r.healthYear], ["신용카드 등 소득공제", r.card], ["과세표준", r.base, 1], ["산출세액", r.tax, 1]];
  r.credits.forEach(function (c) { rows.push([c.name, c.amount]); });
  rows.push(["결정세액 (소득세)", r.finalIncome, 1], ["지방소득세", r.finalLocal], ["이미 낸 소득세", r.paidIncome], ["이미 낸 지방소득세", r.paidLocal]);
  document.getElementById("rows").innerHTML = rows.map(function (x) {
    return '<li' + (x[2] ? ' class="sum"' : '') + '><span class="k">' + x[0] + '</span><span class="v">' + w(x[1]) + '</span></li>';
  }).join("");
  document.getElementById("tip").textContent = "현재 과세표준 구간의 세율은 " + Math.round(r.rate * 100) + "%입니다. 소득공제가 100만원 늘면 세금이 약 " + w(M * 100 * r.rate * 1.1) + " 줄어듭니다.";
}
UI.init(render);`
  },

  /* ---------- 3.3% ---------- */
  {
    slug: "freelancer-tax", kind: "calc", short: "프리랜서 3.3% 세금 계산기",
    title: "프리랜서 3.3% 세금 계산기",
    tile: "계약 금액에서 3.3%를 뗀 실수령액, 또는 받을 금액에 맞는 계약 금액을 계산합니다.",
    desc: "프리랜서·아르바이트 3.3% 원천징수 세금 계산기. 계약 금액에서 소득세 3%와 지방소득세 0.3%를 뺀 실수령액과 역계산을 지원합니다.",
    body: () => `<section class="hero">
    <span class="eyebrow">사업소득 원천징수</span>
    <h1>프리랜서 3.3% 세금 계산기</h1>
    <p class="lede">외주비, 강의료, 아르바이트비에서 3.3%를 떼면 얼마가 들어오는지 계산합니다.</p>
  </section>
  <section class="card" aria-label="입력">
    <fieldset><legend>입력하는 금액</legend>
      <div class="seg">
        <label><input type="radio" name="mode" value="gross" checked><span>세전 (계약 금액)</span></label>
        <label><input type="radio" name="mode" value="net"><span>세후 (받을 금액)</span></label>
      </div>
    </fieldset>
    ${money("amt", "금액", "1,000,000", "원", "", [["50만", 500000], ["100만", 1000000], ["200만", 2000000], ["300만", 3000000], ["500만", 5000000]])}
  </section>
  <section class="result" aria-live="polite">
    <span class="label" id="rlabel">실수령액</span>
    <span class="big" id="out">0원</span>
    <span class="sub" id="sub"></span>
  </section>
  <section class="card">
    <h2>계산 내역</h2>
    <ul class="rows" id="rows"></ul>
  </section>
  <section class="card prose">
    <h2>3.3%는 무엇인가요</h2>
    <p>회사에 소속되지 않고 일한 대가(사업소득)를 받을 때, 주는 쪽이 소득세 3%와 지방소득세 0.3%를 미리 떼고 지급합니다. 뗀 세금은 주는 쪽이 대신 국세청에 냅니다.</p>
    <p>이 3.3%는 미리 낸 세금입니다. 다음 해 5월 종합소득세 신고 때 실제 세금을 계산해서, 미리 낸 금액이 더 많으면 돌려받습니다. 소득이 적은 프리랜서는 환급받는 경우가 많습니다.</p>
  </section>
  <section class="card faq">
    <h2>자주 묻는 질문</h2>
    <div><h3>금액이 작으면 세금을 안 떼나요?</h3><p>소득세가 1,000원 미만이면 떼지 않습니다. 지급액 기준으로 약 33,330원 이하일 때입니다.</p></div>
    <div><h3>3.3%와 8.8%는 뭐가 다른가요?</h3><p>계속 반복하는 일은 사업소득으로 3.3%를 뗍니다. 한두 번 하는 강연이나 원고료 같은 기타소득은 필요경비 60%를 뺀 금액의 22%, 즉 지급액의 8.8%를 뗍니다.</p></div>
    <div><h3>4대보험도 빠지나요?</h3><p>3.3%를 떼는 프리랜서 계약에서는 회사가 4대보험을 떼지 않습니다. 국민연금과 건강보험은 지역가입자로 따로 냅니다.</p></div>
  </section>`,
    script: `function calc(g) {
  var it = TAX.floor10(g * 0.03);
  if (it < 1000) it = 0;
  var lt = TAX.floor10(it * 0.1);
  return { gross: g, income: it, local: lt, net: g - it - lt };
}
function render() {
  var mode = UI.radio("mode"), v = UI.num("amt"), w = TAX.won, r;
  if (mode === "gross") r = calc(v);
  else {
    var g = Math.round(v / 0.967); r = calc(g);
    for (var i = 0; i < 40 && r.net < v; i++) { g += 10; r = calc(g); }
    if (calc(v).income === 0) r = calc(v);
  }
  document.getElementById("rlabel").textContent = mode === "gross" ? "실수령액" : "필요한 계약 금액 (세전)";
  document.getElementById("out").textContent = w(mode === "gross" ? r.net : r.gross);
  document.getElementById("sub").textContent = v > 0 ? (mode === "gross" ? "떼는 세금 " + w(r.income + r.local) : "이 금액으로 계약하면 " + w(r.net) + "을 받습니다") : "금액을 입력하세요.";
  document.getElementById("rows").innerHTML =
    '<li><span class="k">계약 금액 (세전)</span><span class="v">' + w(r.gross) + '</span></li>' +
    '<li><span class="k">소득세 <small>3%</small></span><span class="v">' + w(r.income) + '</span></li>' +
    '<li><span class="k">지방소득세 <small>소득세의 10%</small></span><span class="v">' + w(r.local) + '</span></li>' +
    '<li class="sum"><span class="k">실수령액</span><span class="v">' + w(r.net) + '</span></li>';
}
UI.init(render);`
  },

  /* ---------- 육아휴직 ---------- */
  {
    slug: "parental-leave", kind: "calc", short: "육아휴직 급여 계산기",
    title: "2026 육아휴직 급여 계산기",
    tile: "일반, 6+6 부모육아휴직제, 한부모 기준으로 달마다 받는 급여와 총액을 계산합니다.",
    desc: "2026년 기준 육아휴직 급여를 월별로 계산합니다. 일반, 6+6 부모육아휴직제, 한부모 기준을 지원합니다.",
    foot: "휴직을 달 중간에 시작하거나 끝내면 날짜 수에 맞춰 달라지고, 휴직 중 회사에서 받는 돈이 있으면 줄어들 수 있습니다. 확정 금액은 고용24(www.work24.go.kr) 또는 고용노동부 상담센터 1350에서 확인하세요.",
    body: () => `<section class="hero">
    <span class="eyebrow">2026년 지급 기준</span>
    <h1>육아휴직 급여 계산기</h1>
    <p class="lede">월 통상임금과 휴직 기간을 넣으면 달마다 받는 금액과 총액을 보여줍니다.</p>
  </section>
  <section class="card" aria-label="입력">
    ${money("wage", "월 통상임금 (세전)", "300", "만원", "기본급에 매달 고정으로 받는 수당을 더한 금액입니다. 성과급과 연장근로수당은 빼고 넣으세요.")}
    <fieldset><legend>적용 기준</legend>
      <div class="seg">
        <label><input type="radio" name="type" value="general" checked><span>일반</span></label>
        <label><input type="radio" name="type" value="six"><span>6+6 부모</span></label>
        <label><input type="radio" name="type" value="single"><span>한부모</span></label>
      </div>
      <p class="hint" id="typehint"></p>
    </fieldset>
    <div class="field">
      <div class="rangehead"><label for="months">휴직 기간</label><output id="monthsout" for="months">12개월</output></div>
      <input id="months" type="range" min="1" max="18" step="1" value="12">
      <p class="note" id="longnote" hidden>13개월부터는 부모가 각각 3개월 이상 육아휴직을 쓰거나, 한부모 또는 중증 장애아동 부모일 때만 급여가 나옵니다.</p>
    </div>
  </section>
  <section class="result" aria-live="polite">
    <span class="label">휴직 기간 동안 받는 총액</span>
    <span class="big" id="total">0원</span>
    <span class="sub" id="avg"></span>
  </section>
  <section class="card">
    <h2>달마다 받는 금액</h2>
    <ol class="bars" id="rows"></ol>
    <p class="hint">육아휴직 급여는 소득세를 떼지 않습니다. 휴직 중 4대 보험료는 따로 정산되므로 실제 통장에 들어오는 돈은 조금 다를 수 있습니다.</p>
  </section>
  <section class="card">
    <h2>2026년 월 상한액</h2>
    <div class="tablewrap"><table>
      <thead><tr><th>휴직 개월</th><th>지급률</th><th>일반</th><th>6+6 부모</th><th>한부모</th></tr></thead>
      <tbody>
        <tr><td>1~2개월</td><td>100%</td><td>250만</td><td>250만</td><td>300만</td></tr>
        <tr><td>3개월</td><td>100%</td><td>250만</td><td>300만</td><td>300만</td></tr>
        <tr><td>4개월</td><td>100%</td><td>200만</td><td>350만</td><td>200만</td></tr>
        <tr><td>5개월</td><td>100%</td><td>200만</td><td>400만</td><td>200만</td></tr>
        <tr><td>6개월</td><td>100%</td><td>200만</td><td>450만</td><td>200만</td></tr>
        <tr><td>7개월 이후</td><td>80%</td><td>160만</td><td>160만</td><td>160만</td></tr>
      </tbody>
    </table></div>
    <p class="hint">하한액은 모든 구간에서 월 70만원입니다.</p>
  </section>
  <section class="card faq">
    <h2>자주 묻는 질문</h2>
    <div><h3>6+6 부모육아휴직제는 누가 받을 수 있나요?</h3><p>자녀가 태어난 지 18개월 안에 부모가 모두 육아휴직을 쓰면 됩니다. 동시에 쓰든 차례로 쓰든 상관없고, 부모 각자의 첫 6개월에 높은 상한액이 적용됩니다.</p></div>
    <div><h3>사후지급금은 없어졌나요?</h3><p>네. 2025년부터 복직 후에 나눠 받던 25%가 없어져서 휴직 중에 매달 전액을 받습니다.</p></div>
    <div><h3>급여는 자동으로 들어오나요?</h3><p>아닙니다. 고용24나 고용센터에서 직접 신청해야 합니다. 휴직을 시작하고 1개월이 지난 뒤부터 신청할 수 있습니다.</p></div>
    <div><h3>통상임금이 얼마인지 모르겠어요.</h3><p>급여명세서에서 기본급과 매달 같은 금액으로 나오는 수당(직책수당, 식대 등)을 더하면 됩니다. 정확한 금액은 회사 인사 담당자에게 확인하세요.</p></div>
  </section>`,
    script: `var CAPS = { general: [250, 250, 250, 200, 200, 200], six: [250, 250, 300, 350, 400, 450], single: [300, 300, 300, 200, 200, 200] };
var HINTS = { general: "부모 중 한 사람만 쓰거나, 6+6 조건에 해당하지 않을 때의 기준입니다.",
  six: "자녀 생후 18개월 안에 부모가 모두 육아휴직을 쓸 때, 각자 첫 6개월에 적용됩니다.",
  single: "한부모 근로자는 첫 3개월 상한액이 300만원입니다." };
function monthPay(wage, type, m) {
  var rate = m <= 6 ? 1 : 0.8, cap = m <= 6 ? CAPS[type][m - 1] : 160;
  var raw = wage * rate, pay = raw, why = m <= 6 ? "통상임금 100%" : "통상임금 80%";
  if (raw > cap) { pay = cap; why = "상한액 적용"; }
  if (pay < 70) { pay = 70; why = "하한액 적용"; }
  return { pay: pay, why: why };
}
function render() {
  var wage = UI.num("wage"), months = Number(document.getElementById("months").value), type = UI.radio("type");
  var w = function (man) { return TAX.won(man * 10000); };
  document.getElementById("monthsout").textContent = months + "개월";
  document.getElementById("typehint").textContent = HINTS[type];
  document.getElementById("longnote").hidden = months <= 12;
  var list = document.getElementById("rows");
  if (wage <= 0) { list.innerHTML = ""; document.getElementById("total").textContent = "0원"; document.getElementById("avg").textContent = "월 통상임금을 입력하세요."; return; }
  var total = 0, items = [], max = 0;
  for (var m = 1; m <= months; m++) { var r = monthPay(wage, type, m); total += r.pay; items.push(r); if (r.pay > max) max = r.pay; }
  list.innerHTML = items.map(function (r, i) {
    return '<li><span class="m">' + (i + 1) + '개월</span><div class="topline"><span class="amt">' + w(r.pay) + '</span><span class="why">' + r.why +
      '</span></div><div class="track"><div class="bar" style="width:' + (r.pay / max * 100).toFixed(1) + '%"></div></div></li>';
  }).join("");
  document.getElementById("total").textContent = w(total);
  document.getElementById("avg").textContent = months + "개월 동안 월평균 " + w(total / months);
}
UI.init(render);`
  },

  /* ---------- 연봉 실수령액 표 ---------- */
  {
    slug: "salary-table", kind: "info", short: "2026 연봉 실수령액 표",
    title: "2026년 연봉 실수령액 표",
    tile: "연봉 2,000만원부터 2억원까지, 4대보험과 세금을 뺀 월 실수령액을 한 표로 정리했습니다.",
    desc: "2026년 연봉 실수령액 표. 연봉 2,000만원부터 2억원까지 국민연금, 건강보험, 소득세를 뺀 월 실수령액을 한눈에 확인하세요.",
    foot: "부양가족 1명(본인), 비과세 식대 월 20만원, 연봉을 12개월로 나눠 받는 경우를 가정한 예상 금액입니다.",
    body: () => `<section class="hero">
    <span class="eyebrow">2026년 요율 반영</span>
    <h1>2026년 연봉 실수령액 표</h1>
    <p class="lede">연봉별로 매달 통장에 들어오는 금액입니다. 부양가족 1명(본인), 비과세 식대 월 20만원 기준입니다.</p>
  </section>
  <section class="card">
    <h2>연봉별 월 실수령액</h2>
    <div class="tablewrap"><table>
      <thead><tr><th>연봉</th><th>월 실수령액</th><th>공제 합계</th><th>국민연금</th><th>건강보험</th><th>장기요양</th><th>고용보험</th><th>소득세</th><th>지방소득세</th></tr></thead>
      <tbody>
          ${salaryRows()}
      </tbody>
    </table></div>
    <p class="hint">단위: 원. 표가 넓으면 옆으로 밀어서 보세요.</p>
    <p>가족 수나 비과세 금액이 다르면 <a href="../salary/">연봉 실수령액 계산기</a>에서 내 조건으로 계산해 보세요.</p>
  </section>
  <section class="card prose">
    <h2>표 읽는 법</h2>
    <ul>
      <li>국민연금은 월 659만원까지만 보험료를 매겨서, 연봉 약 8,150만원부터는 금액이 같습니다.</li>
      <li>소득세는 회사가 매달 떼는 근로소득 간이세액표 기준이며, 연말정산에서 실제 세금과 정산합니다.</li>
      <li>부양가족이 많을수록 소득세가 줄어 실수령액이 늘어납니다.</li>
    </ul>
  </section>
  <section class="card faq">
    <h2>자주 묻는 질문</h2>
    <div><h3>2025년보다 실수령액이 줄었나요?</h3><p>같은 연봉이라면 조금 줄었습니다. 2026년부터 국민연금 근로자 부담이 4.5%에서 4.75%로, 건강보험이 3.545%에서 3.595%로 올랐기 때문입니다.</p></div>
    <div><h3>상여금이나 성과급이 있으면요?</h3><p>이 표는 연봉을 12로 나눠 매달 같은 금액을 받는다고 가정합니다. 상여금을 따로 받으면 달마다 실수령액이 달라지지만 1년 합계는 비슷합니다.</p></div>
  </section>`
  },

  /* ---------- 2027 예상 ---------- */
  {
    slug: "salary-2027", kind: "info", short: "2027 연봉 실수령액 예상",
    title: "2027년 연봉 실수령액 표 (예상)",
    tile: "국민연금 5% 인상 등을 반영해 2027년 월급이 2026년보다 얼마나 줄어드는지 연봉별로 비교했습니다.",
    desc: "2027년 연봉 실수령액 예상 표. 국민연금 10% 인상과 장기요양보험 인상을 반영해 2026년 대비 월 실수령액이 얼마나 줄어드는지 연봉별로 비교합니다.",
    foot: "부양가족 1명(본인), 비과세 식대 월 20만원 가정. 2027년 금액은 예상이며, 고용보험 요율·국민연금 상한액(2027년 7월~)·간이세액표가 확정되면 달라질 수 있습니다.",
    body: () => `<section class="hero">
    <span class="eyebrow">예상 · ${UPDATED} 기준</span>
    <h1>2027년 연봉 실수령액 표</h1>
    <p class="lede">같은 연봉이라면 2027년에는 월급이 조금 줄어듭니다. 지금까지 정해진 요율로 미리 계산했습니다.</p>
  </section>
  <section class="result">
    <span class="label">연봉 5,000만원이면 2026년보다</span>
    <span class="big">월 ${won(diff27(5000))}원 감소</span>
    <span class="sub">1년에 약 ${won(diff27(5000) * 12)}원 · 국민연금과 장기요양보험 인상분</span>
  </section>
  <section class="card">
    <h2>2027년에 바뀌는 것</h2>
    <ul class="rows">
      <li><span class="k">국민연금 (근로자) <small>법으로 확정</small></span><span class="v">4.75% → 5%</span></li>
      <li><span class="k">건강보험 (근로자) <small>동결 결정</small></span><span class="v">3.595% 그대로</span></li>
      <li><span class="k">장기요양보험 <small>건강보험료 대비</small></span><span class="v">13.14% → 13.90%</span></li>
      <li><span class="k">고용보험 (근로자) <small>인상안 확정 전</small></span><span class="v">0.9%로 계산</span></li>
      <li><span class="k">소득세 <small>간이세액표 개정 전</small></span><span class="v">2026년 기준</span></li>
    </ul>
    <p class="note">고용보험 실업급여 요율을 근로자 1.0%로 올리는 안이 추진 중입니다. 확정되면 월급 300만원 기준으로 월 3,000원이 더 빠집니다.</p>
  </section>
  <section class="card">
    <h2>연봉별 월 실수령액 비교</h2>
    <div class="tablewrap"><table>
      <thead><tr><th>연봉</th><th>2026년</th><th>2027년 예상</th><th>월 차이</th><th>연 차이</th><th>국민연금</th><th>건강보험</th><th>장기요양</th></tr></thead>
      <tbody>
          ${rows2027()}
      </tbody>
    </table></div>
    <p class="hint">단위: 원. 국민연금·건강보험·장기요양은 2027년 예상 월 보험료입니다. 표가 넓으면 옆으로 밀어서 보세요.</p>
    <p>내 조건으로 보려면 <a href="../salary/">연봉 실수령액 계산기</a>에서 기준 연도를 2027년으로 바꿔 보세요.</p>
  </section>
  <section class="card faq">
    <h2>자주 묻는 질문</h2>
    <div><h3>국민연금은 언제까지 오르나요?</h3><p>2026년 9.5%에서 시작해 해마다 0.5%포인트씩 올라 2033년에 13%가 됩니다. 직장인은 절반을 내므로 본인 부담은 해마다 0.25%포인트씩 늘어납니다.</p></div>
    <div><h3>연봉이 높으면 덜 줄어드는 이유는?</h3><p>국민연금은 월 659만원까지만 보험료를 매깁니다. 그 이상 받는 사람은 국민연금 인상분이 월 16,480원으로 같습니다.</p></div>
    <div><h3>이 표는 언제 확정되나요?</h3><p>고용보험 요율과 세법 개정은 보통 12월에, 간이세액표는 다음 해 2월쯤 확정됩니다. 확정되는 대로 표를 고칩니다.</p></div>
  </section>`
  },

  /* ---------- 4대보험 요율 ---------- */
  {
    slug: "insurance-rates", kind: "info", short: "2026 4대보험 요율표",
    title: "2026년 4대보험 요율표",
    tile: "국민연금, 건강보험, 장기요양, 고용보험의 근로자·회사 부담 요율과 월급별 보험료.",
    desc: "2026년 4대보험 요율 정리. 국민연금 9.5%, 건강보험 7.19%, 장기요양보험, 고용보험의 근로자·사업주 부담과 월급별 보험료 표.",
    foot: "근로자 부담 보험료는 10원 미만을 버린 예상 금액입니다. 건강보험료는 다음 해 4월에 실제 보수로 정산됩니다.",
    body: () => `<section class="hero">
    <span class="eyebrow">2026년 적용</span>
    <h1>2026년 4대보험 요율표</h1>
    <p class="lede">월급에서 빠지는 4대보험, 올해 요율과 월급별 금액을 정리했습니다.</p>
  </section>
  <section class="result">
    <span class="label">근로자가 부담하는 요율 합계</span>
    <span class="big">월급의 약 9.72%</span>
    <span class="sub">국민연금 4.75% + 건강보험 3.595% + 장기요양 0.4724% + 고용보험 0.9%</span>
  </section>
  <section class="card">
    <h2>보험별 요율</h2>
    <div class="tablewrap"><table>
      <thead><tr><th>보험</th><th>근로자</th><th>회사</th><th>합계</th></tr></thead>
      <tbody>
        <tr><td>국민연금</td><td class="em">4.75%</td><td>4.75%</td><td>9.5%</td></tr>
        <tr><td>건강보험</td><td class="em">3.595%</td><td>3.595%</td><td>7.19%</td></tr>
        <tr><td>장기요양보험</td><td class="em">0.4724%</td><td>0.4724%</td><td>0.9448%</td></tr>
        <tr><td>고용보험 (실업급여)</td><td class="em">0.9%</td><td>0.9%</td><td>1.8%</td></tr>
        <tr><td>산재보험</td><td class="em">없음</td><td>업종별</td><td>업종별</td></tr>
      </tbody>
    </table></div>
    <p class="hint">장기요양보험료는 건강보험료의 약 13.14%로 계산합니다. 회사는 고용보험에서 고용안정·직업능력개발 사업 보험료(0.25~0.85%)를 추가로 냅니다.</p>
  </section>
  <section class="card">
    <h2>2026년에 달라진 점</h2>
    <ul class="rows">
      <li><span class="k">국민연금 요율 <small>1월부터</small></span><span class="v">9% → 9.5%</span></li>
      <li><span class="k">건강보험 요율 <small>1월부터</small></span><span class="v">7.09% → 7.19%</span></li>
      <li><span class="k">장기요양보험 요율 <small>1월부터</small></span><span class="v">0.9182% → 0.9448%</span></li>
      <li><span class="k">국민연금 기준소득월액 상한 <small>7월부터</small></span><span class="v">637만 → 659만원</span></li>
      <li><span class="k">국민연금 기준소득월액 하한 <small>7월부터</small></span><span class="v">40만 → 41만원</span></li>
    </ul>
    <p class="hint">국민연금 요율은 2033년 13%가 될 때까지 해마다 0.5%포인트씩 오를 예정입니다.</p>
  </section>
  <section class="card">
    <h2>월급별 근로자 부담 보험료</h2>
    <div class="tablewrap"><table>
      <thead><tr><th>월급 (비과세 제외)</th><th>국민연금</th><th>건강보험</th><th>장기요양</th><th>고용보험</th><th>합계</th></tr></thead>
      <tbody>
        ${[200, 250, 300, 350, 400, 450, 500, 600, 700, 800, 1000].map(insRow).join("\n        ")}
      </tbody>
    </table></div>
    <p class="hint">단위: 원. 월급 659만원 이상은 국민연금 보험료가 313,020원으로 같습니다.</p>
    <p>소득세까지 뺀 금액은 <a href="../salary/">연봉 실수령액 계산기</a>에서 확인하세요.</p>
  </section>
  <section class="card faq">
    <h2>자주 묻는 질문</h2>
    <div><h3>4대보험은 어떤 금액에 매기나요?</h3><p>식대 같은 비과세 수당을 뺀 월 보수에 매깁니다. 국민연금은 그 금액에 상한(659만원)과 하한(41만원)이 있습니다.</p></div>
    <div><h3>프리랜서도 4대보험을 내나요?</h3><p>3.3%를 떼는 프리랜서는 회사에서 4대보험을 떼지 않습니다. 대신 지역가입자로 국민연금 9.5%와 건강보험료를 전액 본인이 냅니다.</p></div>
    <div><h3>건강보험료가 4월에 더 빠지는 이유는?</h3><p>건강보험료는 전년도 보수로 먼저 매긴 뒤, 다음 해 4월에 실제 보수와 비교해 차액을 정산하기 때문입니다.</p></div>
  </section>`
  }
];

/* ---------- 구매처별 상세 페이지 ---------- */
pages.push(...SUP.list.map((x) => {
  const dt = SUP.detail[x.id], nm = x.name;
  return {
    slug: "suppliers/" + dt.slug, kind: "item", short: nm + " 장단점",
    title: `${nm} 장단점과 이용 전 확인할 점 (배송비·주문 마감)`,
    desc: `${nm}(${x.type})의 특징, 배송 조건, 장점과 주문 전에 확인할 점을 공개 자료 기준으로 정리했습니다. ${x.oneLine}.`,
    foot: `${nm}의 공식 소개, 앱 소개, 보도 등 공개 자료를 ${dt.checked}에 확인해 정리했습니다. 직접 이용한 후기가 아니며 이 업체로부터 대가를 받지 않았습니다. 조건은 수시로 바뀌니 주문 전에 ${nm}에서 다시 확인하세요.`,
    faq: dt.faq,
    body: () => `<section class="hero">
    <span class="eyebrow">${x.type} · ${dt.checked} 확인</span>
    <h1>${nm} 장단점과 이용 전 확인할 점</h1>
    <p class="lede">${x.oneLine}. 공개 자료에서 확인한 내용만 정리했고, 직접 이용한 후기가 아닙니다.</p>
  </section>
  <section class="card">
    <h2>한눈에 보기</h2>
    <ul class="rows wide"><li><span class="k">운영</span><span class="v">${x.operator}</span></li>${x.facts.map((f) => `
      <li><span class="k">${f[0]}</span><span class="v">${f[1]}</span></li>`).join("")}${x.rating && x.rating[2] ? `
      <li><span class="k">앱 평점</span><span class="v">${x.rating[0]} ${x.rating[1]}점 (평가 ${x.rating[2]}개)</span></li>` : ""}
      <li class="sum"><span class="k">이런 때 먼저 볼 곳</span><span class="v">${x.fit}</span></li>
    </ul>
    <a class="btn" href="${x.link[1]}" rel="noopener nofollow">${x.link[0]} 열기</a>
  </section>
  <section class="card prose">
    <h2>공개 자료로 본 장점</h2>
    <ul>${dt.good.map((t) => `<li>${t}</li>`).join("")}</ul>
  </section>
  <section class="card prose">
    <h2>주문 전에 확인할 점</h2>
    <ul>${dt.check.map((t) => `<li>${t}</li>`).join("")}</ul>
    <p>"확인하지 못했습니다"라고 적은 항목은 공개 자료에 없던 내용입니다. 없다는 뜻이 아니니 앱이나 고객센터에서 확인하세요.</p>
  </section>
  <section class="card faq">
    <h2>자주 묻는 질문</h2>
    ${dt.faq.map(([q, a]) => `<div><h3>${q}</h3><p>${a}</p></div>`).join("\n    ")}
  </section>
  <section class="card">
    <h2>다른 구매처</h2>
    <div class="chips">${SUP.list.filter((o) => o !== x).map((o) => `<a href="../${encodeURI(SUP.detail[o.id].slug)}/">${o.name}</a>`).join("")}<a href="../">7곳 한눈에 비교</a></div>
    <p class="hint">구매 단가를 정했다면 <a href="../../menu-cost/">원가 계산기</a>로 메뉴 원가율을, <a href="../../order-list/">발주 목록</a>으로 필요한 양을 계산해 보세요.</p>
    <p class="hint">출처: ${x.src.map((l) => `<a href="${l[1]}" rel="noopener nofollow">${l[0]}</a>`).join(" · ")}</p>
  </section>`
  };
}));
/* ---------- 운영 가이드 ---------- */
pages.push({
  slug: "guides", kind: "info", short: "식당 운영 가이드",
  title: "식당 운영 가이드: 원가와 식자재",
  tile: "원가율, 메뉴 가격, 발주, 손질 손실, 재고 조사처럼 원가와 식자재를 다루는 방법을 풀어 쓴 글입니다.",
  desc: `원가율 계산, 메뉴 가격 정하기, 식자재 발주와 검수, 손질 손실률, 재고 조사 등 식당 원가와 식자재 관리를 다룬 가이드 ${GUIDES.length}편.`,
  foot: "가이드의 숫자 기준은 업계에서 흔히 쓰는 어림값이며 가게마다 다릅니다. 세무·노무 자문이 아닙니다.",
  body: () => `<section class="hero">
    <span class="eyebrow">식당·카페 사장님용</span>
    <h1>식당 운영 가이드</h1>
    <p class="lede">원가와 식자재를 숫자로 관리하는 방법을 풀어 썼습니다. 글마다 바로 써 볼 수 있는 계산기를 이어 두었습니다.</p>
  </section>
  <section class="card">
    <ul class="rows glist">${GUIDES.map((g) => `
      <li><a href="${encodeURI(g.slug)}/"><b>${g.title}</b><span>${g.tile}</span></a></li>`).join("")}
    </ul>
  </section>`
}, ...GUIDES.map((g) => ({
  slug: "guides/" + g.slug, kind: "item", short: g.title, title: g.title, desc: g.desc, faq: g.faq, modified: GUIDE_DATE,
  ld: [{ "@context": "https://schema.org", "@type": "Article", headline: g.title, description: g.desc, inLanguage: "ko", datePublished: GUIDE_DATE, dateModified: GUIDE_DATE, author: { "@type": "Organization", name: SITE, url: BASE_URL }, publisher: { "@type": "Organization", name: SITE, url: BASE_URL }, mainEntityOfPage: BASE_URL + "guides/" + encodeURI(g.slug) + "/" }],
  foot: "이 글의 숫자 기준은 업계에서 흔히 쓰는 어림값이며 가게마다 다릅니다. 2026년 12월에 썼습니다.",
  body: () => `<section class="hero">
    <span class="eyebrow">운영 가이드</span>
    <h1>${g.title}</h1>
    <p class="lede">${g.desc}</p>
  </section>
  <article class="card prose article">
${g.body}
  </article>
  <section class="card faq">
    <h2>자주 묻는 질문</h2>
    ${g.faq.map(([q, a]) => `<div><h3>${q}</h3><p>${a}</p></div>`).join("\n    ")}
  </section>
  <section class="card">
    <h2>다른 가이드</h2>
    <ul class="rows glist">${GUIDES.filter((o) => o !== g).slice(0, 5).map((o) => `
      <li><a href="../${encodeURI(o.slug)}/"><b>${o.title}</b><span>${o.tile}</span></a></li>`).join("")}
    </ul>
    <div class="chips"><a href="../">가이드 전체 보기</a></div>
  </section>`
})));

/* ---------- 사이트 검색 ---------- */
pages.push({
  slug: "search", kind: "site", noindex: true, short: "검색", title: "검색",
  desc: SITE + " 안에서 품목, 메뉴, 계산기, 가이드, 구매처를 찾습니다.",
  foot: "검색은 이 사이트 안의 페이지만 찾습니다.",
  body: () => `<section class="hero">
    <h1 id="sh">검색</h1>
    <p class="lede" id="ss">찾고 싶은 품목이나 메뉴, 계산기 이름을 위 검색창에 넣으세요.</p>
  </section>
  <section class="card" id="sres" hidden>
    <ul class="rows slist" id="sl"></ul>
  </section>
  <section class="card" id="shot">
    <h2>많이 찾는 것</h2>
    <div class="chips">${["양파", "배추", "대파", "돼지", "계란", "고등어", "김치찌개", "제육볶음", "원가율", "발주", "배달 수수료", "인건비", "부가세", "식봄", "1kg 가격"].map((w) => `<a href="?q=${encodeURIComponent(w)}" data-q="${w}">${w}</a>`).join("")}</div>
  </section>`,
  rawScript: `(function () {
  var inp = document.getElementById("sq"), form = inp.form, DATA = null;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function run(q) {
    q = String(q || "").trim();
    if (!q) { $("sres").hidden = true; $("shot").hidden = false; $("sh").textContent = "검색"; $("ss").textContent = "찾고 싶은 품목이나 메뉴, 계산기 이름을 위 검색창에 넣으세요."; return; }
    if (!DATA) { $("ss").textContent = "불러오는 중입니다."; return; }
    var toks = q.toLowerCase().split(/\\s+/), out = [];
    DATA.forEach(function (r) {
      var t = r[0].toLowerCase(), all = (r[0] + " " + r[2] + " " + r[3]).toLowerCase(), sc = 0;
      for (var i = 0; i < toks.length; i++) { if (all.indexOf(toks[i]) < 0) return; if (t.indexOf(toks[i]) >= 0) sc += 3; if (t.indexOf(toks[i]) === 0) sc += 2; }
      if (t === q.toLowerCase()) sc += 5;
      sc += r[4] || 0;
      out.push([sc, r]);
    });
    out.sort(function (a, b) { return b[0] - a[0] || a[1][0].length - b[1][0].length; });
    $("sh").textContent = "'" + q + "' 검색 결과";
    $("ss").textContent = out.length ? out.length + "건을 찾았습니다." : "찾은 결과가 없습니다. 다른 말로 검색하거나 아래에서 골라 보세요.";
    $("sres").hidden = !out.length; $("shot").hidden = !!out.length;
    $("sl").innerHTML = out.slice(0, 60).map(function (x) { var r = x[1]; return '<li><a href="../' + r[1] + '"><span class="badge">' + esc(r[2]) + '</span><b>' + esc(r[0]) + '</b><span>' + esc(r[3]) + '</span></a></li>'; }).join("");
  }
  function go(q, push) {
    inp.value = q; run(q);
    if (push && history.pushState) history.pushState(null, "", q ? "?q=" + encodeURIComponent(q) : location.pathname);
  }
  function fromUrl() { var m = /[?&]q=([^&]*)/.exec(location.search); return m ? decodeURIComponent(m[1].replace(/\\+/g, " ")) : ""; }
  form.addEventListener("submit", function (e) { e.preventDefault(); go(inp.value, true); inp.blur(); });
  inp.addEventListener("input", function () { run(inp.value); });
  document.addEventListener("click", function (e) { var q = e.target.getAttribute && e.target.getAttribute("data-q"); if (q) { e.preventDefault(); go(q, true); window.scrollTo(0, 0); } });
  window.addEventListener("popstate", function () { go(fromUrl(), false); });
  inp.value = fromUrl();
  fetch("../assets/search.json").then(function (r) { return r.json(); }).then(function (d) { DATA = d; run(inp.value); }).catch(function () { $("ss").textContent = "검색 자료를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요."; });
})();`
});
pages.push(...require("./pages-owner.js")({ money, stepper, TAX, won, SITE }));
pages.push(...require("./market.js")({ won }));
// 시세가 있으면 예전 품목 폴더를 지우고 새로 만든다
if (pages.some((x) => x.slug === "prices")) { fs.rmSync(path.join(ROOT, "prices"), { recursive: true, force: true }); fs.rmSync(path.join(ROOT, "briefing"), { recursive: true, force: true }); fs.rmSync(path.join(ROOT, "menus"), { recursive: true, force: true }); }

for (const p of pages) {
  /* 질문과 답이 있는데 본문에 아직 없으면 끝에 붙인다 (구조화 데이터와 화면 내용을 맞춘다) */
  let body = p.body();
  if (p.faq && p.faq.length && !body.includes('class="card faq"')) body += `
  <section class="card faq">
    <h2>자주 묻는 질문</h2>
    ${p.faq.map(([q, a]) => `<div><h3>${q}</h3><p>${a}</p></div>`).join("\n    ")}
  </section>`;
  const html = layout({ ...p, body });
  const dir = path.join(ROOT, p.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), html);
}
/* 사이트 검색용 색인: [제목, 주소, 분류, 설명, 가중치] */
const kindLabel = (p) => p.slug.startsWith("prices/") || p.slug === "prices" ? "시세" : p.slug.startsWith("menus") ? "메뉴 원가" : p.slug.startsWith("guides") ? "가이드"
  : p.slug.startsWith("suppliers") ? "구매처" : p.slug.startsWith("briefing") ? "브리핑" : p.kind === "calc" ? "계산기" : "정보";
const strip = (t) => String(t || "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
const sidx = pages.filter((p) => p.slug && !["search", "blog-post", "privacy"].includes(p.slug))
  .map((p) => [strip(p.short || p.title), p.slug.split("/").map(encodeURIComponent).join("/") + "/", kindLabel(p), strip(p.desc).slice(0, 90), p.noindex ? 0 : p.kind === "calc" || p.kind === "info" ? 2 : 1]);
fs.writeFileSync(path.join(ROOT, "assets", "search.json"), JSON.stringify(sidx));
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(ROOT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  pages.filter((p) => !p.noindex).map((p) => `  <url><loc>${BASE_URL}${p.slug ? encodeURI(p.slug) + "/" : ""}</loc><lastmod>${today}</lastmod></url>`).join("\n") +
  `\n</urlset>\n`);
/* 검색엔진과 AI 검색용 크롤러를 이름으로도 허용해 둔다 */
const BOTS = ["Googlebot", "Bingbot", "Yeti", "OAI-SearchBot", "ChatGPT-User", "GPTBot", "PerplexityBot", "Perplexity-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "Google-Extended", "Applebot"];
fs.writeFileSync(path.join(ROOT, "robots.txt"), `User-agent: *\nAllow: /\n\n${BOTS.map((b) => `User-agent: ${b}\nAllow: /\n`).join("\n")}\nSitemap: ${BASE_URL}sitemap.xml\n`);
console.log("built", pages.length, "pages");
