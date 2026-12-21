/* 사장님용 계산기와 사이트 안내 페이지. build.js가 불러와 pages 배열에 더한다. */
module.exports = function (h) {
  const { money, stepper, TAX, won, SITE } = h;
  const MIN26 = 10320, MIN27 = 10700;
  const numf = (id, label, value, unit, hint, step) => `<div class="field">
      <label for="${id}">${label}</label>
      <div class="inputwrap"><input id="${id}" type="number" inputmode="decimal" step="${step || 1}" min="0" value="${value}"><span class="unit">${unit}</span></div>${hint ? `\n      <p class="hint">${hint}</p>` : ""}
    </div>`;
  const LISTEN = `document.addEventListener("input", render); document.addEventListener("change", render);`;

  /* 최저임금 표 계산 */
  const mh = (w) => 209 * w / 40;
  const minRow = (w) => `<tr><td>주 ${w}시간</td><td>${mh(w).toLocaleString("ko-KR")}시간</td><td>${won(MIN26 * mh(w))}</td><td class="em">${won(MIN27 * mh(w))}</td><td>${won((MIN27 - MIN26) * mh(w))}</td></tr>`;
  const full27 = MIN27 * 209;
  const emp27 = TAX.netPay({ annual: full27 * 12, nontaxMonthly: 0, family: 1, kids: 0, rates: TAX.RATES_2027 });
  const insE = TAX.insurance(full27, TAX.RATES_2027);
  const boss27 = insE.pension + insE.health + insE.care + TAX.floor10(full27 * 0.0115);

  return [
    /* ---------- 알바 인건비 ---------- */
    {
      slug: "labor-cost", kind: "calc", short: "알바 인건비 계산기",
      title: "알바 인건비 계산기 (주휴수당·4대보험 포함)",
      tile: "시급과 근무시간을 넣으면 주휴수당과 사업주 부담 4대보험까지 더한 실제 인건비를 계산합니다.",
      desc: "알바 한 명에게 실제로 드는 돈은 얼마일까요? 시급, 근무시간으로 주휴수당과 사업주 부담 4대보험을 포함한 월 인건비를 계산합니다. 2026·2027년 기준.",
      foot: "연장·야간·휴일 가산수당, 퇴직금 적립, 두루누리 같은 보험료 지원은 반영하지 않았습니다. 산재보험 요율은 업종마다 다르니 고지서에서 확인하세요.",
      body: () => `<section class="hero">
    <span class="eyebrow">사장님용</span>
    <h1>알바 인건비 계산기</h1>
    <p class="lede">시급만 보면 놓치는 주휴수당과 4대보험 사업주 부담까지 더해, 한 명에게 실제로 드는 돈을 계산합니다.</p>
  </section>
  <section class="card" aria-label="입력">
    <fieldset><legend>기준 연도</legend>
      <div class="seg">
        <label><input type="radio" name="yr" value="2026" checked><span>2026년</span></label>
        <label><input type="radio" name="yr" value="2027"><span>2027년</span></label>
      </div>
    </fieldset>
    ${money("wage", "시급", "10,320", "원", "", [["2026 최저 10,320", 10320], ["2027 최저 10,700", 10700], ["12,000", 12000]])}
    <p class="note" id="minwarn" hidden></p>
    <div class="grid2">
    ${stepper("days", "주 근무일수", 5, 1, 7, "")}
    ${stepper("hours", "하루 근무시간", 6, 1, 12, "휴게시간 제외")}
    </div>
    <fieldset><legend>4대보험</legend>
      <div class="seg">
        <label><input type="radio" name="ins" value="y" checked><span>가입</span></label>
        <label><input type="radio" name="ins" value="n"><span>산재보험만</span></label>
      </div>
    </fieldset>
    ${numf("sanjae", "산재보험 요율", "0.8", "%", "예시 값입니다. 업종별로 다르며 사업주가 전액 부담합니다.", "0.01")}
  </section>
  <section class="result" aria-live="polite">
    <span class="label">한 달 실제 인건비</span>
    <span class="big" id="total">0원</span>
    <span class="sub" id="sub"></span>
  </section>
  <section class="card">
    <h2>계산 내역</h2>
    <ul class="rows" id="rows"></ul>
    <p class="hint" id="insnote"></p>
  </section>
  <section class="card prose">
    <h2>어떻게 계산하나요</h2>
    <ul>
      <li>주휴수당: 한 주에 15시간 이상 일하면 하루치 임금을 더 줍니다. 주 40시간 미만이면 근무시간에 비례합니다.</li>
      <li>월 급여: 주 근무시간과 주휴시간을 더해 월 평균 주 수(약 4.35주)를 곱합니다. 주 40시간이면 209시간입니다.</li>
      <li>4대보험 사업주 부담: 국민연금, 건강보험, 장기요양보험은 직원과 같은 금액을, 고용보험은 실업급여 0.9%에 고용안정·직업능력개발 0.25%(150인 미만)를 더해 냅니다.</li>
      <li>한 달 근무가 60시간 미만이면 국민연금, 건강보험, 고용보험 가입 대상이 아닌 경우가 많아 산재보험만 계산합니다.</li>
    </ul>
  </section>
  <section class="card faq">
    <h2>자주 묻는 질문</h2>
    <div><h3>주 15시간 미만이면 주휴수당을 안 줘도 되나요?</h3><p>네. 한 주 소정근로시간이 15시간 미만이면 주휴수당과 퇴직금, 연차휴가가 적용되지 않습니다.</p></div>
    <div><h3>3.3%만 떼고 주면 4대보험은 안 내도 되나요?</h3><p>실제로 지시를 받으며 일하는 직원이라면 3.3% 처리와 상관없이 4대보험 가입 대상입니다. 나중에 한꺼번에 추징될 수 있습니다.</p></div>
    <div><h3>5인 미만 사업장도 같은가요?</h3><p>주휴수당과 최저임금, 4대보험은 5인 미만에도 똑같이 적용됩니다. 연장·야간·휴일 가산수당과 연차휴가는 5인 이상부터 적용됩니다.</p></div>
  </section>`,
      script: `function render() {
  var y27 = UI.radio("yr") === "2027", R = y27 ? TAX.RATES_2027 : TAX.RATES, min = y27 ? ${MIN27} : ${MIN26};
  var wage = UI.num("wage"), d = UI.step("days"), hh = UI.step("hours"), w = TAX.won, f = TAX.floor10;
  var weekly = d * hh, paidWeekly = Math.min(weekly, 40);
  var juhyu = weekly >= 15 ? paidWeekly / 40 * 8 : 0;
  var K = 209 / 48, workH = weekly * K, juH = juhyu * K;
  var base = Math.round(wage * workH), ju = Math.round(wage * juH), pay = base + ju;
  var warn = document.getElementById("minwarn");
  warn.hidden = !(wage > 0 && wage < min);
  warn.textContent = "입력한 시급이 " + (y27 ? 2027 : 2026) + "년 최저임금 " + min.toLocaleString("ko-KR") + "원보다 낮습니다.";
  var full = UI.radio("ins") === "y" && workH >= 60;
  var ins = TAX.insurance(pay, R), rate = Number(document.getElementById("sanjae").value) || 0;
  var p = full ? ins.pension : 0, he = full ? ins.health : 0, c = full ? ins.care : 0, e = full ? f(pay * 0.0115) : 0, s = f(pay * rate / 100);
  var boss = p + he + c + e + s, total = pay + boss;
  document.getElementById("total").textContent = w(total);
  document.getElementById("sub").textContent = wage > 0 ? "실제 일한 1시간당 약 " + w(total / workH) + " · 주 " + weekly + "시간 근무" : "시급을 입력하세요.";
  var rows = [["기본 급여", "월 " + (Math.round(workH * 10) / 10) + "시간", base], ["주휴수당", juhyu > 0 ? "주 " + (Math.round(juhyu * 10) / 10) + "시간분" : "주 15시간 미만은 없음", ju],
    ["국민연금", "사업주 " + (R.pension * 100) + "%", p], ["건강보험", "사업주 3.595%", he], ["장기요양보험", "", c], ["고용보험", "사업주 1.15%", e], ["산재보험", rate + "%", s]];
  document.getElementById("rows").innerHTML = rows.map(function (x) { return '<li><span class="k">' + x[0] + (x[1] ? ' <small>' + x[1] + '</small>' : '') + '</span><span class="v">' + w(x[2]) + '</span></li>'; }).join("") +
    '<li class="sum"><span class="k">직원에게 주는 급여 (세전)</span><span class="v">' + w(pay) + '</span></li>' +
    '<li class="sum"><span class="k">사업주 부담 보험료</span><span class="v">' + w(boss) + '</span></li>';
  document.getElementById("insnote").textContent = UI.radio("ins") === "y" && workH < 60 ? "한 달 근무가 60시간 미만이라 산재보험만 계산했습니다." : (y27 ? "2027년 고용보험 요율은 확정 전이라 2026년 값으로 계산했습니다." : "");
}
UI.init(render); ${LISTEN}`
    },

    /* ---------- 주휴수당 ---------- */
    {
      slug: "weekly-holiday-pay", kind: "calc", short: "주휴수당 계산기",
      title: "주휴수당 계산기",
      tile: "시급과 주 근무시간으로 주휴수당과 주휴수당을 포함한 주급·월급을 계산합니다.",
      desc: "주휴수당 계산기. 시급과 한 주 근무시간을 넣으면 주휴수당, 주휴 포함 주급과 월급, 주휴수당을 포함한 실질 시급을 계산합니다.",
      body: () => `<section class="hero">
    <span class="eyebrow">주 15시간 이상 근무</span>
    <h1>주휴수당 계산기</h1>
    <p class="lede">한 주에 15시간 이상 일하고 정해진 날을 모두 출근하면 받는 하루치 임금입니다.</p>
  </section>
  <section class="card" aria-label="입력">
    ${money("wage", "시급", "10,320", "원", "", [["2026 최저 10,320", 10320], ["2027 최저 10,700", 10700]])}
    ${numf("weekly", "한 주 근무시간", "20", "시간", "휴게시간을 뺀 실제 근무시간. 계약서에 정한 시간 기준입니다.", "0.5")}
  </section>
  <section class="result" aria-live="polite">
    <span class="label">한 주 주휴수당</span>
    <span class="big" id="ju">0원</span>
    <span class="sub" id="sub"></span>
  </section>
  <section class="card">
    <h2>계산 내역</h2>
    <ul class="rows" id="rows"></ul>
  </section>
  <section class="card prose">
    <h2>계산 방법</h2>
    <p>주휴수당 = (한 주 근무시간 ÷ 40) × 8 × 시급. 주 40시간 이상 일해도 8시간분까지만 줍니다.</p>
    <p>예를 들어 시급 10,320원으로 주 20시간 일하면 20 ÷ 40 × 8 = 4시간분, 41,280원입니다.</p>
  </section>
  <section class="card faq">
    <h2>자주 묻는 질문</h2>
    <div><h3>하루 결근하면 주휴수당을 못 받나요?</h3><p>그 주에 일하기로 한 날을 모두 출근해야 받습니다. 지각이나 조퇴는 결근이 아니라서 받을 수 있습니다.</p></div>
    <div><h3>주마다 근무시간이 다르면요?</h3><p>4주를 평균해 한 주 15시간 이상이면 대상입니다. 주휴수당은 그 주에 일하기로 한 시간에 비례해 계산합니다.</p></div>
    <div><h3>월급제 직원도 따로 받나요?</h3><p>월급에는 보통 주휴수당이 이미 포함되어 있습니다. 주 40시간 월급을 209시간으로 나누는 것이 그 때문입니다.</p></div>
  </section>`,
      script: `function render() {
  var wage = UI.num("wage"), h = Number(document.getElementById("weekly").value) || 0, w = TAX.won;
  var juH = h >= 15 ? Math.min(h, 40) / 40 * 8 : 0, ju = wage * juH, base = wage * h, K = 209 / 48;
  document.getElementById("ju").textContent = h >= 15 ? w(ju) : "대상 아님";
  document.getElementById("sub").textContent = h >= 15 ? (Math.round(juH * 10) / 10) + "시간분 · 주휴 포함 실질 시급 " + w((base + ju) / h) : "한 주 15시간 이상 일해야 주휴수당이 생깁니다.";
  document.getElementById("rows").innerHTML =
    '<li><span class="k">한 주 기본급 <small>' + h + '시간</small></span><span class="v">' + w(base) + '</span></li>' +
    '<li><span class="k">한 주 주휴수당</span><span class="v">' + w(ju) + '</span></li>' +
    '<li class="sum"><span class="k">주급 합계</span><span class="v">' + w(base + ju) + '</span></li>' +
    '<li class="sum"><span class="k">월 환산 <small>약 4.35주</small></span><span class="v">' + w((base + ju) * K) + '</span></li>';
}
UI.init(render); ${LISTEN}`
    },

    /* ---------- 2027 최저임금 ---------- */
    {
      slug: "minimum-wage-2027", kind: "info", short: "2027년 최저임금 월급표",
      title: "2027년 최저임금 월급표: 시급 10,700원",
      tile: "2027년 최저시급 10,700원을 근무시간별 월급으로 환산하고, 사업주가 실제 부담하는 금액까지 정리했습니다.",
      desc: "2027년 최저임금은 시급 10,700원, 월 2,236,300원(209시간)입니다. 주 근무시간별 월급 환산표와 실수령액, 사업주 실제 부담액을 정리했습니다.",
      foot: "실수령액과 사업주 부담은 부양가족 1명, 비과세 없음, 150인 미만 사업장 기준 예상 금액입니다. 2027년 고용보험 요율과 소득세는 확정 전이라 2026년 값으로 계산했고, 산재보험은 업종별로 달라 제외했습니다.",
      body: () => `<section class="hero">
    <span class="eyebrow">2027년 1월 1일부터 적용</span>
    <h1>2027년 최저임금 월급표</h1>
    <p class="lede">2027년 최저임금은 시급 10,700원으로 2026년보다 380원(3.7%) 올랐습니다. 업종 구분 없이 모든 사업장에 똑같이 적용됩니다.</p>
  </section>
  <section class="result">
    <span class="label">주 40시간 근무 월급 (209시간, 세전)</span>
    <span class="big">${won(full27)}원</span>
    <span class="sub">2026년 ${won(MIN26 * 209)}원보다 월 ${won((MIN27 - MIN26) * 209)}원 인상</span>
  </section>
  <section class="card">
    <h2>2026년과 비교</h2>
    <div class="tablewrap"><table>
      <thead><tr><th>구분</th><th>2026년</th><th>2027년</th><th>차이</th></tr></thead>
      <tbody>
        <tr><td>시급</td><td>${won(MIN26)}</td><td class="em">${won(MIN27)}</td><td>${won(MIN27 - MIN26)}</td></tr>
        <tr><td>일급 (8시간)</td><td>${won(MIN26 * 8)}</td><td class="em">${won(MIN27 * 8)}</td><td>${won((MIN27 - MIN26) * 8)}</td></tr>
        <tr><td>주급 (주휴 포함 48시간)</td><td>${won(MIN26 * 48)}</td><td class="em">${won(MIN27 * 48)}</td><td>${won((MIN27 - MIN26) * 48)}</td></tr>
        <tr><td>월급 (209시간)</td><td>${won(MIN26 * 209)}</td><td class="em">${won(full27)}</td><td>${won((MIN27 - MIN26) * 209)}</td></tr>
        <tr><td>연 환산</td><td>${won(MIN26 * 209 * 12)}</td><td class="em">${won(full27 * 12)}</td><td>${won((MIN27 - MIN26) * 209 * 12)}</td></tr>
      </tbody>
    </table></div>
    <p class="hint">단위: 원, 세전.</p>
  </section>
  <section class="card">
    <h2>주 근무시간별 월급 (주휴수당 포함)</h2>
    <div class="tablewrap"><table>
      <thead><tr><th>근무</th><th>월 환산</th><th>2026년</th><th>2027년</th><th>차이</th></tr></thead>
      <tbody>
        ${[15, 20, 25, 30, 35, 40].map(minRow).join("\n        ")}
      </tbody>
    </table></div>
    <p class="hint">단위: 원, 세전. 주 15시간 미만은 주휴수당이 없어 시급 × 실제 근무시간만 받습니다.</p>
  </section>
  <section class="card">
    <h2>주 40시간 최저임금 직원 한 명의 실제 금액</h2>
    <ul class="rows">
      <li><span class="k">세전 월급</span><span class="v">${won(full27)}원</span></li>
      <li><span class="k">직원 실수령액 <small>4대보험·소득세 공제 후</small></span><span class="v">약 ${won(emp27.net)}원</span></li>
      <li><span class="k">사업주 부담 보험료 <small>산재보험 제외</small></span><span class="v">약 ${won(boss27)}원</span></li>
      <li class="sum"><span class="k">사업주 실제 부담</span><span class="v">약 ${won(full27 + boss27)}원</span></li>
    </ul>
    <p>근무시간이 다르면 <a href="../labor-cost/">알바 인건비 계산기</a>에서 직접 계산해 보세요.</p>
  </section>
  <section class="card faq">
    <h2>자주 묻는 질문</h2>
    <div><h3>209시간은 어떻게 나온 숫자인가요?</h3><p>주 40시간에 유급 주휴 8시간을 더한 48시간에 한 달 평균 주 수(약 4.345주)를 곱한 값입니다.</p></div>
    <div><h3>수습 기간에는 덜 줘도 되나요?</h3><p>1년 이상 근로계약을 맺은 경우에 한해 수습 3개월까지 최저임금의 90%(시급 9,630원)를 줄 수 있습니다. 단순노무 업무는 감액할 수 없습니다.</p></div>
    <div><h3>식대도 최저임금에 포함되나요?</h3><p>매달 정기적으로 주는 식대, 교통비 같은 복리후생비와 정기 상여금은 최저임금 계산에 포함됩니다.</p></div>
  </section>`
    },

    /* ---------- 부가세 ---------- */
    {
      slug: "vat", kind: "calc", short: "부가세 계산기",
      title: "부가세 계산기 (일반과세·간이과세)",
      tile: "매출과 매입을 넣으면 일반과세자와 간이과세자의 납부할 부가가치세를 계산합니다.",
      desc: "부가가치세 계산기. 일반과세자는 매출세액에서 매입세액을 빼고, 간이과세자는 업종별 부가가치율을 적용해 납부세액을 계산합니다.",
      foot: "신용카드 매출 세액공제, 의제매입세액공제, 전자신고 공제 등은 반영하지 않은 어림 계산입니다. 실제 신고는 홈택스나 세무사를 통해 확인하세요.",
      body: () => `<section class="hero">
    <span class="eyebrow">개인사업자용</span>
    <h1>부가세 계산기</h1>
    <p class="lede">매출과 매입 금액으로 이번에 낼 부가가치세를 미리 어림해 봅니다.</p>
  </section>
  <section class="card" aria-label="입력">
    <fieldset><legend>과세 유형</legend>
      <div class="seg">
        <label><input type="radio" name="type" value="g" checked><span>일반과세자</span></label>
        <label><input type="radio" name="type" value="s"><span>간이과세자</span></label>
      </div>
      <p class="hint" id="typehint"></p>
    </fieldset>
    ${money("sales", "매출 (부가세 포함)", "5,500", "만원", "")}
    ${money("buy", "매입 (부가세 포함)", "2,200", "만원", "세금계산서, 카드, 현금영수증으로 증빙을 받은 금액만 넣으세요.")}
    <div class="field" id="indwrap" hidden>
      <label for="ind">업종</label>
      <div class="inputwrap"><select id="ind" style="flex:1;font:inherit;font-size:17px;font-weight:700;border:0;background:transparent;color:inherit;padding:13px 0">
        <option value="15">소매업·음식점업 (15%)</option>
        <option value="20">제조업·농림어업 (20%)</option>
        <option value="25">숙박업 (25%)</option>
        <option value="30">건설업·운수창고업·정보통신업·기타 서비스업 (30%)</option>
        <option value="40">금융보험·전문과학기술·부동산임대 등 (40%)</option>
      </select></div>
    </div>
  </section>
  <section class="result" id="box" aria-live="polite">
    <span class="label" id="rlabel">납부할 부가세</span>
    <span class="big" id="out">0원</span>
    <span class="sub" id="sub"></span>
  </section>
  <section class="card">
    <h2>계산 내역</h2>
    <ul class="rows" id="rows"></ul>
  </section>
  <section class="card prose">
    <h2>두 유형의 차이</h2>
    <ul>
      <li>일반과세자: 매출에 포함된 부가세(매출의 11분의 1)에서 매입에 포함된 부가세를 뺍니다. 매입이 더 많으면 환급받습니다.</li>
      <li>간이과세자: 매출 × 업종별 부가가치율 × 10%에서 매입액의 0.5%를 뺍니다. 환급은 없습니다.</li>
      <li>간이과세 기준은 직전 연도 매출 1억 400만원 미만이고, 한 해 매출이 4,800만원 미만이면 납부가 면제됩니다.</li>
    </ul>
  </section>
  <section class="card faq">
    <h2>자주 묻는 질문</h2>
    <div><h3>신고는 언제 하나요?</h3><p>일반과세 개인사업자는 1월과 7월에 반기별로, 간이과세자는 다음 해 1월에 한 번 신고합니다.</p></div>
    <div><h3>음식점은 더 공제받는 게 있나요?</h3><p>면세 농산물 같은 식재료 매입에 대해 의제매입세액공제를 받을 수 있습니다. 이 계산기에는 넣지 않았으니 실제 세금은 더 적을 수 있습니다.</p></div>
    <div><h3>납부 면제면 신고도 안 해도 되나요?</h3><p>아닙니다. 낼 세금이 없어도 신고는 해야 합니다.</p></div>
  </section>`,
      script: `function render() {
  var M = 10000, w = TAX.won, simple = UI.radio("type") === "s";
  var sales = UI.num("sales") * M, buy = UI.num("buy") * M;
  document.getElementById("indwrap").hidden = !simple;
  document.getElementById("typehint").textContent = simple ? "1년 매출과 매입을 넣으세요. 직전 연도 매출 1억 400만원 미만인 개인사업자입니다." : "신고 기간(6개월) 동안의 매출과 매입을 넣으세요.";
  var box = document.getElementById("box"), rows, tax, sub;
  if (!simple) {
    var st = sales / 11, bt = buy / 11; tax = Math.round(st - bt);
    rows = [["매출세액", "매출 ÷ 11", st], ["매입세액", "매입 ÷ 11", bt], ["공급가액 (부가세 뺀 매출)", "", sales - st]];
    sub = tax >= 0 ? "매출세액에서 매입세액을 뺀 금액" : "매입세액이 더 커서 돌려받습니다";
  } else {
    var r = Number(document.getElementById("ind").value) / 100;
    var a = sales * r * 0.1, b = buy * 0.005; tax = Math.max(0, Math.round(a - b));
    rows = [["매출 × 부가가치율 × 10%", "부가가치율 " + Math.round(r * 100) + "%", a], ["매입 공제", "매입액의 0.5%", b]];
    sub = sales > 0 && sales < 4800 * M ? "1년 매출 4,800만원 미만은 납부가 면제됩니다 (신고는 필요)" : "매출의 약 " + (r * 10).toFixed(1) + "%에서 매입 공제를 뺀 금액";
    if (sales > 0 && sales < 4800 * M) tax = 0;
  }
  box.className = "result" + (tax < 0 ? " plus" : "");
  document.getElementById("rlabel").textContent = tax < 0 ? "환급받을 부가세" : "납부할 부가세";
  document.getElementById("out").textContent = w(Math.abs(tax));
  document.getElementById("sub").textContent = sales > 0 ? sub : "매출을 입력하세요.";
  document.getElementById("rows").innerHTML = rows.map(function (x) { return '<li><span class="k">' + x[0] + (x[1] ? ' <small>' + x[1] + '</small>' : '') + '</span><span class="v">' + w(x[2]) + '</span></li>'; }).join("");
}
UI.init(render); ${LISTEN}`
    },

    /* ---------- 손익분기점 ---------- */
    {
      slug: "break-even", kind: "calc", short: "손익분기점 계산기",
      title: "식당 손익분기점 계산기",
      tile: "임대료, 인건비, 원가율을 넣으면 적자를 면하려면 하루에 얼마를, 몇 그릇을 팔아야 하는지 계산합니다.",
      desc: "식당·카페 손익분기점 계산기. 월 임대료, 인건비, 원가율, 수수료를 넣으면 본전이 되는 월 매출과 하루 판매 수량을 계산합니다.",
      foot: "사장님 본인 인건비, 대출 이자, 세금은 고정비에 직접 넣어야 반영됩니다.",
      body: () => `<section class="hero">
    <span class="eyebrow">식당·카페 사장님용</span>
    <h1>손익분기점 계산기</h1>
    <p class="lede">매달 나가는 돈을 메우려면 하루에 얼마를 팔아야 하는지 계산합니다.</p>
  </section>
  <section class="card" aria-label="고정비">
    <h2>매달 고정으로 나가는 돈</h2>
    <div class="grid2">
    ${money("rent", "임대료·관리비", "250", "만원", "")}
    ${money("labor", "인건비", "450", "만원", "4대보험 사업주 부담 포함")}
    ${money("etc", "기타 고정비", "120", "만원", "공과금, 통신비, 렌탈료, 이자 등")}
    </div>
  </section>
  <section class="card" aria-label="변동비">
    <h2>팔 때마다 나가는 돈</h2>
    <div class="grid2">
    ${numf("cost", "재료 원가율", "35", "%", "", "0.5")}
    ${numf("fee", "수수료 등 기타 변동비", "5", "%", "카드 수수료, 배달 수수료, 포장비 등", "0.5")}
    </div>
    <div class="grid2">
    ${money("ticket", "손님 한 명당 매출 (객단가)", "12,000", "원", "")}
    ${stepper("opendays", "월 영업일", 26, 1, 31, "")}
    </div>
  </section>
  <section class="result" id="box" aria-live="polite">
    <span class="label">본전이 되는 월 매출</span>
    <span class="big" id="bep">0원</span>
    <span class="sub" id="sub"></span>
  </section>
  <section class="card">
    <h2>계산 내역</h2>
    <ul class="rows" id="rows"></ul>
  </section>
  <section class="card">
    <h2>매출별 예상 이익</h2>
    <ul class="rows" id="scen"></ul>
    <p class="hint">본전 매출의 80%, 120%, 150%를 팔았을 때 남는 금액입니다.</p>
  </section>
  <section class="card prose">
    <h2>계산 방법</h2>
    <p>손익분기 매출 = 고정비 ÷ (1 − 변동비율). 매출 100원 중 재료비와 수수료로 40원이 나가면 60원이 남고, 이 60원으로 고정비를 메우는 구조입니다.</p>
    <p>원가율을 모르면 <a href="../menu-cost/">메뉴 원가·마진 계산기</a>로, 인건비는 <a href="../labor-cost/">알바 인건비 계산기</a>로 먼저 계산해 보세요.</p>
  </section>`,
      script: `function render() {
  var M = 10000, w = TAX.won;
  var fixed = (UI.num("rent") + UI.num("labor") + UI.num("etc")) * M;
  var v = ((Number(document.getElementById("cost").value) || 0) + (Number(document.getElementById("fee").value) || 0)) / 100;
  var ticket = UI.num("ticket"), days = UI.step("opendays"), box = document.getElementById("box");
  if (v >= 1) {
    box.className = "result minus";
    document.getElementById("bep").textContent = "계산 불가";
    document.getElementById("sub").textContent = "변동비가 매출의 100% 이상이면 팔수록 손해입니다.";
    document.getElementById("rows").innerHTML = ""; document.getElementById("scen").innerHTML = ""; return;
  }
  box.className = "result";
  var bep = fixed / (1 - v), daily = bep / days, cnt = ticket > 0 ? Math.ceil(daily / ticket) : 0;
  document.getElementById("bep").textContent = w(bep);
  document.getElementById("sub").textContent = "하루 " + w(daily) + (cnt ? " · 하루 손님 " + cnt.toLocaleString("ko-KR") + "명" : "");
  document.getElementById("rows").innerHTML =
    '<li><span class="k">월 고정비 합계</span><span class="v">' + w(fixed) + '</span></li>' +
    '<li><span class="k">변동비율 <small>원가율 + 수수료</small></span><span class="v">' + (v * 100).toFixed(1) + '%</span></li>' +
    '<li><span class="k">매출 1만원당 남는 돈</span><span class="v">' + w(M * (1 - v)) + '</span></li>' +
    '<li class="sum"><span class="k">하루 필요 매출 <small>월 ' + days + '일 영업</small></span><span class="v">' + w(daily) + '</span></li>';
  document.getElementById("scen").innerHTML = [0.8, 1.2, 1.5].map(function (k) {
    var s = bep * k, p = s * (1 - v) - fixed;
    return '<li><span class="k">월 매출 ' + w(s) + '</span><span class="v">' + (p < 0 ? "−" : "+") + w(Math.abs(p)) + '</span></li>';
  }).join("");
}
UI.init(render); ${LISTEN}`
    },

    /* ---------- 배달앱 수수료 ---------- */
    {
      slug: "delivery-fee", kind: "calc", short: "배달앱 수수료 계산기",
      title: "배달앱 수수료 계산기 (배민·쿠팡이츠·요기요)",
      tile: "주문 한 건에서 중개수수료, 결제수수료, 배달비를 빼고 실제로 얼마가 남는지 계산합니다.",
      desc: "배달앱 수수료 계산기. 배달의민족, 쿠팡이츠, 요기요, 땡겨요 주문 한 건에서 중개수수료, 결제정산수수료, 가게 부담 배달비, 부가세를 빼고 정산받는 금액과 재료비를 뺀 이익을 계산합니다.",
      foot: "수수료율과 배달비는 2026년 12월에 공개 자료로 확인한 값이며 앱, 요금제, 매출 구간, 지역에 따라 다릅니다. 정확한 값은 각 앱의 사장님 사이트 정산 내역에서 확인해 고쳐 넣으세요.",
      faq: [
        ["배달의민족과 쿠팡이츠 중개수수료는 몇 %인가요?", "2026년 12월 기준으로 두 앱 모두 매출 구간에 따라 2.0%, 6.8%, 7.8%를 적용합니다(부가세 별도). 매출 상위 35%는 7.8%, 35~80% 구간은 6.8%, 하위 20%는 2.0%입니다."],
        ["배달 주문 한 건에 수수료가 얼마나 나가나요?", "25,000원 주문에 중개수수료 7.8%, 결제정산수수료 3%, 가게 부담 배달비 2,900원을 적용하면 부가세를 포함해 약 6,160원이 빠져 주문 금액의 약 25%가 됩니다. 요율과 배달비에 따라 달라집니다."],
        ["가게가 부담한 할인 금액에도 수수료가 붙나요?", "배달의민족은 가게가 부담한 음식값 할인에 이어 배달팁 할인 금액도 수수료 계산에서 빼기로 2026년 11월에 발표했습니다. 다른 앱은 기준이 다를 수 있으니 정산 내역으로 확인하세요."]
      ],
      body: () => `<section class="hero">
    <span class="eyebrow">2026년 12월 요율 기준</span>
    <h1>배달앱 수수료 계산기</h1>
    <p class="lede">배달 주문 한 건에서 수수료와 배달비를 빼고 실제로 얼마가 남는지 계산합니다.</p>
  </section>
  <section class="card" aria-label="주문">
    <h2>주문 한 건</h2>
    <div class="grid2">
    ${money("order", "주문 금액 (음식값)", "25,000", "원", "")}
    ${money("disc", "가게가 부담한 할인", "0", "원", "쿠폰, 즉시 할인 등")}
    </div>
  </section>
  <section class="card" aria-label="수수료">
    <h2>앱 수수료와 배달비</h2>
    <div class="field"><label for="app">앱과 매출 구간</label>
      <div class="inputwrap"><select id="app" style="flex:1;font:inherit;font-size:17px;font-weight:700;border:0;background:transparent;color:inherit;padding:13px 0">
        <option value="7.8|2900">배민·쿠팡이츠 상위 35% (7.8%)</option>
        <option value="6.8|2900" selected>배민·쿠팡이츠 35~80% (6.8%)</option>
        <option value="2.0|2900">배민·쿠팡이츠 하위 20% (2.0%)</option>
        <option value="9.7|2900">요기요 기본 (9.7%)</option>
        <option value="2.0|3000">땡겨요 (2.0%)</option>
      </select></div>
      <p class="hint">고르면 아래 중개수수료율이 채워집니다. 배달비와 요율은 가게마다 다르니 정산 내역을 보고 고쳐 넣으세요.</p></div>
    <div class="grid2">
    ${numf("rate", "중개수수료율", "6.8", "%", "부가세 별도", "0.1")}
    ${numf("pg", "결제정산수수료율", "3.0", "%", "예시 값. 정산 내역에서 확인, 부가세 별도", "0.1")}
    </div>
    <div class="grid2">
    ${money("dlv", "가게 부담 배달비", "2,900", "원", "주문 한 건당, 부가세 별도")}
    ${money("pack", "포장 용기·수저 등", "500", "원", "")}
    </div>
    <div class="field"><label for="cost">재료 원가율</label>
      <div class="inputwrap"><input id="cost" type="number" inputmode="decimal" step="0.5" value="35"><span class="unit">%</span></div>
      <p class="hint">주문 금액 대비 재료비 비율입니다. 모르면 <a href="../menu-cost/">원가 계산기</a>로 먼저 계산해 보세요.</p></div>
  </section>
  <section class="result" id="box" aria-live="polite">
    <span class="label">이 주문에서 정산받는 금액</span>
    <span class="big" id="net">0원</span>
    <span class="sub" id="sub"></span>
  </section>
  <section class="card">
    <h2>빠지는 돈</h2>
    <ul class="rows" id="rows"></ul>
  </section>
  <section class="card">
    <h2>재료비까지 빼면</h2>
    <ul class="rows" id="profit"></ul>
    <p class="hint">인건비, 임대료 같은 고정비는 빼지 않은 금액입니다. 전체 손익은 <a href="../monthly-profit/">월 손익 계산기</a>에서 볼 수 있습니다.</p>
  </section>
  <section class="card prose">
    <h2>2026년 12월 기준 앱별 수수료</h2>
    <div class="tablewrap"><table>
      <thead><tr><th>앱</th><th>중개수수료</th><th>기준</th></tr></thead>
      <tbody>
        <tr><td>배달의민족</td><td>2.0 ~ 7.8%</td><td>매출 구간</td></tr>
        <tr><td>쿠팡이츠</td><td>2.0 ~ 7.8%</td><td>매출 구간</td></tr>
        <tr><td>요기요</td><td>4.7 ~ 9.7%</td><td>주문 수</td></tr>
        <tr><td>땡겨요</td><td>2.0%</td><td>단일 요율</td></tr>
      </tbody>
    </table></div>
    <ul>
      <li>배달의민족과 쿠팡이츠는 매출 상위 35%에 7.8%, 35~80% 구간에 6.8%, 하위 20%에 2.0%를 적용하고, 가게 부담 배달비는 구간과 지역에 따라 1,900~3,400원 수준입니다.</li>
      <li>수수료와 배달비에는 부가세 10%가 따로 붙습니다. 일반과세자는 이 부가세를 매입세액으로 공제받을 수 있습니다.</li>
      <li>배달의민족은 가게가 부담한 할인 금액을 수수료 계산에서 빼기로 했습니다(음식값 할인에 이어 2026년 11월 배달팁 할인까지 확대 발표). 이 계산기는 할인 금액을 뺀 금액에 수수료를 매깁니다.</li>
      <li>광고비(클릭 광고, 깃발 등)는 포함하지 않았습니다. 중소기업중앙회의 2026년 실태조사에서는 배달앱 입점업체의 거래비용이 매출의 평균 26.2%로 나타났습니다.</li>
    </ul>
    <p>출처: 각 사 공개 요금 안내와 2026년 언론 보도. 요율은 바뀔 수 있으니 실제 정산 내역을 기준으로 하세요.</p>
  </section>`,
      script: `function render() {
  var w = TAX.won, g = function (id) { return Number(document.getElementById(id).value) || 0; };
  var order = UI.num("order"), disc = Math.min(UI.num("disc"), order), base = order - disc;
  var fee = base * g("rate") / 100, pg = base * g("pg") / 100, dlv = UI.num("dlv"), pack = UI.num("pack");
  var vat = (fee + pg + dlv) * 0.1, out = fee + pg + dlv + vat, net = base - out;
  var mat = order * g("cost") / 100, left = net - mat - pack, hall = order - mat;
  var box = document.getElementById("box"); box.className = net < 0 ? "result minus" : "result";
  document.getElementById("net").textContent = (net < 0 ? "−" : "") + w(Math.abs(net));
  document.getElementById("sub").textContent = order > 0 ? "주문 금액의 " + (net / order * 100).toFixed(1) + "% · 앱에 나가는 돈 " + w(out) + " (" + (out / order * 100).toFixed(1) + "%)" : "";
  function li(k, s, v, sum) { return '<li' + (sum ? ' class="sum"' : '') + '><span class="k">' + k + (s ? ' <small>' + s + '</small>' : '') + '</span><span class="v">' + v + '</span></li>'; }
  document.getElementById("rows").innerHTML =
    li("주문 금액", "", w(order)) + (disc ? li("가게 부담 할인", "", "−" + w(disc)) : "") +
    li("중개수수료", g("rate") + "%", "−" + w(fee)) + li("결제정산수수료", g("pg") + "%", "−" + w(pg)) +
    li("가게 부담 배달비", "", "−" + w(dlv)) + li("부가세", "수수료와 배달비의 10%", "−" + w(vat)) +
    li("정산받는 금액", "", w(net), true);
  document.getElementById("profit").innerHTML =
    li("재료비", "주문 금액의 " + g("cost") + "%", "−" + w(mat)) + li("포장 용기 등", "", "−" + w(pack)) +
    li("배달 한 건에 남는 돈", "", (left < 0 ? "−" : "") + w(Math.abs(left)), true) +
    li("같은 메뉴를 홀에서 팔면", "재료비만 뺀 금액", w(hall)) +
    li("홀보다 덜 남는 금액", "", w(hall - left));
}
document.getElementById("app").addEventListener("change", function () { var v = this.value.split("|"); document.getElementById("rate").value = v[0]; UI.set("dlv", v[1]); });
UI.init(render); ${LISTEN}`
    },

    /* ---------- 월 손익 ---------- */
    {
      slug: "monthly-profit", kind: "calc", short: "식당 월 손익 계산기",
      title: "식당 월 손익 계산기 (순이익 계산)",
      tile: "홀과 배달 매출, 재료비, 인건비, 임대료를 넣으면 한 달에 실제로 남는 돈과 이익률을 계산합니다.",
      desc: "식당·카페 월 손익 계산기. 홀 매출과 배달 매출, 재료 원가율, 인건비, 임대료, 배달앱 비용, 카드 수수료를 넣으면 한 달 영업이익과 이익률, 비용 구성을 계산합니다.",
      foot: "부가가치세와 종합소득세, 사장님 본인 인건비는 포함하지 않았습니다. 필요하면 기타 비용에 넣으세요. 기본값은 예시입니다.",
      faq: [
        ["식당 순이익은 어떻게 계산하나요?", "한 달 매출에서 재료비, 인건비, 임대료, 공과금, 배달앱 비용, 카드 수수료, 기타 비용을 뺍니다. 남은 금액이 영업이익이고, 여기서 세금과 대출 원금을 내면 실제 손에 남는 돈이 됩니다."],
        ["배달앱 비용은 매출의 몇 %로 잡아야 하나요?", "중소기업중앙회의 2026년 실태조사에서는 배달앱 입점업체의 거래비용(중개수수료, 배달비, 광고비 등)이 배달 매출의 평균 26.2%였습니다. 가게의 정산 내역으로 실제 비율을 확인해 넣는 것이 정확합니다."]
      ],
      body: () => `<section class="hero">
    <span class="eyebrow">식당·카페 사장님용</span>
    <h1>월 손익 계산기</h1>
    <p class="lede">한 달 매출과 비용을 넣으면 실제로 남는 돈과 이익률을 계산합니다.</p>
  </section>
  <section class="card" aria-label="매출">
    <h2>한 달 매출</h2>
    <div class="grid2">
    ${money("hall", "홀·포장 매출", "2,000", "만원", "")}
    ${money("deli", "배달앱 매출", "1,000", "만원", "")}
    </div>
  </section>
  <section class="card" aria-label="매출에 따라 나가는 돈">
    <h2>팔 때마다 나가는 돈</h2>
    <div class="grid2">
    ${numf("cost", "재료 원가율", "35", "%", "전체 매출 대비", "0.5")}
    ${numf("app", "배달앱 비용", "26", "%", "배달 매출 대비. 수수료, 배달비, 광고비", "0.5")}
    </div>
    ${numf("card", "카드 수수료", "1.0", "%", "홀·포장 매출 대비. 매출 규모에 따라 다릅니다", "0.1")}
  </section>
  <section class="card" aria-label="고정비">
    <h2>매달 고정으로 나가는 돈</h2>
    <div class="grid2">
    ${money("labor", "인건비", "600", "만원", "4대보험 사업주 부담 포함")}
    ${money("rent", "임대료·관리비", "250", "만원", "")}
    </div>
    <div class="grid2">
    ${money("util", "전기·가스·수도", "100", "만원", "")}
    ${money("etc", "기타 비용", "100", "만원", "통신, 렌탈, 소모품, 이자 등")}
    </div>
  </section>
  <section class="result" id="box" aria-live="polite">
    <span class="label">한 달에 남는 돈 (영업이익)</span>
    <span class="big" id="net">0원</span>
    <span class="sub" id="sub"></span>
  </section>
  <section class="card">
    <h2>비용 구성</h2>
    <ul class="rows" id="rows"></ul>
  </section>
  <section class="card">
    <h2>매출이 달라지면</h2>
    <ul class="rows" id="scen"></ul>
    <p class="hint">홀과 배달 매출이 같은 비율로 늘거나 줄고, 고정비는 그대로라고 가정했습니다.</p>
  </section>
  <section class="card prose">
    <h2>읽는 법</h2>
    <ul>
      <li>영업이익은 세금과 사장님 본인 급여를 빼기 전 금액입니다. 본인 급여를 따로 잡으려면 인건비에 더해 넣으세요.</li>
      <li>재료비와 인건비를 합친 비율이 매출의 60~65%를 넘으면 임대료와 수수료를 내고 남기기가 빠듯하다고 보는 경우가 많습니다. 업종과 상권에 따라 다르니 참고 기준으로만 보세요.</li>
      <li>부가가치세는 매출에 포함되어 들어왔다가 나중에 내는 돈입니다. <a href="../vat/">부가세 계산기</a>로 따로 계산해 떼어 두세요.</li>
    </ul>
    <p>배달 한 건의 수수료는 <a href="../delivery-fee/">배달앱 수수료 계산기</a>, 본전 매출은 <a href="../break-even/">손익분기점 계산기</a>, 인건비는 <a href="../labor-cost/">알바 인건비 계산기</a>에서 계산할 수 있습니다.</p>
  </section>`,
      script: `function render() {
  var M = 10000, w = TAX.won, g = function (id) { return (Number(document.getElementById(id).value) || 0) / 100; };
  var hall = UI.num("hall") * M, deli = UI.num("deli") * M, sales = hall + deli;
  var fixed = [["인건비", UI.num("labor") * M], ["임대료·관리비", UI.num("rent") * M], ["전기·가스·수도", UI.num("util") * M], ["기타 비용", UI.num("etc") * M]];
  var fx = fixed.reduce(function (s, r) { return s + r[1]; }, 0);
  function calc(k) { var h = hall * k, d = deli * k, s = h + d; return s - s * g("cost") - d * g("app") - h * g("card") - fx; }
  var vars = [["재료비", sales * g("cost")], ["배달앱 비용", deli * g("app")], ["카드 수수료", hall * g("card")]];
  var net = calc(1), box = document.getElementById("box"); box.className = net < 0 ? "result minus" : "result";
  document.getElementById("net").textContent = (net < 0 ? "−" : "") + w(Math.abs(net));
  document.getElementById("sub").textContent = sales > 0 ? "매출 " + w(sales) + " · 이익률 " + (net / sales * 100).toFixed(1) + "%" : "매출을 입력하세요";
  function li(k, v, sum) { return '<li' + (sum ? ' class="sum"' : '') + '><span class="k">' + k + (sales > 0 && !sum ? ' <small>매출의 ' + (v / sales * 100).toFixed(1) + '%</small>' : '') + '</span><span class="v">' + w(v) + '</span></li>'; }
  var prime = sales > 0 ? (vars[0][1] + fixed[0][1]) / sales * 100 : 0;
  document.getElementById("rows").innerHTML = vars.concat(fixed).map(function (r) { return li(r[0], r[1]); }).join("") +
    li("비용 합계", sales - net, true) +
    '<li><span class="k">재료비 + 인건비 비율</span><span class="v">' + prime.toFixed(1) + '%</span></li>';
  document.getElementById("scen").innerHTML = [0.8, 0.9, 1.1, 1.2].map(function (k) {
    var p = calc(k);
    return '<li><span class="k">매출 ' + (k < 1 ? "−" : "+") + Math.round(Math.abs(k - 1) * 100) + '% <small>' + w(sales * k) + '</small></span><span class="v">' + (p < 0 ? "−" : "+") + w(Math.abs(p)) + '</span></li>';
  }).join("");
}
UI.init(render); ${LISTEN}`
    },

    /* ---------- 퇴직금 ---------- */
    {
      slug: "severance", kind: "calc", short: "퇴직금 계산기",
      title: "퇴직금 계산기",
      tile: "입사일, 퇴사일과 최근 3개월 급여로 예상 퇴직금을 계산합니다.",
      desc: "퇴직금 계산기. 입사일과 퇴사일, 퇴직 전 3개월 급여, 상여금, 연차수당으로 평균임금과 예상 퇴직금을 계산합니다.",
      foot: "평균임금이 통상임금보다 적으면 통상임금으로 계산하며, 퇴직소득세는 반영하지 않았습니다. 정확한 금액은 고용노동부 퇴직금 계산기나 노무사를 통해 확인하세요.",
      body: () => `<section class="hero">
    <span class="eyebrow">1년 이상 근무</span>
    <h1>퇴직금 계산기</h1>
    <p class="lede">1년 이상, 주 15시간 이상 일한 직원이 그만둘 때 받는 퇴직금을 계산합니다.</p>
  </section>
  <section class="card" aria-label="입력">
    <div class="grid2">
      <div class="field"><label for="start">입사일</label><div class="inputwrap"><input id="start" type="date" value="2023-03-02" style="text-align:left;font-size:17px"></div></div>
      <div class="field"><label for="end">퇴사일 (마지막 근무 다음 날)</label><div class="inputwrap"><input id="end" type="date" value="2026-12-01" style="text-align:left;font-size:17px"></div></div>
    </div>
    ${money("m3", "퇴사 전 3개월 급여 합계 (세전)", "9,000,000", "원", "기본급과 매달 받는 수당을 합친 금액")}
    <div class="grid2">
    ${money("bonus", "최근 1년 상여금", "", "원", "")}
    ${money("leave", "최근 1년 연차수당", "", "원", "")}
    </div>
  </section>
  <section class="result" id="box" aria-live="polite">
    <span class="label">예상 퇴직금 (세전)</span>
    <span class="big" id="sev">0원</span>
    <span class="sub" id="sub"></span>
  </section>
  <section class="card">
    <h2>계산 내역</h2>
    <ul class="rows" id="rows"></ul>
  </section>
  <section class="card prose">
    <h2>계산 방법</h2>
    <p>퇴직금 = 1일 평균임금 × 30일 × (재직일수 ÷ 365).</p>
    <p>1일 평균임금은 퇴사 전 3개월 동안 받은 임금 총액을 그 기간의 날짜 수로 나눈 금액입니다. 상여금과 연차수당은 1년치의 12분의 3을 더합니다.</p>
  </section>
  <section class="card faq">
    <h2>자주 묻는 질문</h2>
    <div><h3>알바도 퇴직금을 받나요?</h3><p>네. 한 주 15시간 이상, 1년 이상 일했다면 고용 형태와 상관없이 받습니다. 5인 미만 사업장도 같습니다.</p></div>
    <div><h3>언제까지 줘야 하나요?</h3><p>퇴사일로부터 14일 안에 지급해야 합니다. 서로 합의하면 늦출 수 있습니다.</p></div>
    <div><h3>월급에 퇴직금을 포함해 주기로 했는데요?</h3><p>월급에 퇴직금을 나눠 넣는 약정은 효력이 없습니다. 퇴사할 때 따로 지급해야 합니다.</p></div>
  </section>`,
      script: `function render() {
  var w = TAX.won, s = new Date(document.getElementById("start").value), e = new Date(document.getElementById("end").value);
  var box = document.getElementById("box"), ok = !isNaN(s) && !isNaN(e) && e > s;
  if (!ok) { document.getElementById("sev").textContent = "날짜를 확인하세요"; document.getElementById("sub").textContent = "퇴사일이 입사일보다 뒤여야 합니다."; document.getElementById("rows").innerHTML = ""; return; }
  var days = Math.round((e - s) / 86400000);
  var p = new Date(e); p.setMonth(p.getMonth() - 3);
  var d3 = Math.round((e - p) / 86400000);
  var total3 = UI.num("m3") + (UI.num("bonus") + UI.num("leave")) * 3 / 12;
  var avg = total3 / d3, sev = avg * 30 * days / 365;
  box.className = "result" + (days < 365 ? " minus" : "");
  document.getElementById("sev").textContent = days < 365 ? "대상 아님" : w(sev);
  document.getElementById("sub").textContent = days < 365 ? "재직 기간이 1년 미만이면 퇴직금이 생기지 않습니다." : "재직 " + Math.floor(days / 365) + "년 " + (days % 365) + "일";
  document.getElementById("rows").innerHTML =
    '<li><span class="k">재직일수</span><span class="v">' + days.toLocaleString("ko-KR") + '일</span></li>' +
    '<li><span class="k">3개월 임금 총액 <small>상여·연차수당 3/12 포함</small></span><span class="v">' + w(total3) + '</span></li>' +
    '<li><span class="k">3개월 날짜 수</span><span class="v">' + d3 + '일</span></li>' +
    '<li class="sum"><span class="k">1일 평균임금</span><span class="v">' + w(avg) + '</span></li>';
}
UI.init(render); ${LISTEN}`
    },

    /* ---------- 사이트 안내 ---------- */
    {
      slug: "about", kind: "site", short: "사이트 소개", title: "사이트 소개",
      desc: SITE + "는 매일 바뀌는 식자재 시세로 메뉴 원가와 발주량을 계산하도록 만든 무료 사이트입니다. 누가 왜 만들었는지, 자료는 어디서 오는지 소개합니다.",
      foot: "이 사이트의 정보는 참고용이며 법률·세무·노무 자문이 아닙니다.",
      body: () => `<section class="hero">
    <h1>${SITE} 소개</h1>
    <p class="lede">매일 바뀌는 식자재 시세를 메뉴 원가와 발주량으로 바로 이어 주는 무료 사이트입니다.</p>
  </section>
  <section class="card prose">
    <h2>왜 만들었나요</h2>
    <p>식자재 값은 매일 바뀌는데, 메뉴 원가는 개업할 때 한 번 계산하고 그대로 두는 가게가 많습니다. 양파와 대파 값이 두 배가 되어도 메뉴판은 그대로이고, 원가율이 얼마나 올랐는지는 월말에 통장을 보고서야 압니다.</p>
    <p>${SITE}는 식자재 유통 분야에서 일하는 운영자가 이 간격을 줄이려고 만들었습니다. 공개된 시세를 매일 받아 와 메뉴 원가로 다시 계산하고, 어느 메뉴가 얼마나 영향을 받는지 보여줍니다. 회원가입 없이 누구나 무료로 씁니다.</p>
  </section>
  <section class="card prose">
    <h2>무엇을 할 수 있나요</h2>
    <ul>
      <li><a href="../prices/">오늘의 식자재 시세</a>: 농수축산물의 도매·소매가격과 1주·1개월·1년 전 비교, 품목별 고르는 법과 보관법</li>
      <li><a href="../menus/">메뉴별 원가</a>: 자주 파는 메뉴의 1인분 재료비를 오늘 시세로 계산하고 기본 조리법과 함께 제공</li>
      <li><a href="../menu-cost/">원가 계산기</a>와 <a href="../my/">내 가게</a>: 내 메뉴를 저장하면 시세가 바뀔 때마다 원가율을 다시 계산</li>
      <li><a href="../order-list/">발주 목록</a>: 메뉴와 인분을 넣으면 재료별 필요량과 예상 금액을 합산</li>
      <li><a href="../guides/">운영 가이드</a>: 원가율, 가격 책정, 발주, 손질 손실, 재고 조사를 풀어 쓴 글</li>
      <li><a href="../suppliers/">구매처 비교</a>와 인건비·세금·배달 수수료 계산기</li>
    </ul>
  </section>
  <section class="card prose">
    <h2>자료는 어디서 오나요</h2>
    <ul>
      <li><b>시세</b>: 한국농수산식품유통공사(aT) KAMIS 농산물유통정보의 공개 조사가격입니다. 하루 세 번 자동으로 받아 오며, 페이지마다 조사일을 표시합니다. 주말과 공휴일에는 조사가 없어 직전 조사일 가격이 유지됩니다.</li>
      <li><b>메뉴 분량과 조리법</b>: 성인 1인분을 가정해 운영자가 정리한 예시입니다. 공식 기준이나 특정 업소의 레시피가 아니며, 화면에서 직접 고쳐 쓸 수 있습니다.</li>
      <li><b>품목 해설과 가이드</b>: 일반적으로 알려진 내용을 운영자가 정리해 쓴 글입니다.</li>
      <li><b>구매처 정보</b>: 각 업체의 공식 안내, 앱 소개, 언론 보도를 확인해 출처와 확인 날짜를 함께 적습니다.</li>
      <li><b>세금·보험·임금 기준</b>: 법령과 정부 고시를 따릅니다.</li>
    </ul>
  </section>
  <section class="card prose">
    <h2>정보를 다루는 원칙</h2>
    <ul>
      <li>직접 써 보지 않은 것을 써 본 것처럼 쓰지 않습니다. 구매처 비교는 공개 자료 정리이며 이용 후기가 아닙니다.</li>
      <li>예시와 어림값은 그렇다고 표시합니다. 확정되지 않은 내용은 예상이라고 적습니다.</li>
      <li>현재 어느 업체로부터도 대가를 받지 않습니다. 광고는 내용과 구분해 표시하고, 제휴 링크가 생기면 해당 위치에 밝힙니다.</li>
      <li>입력한 숫자와 저장한 메뉴는 사용자의 기기에만 저장되며 서버로 보내지 않습니다.</li>
    </ul>
  </section>
  <section class="card prose">
    <h2>이용할 때 유의할 점</h2>
    <p>시세는 전국 평균 조사가격이어서 실제 구매 가격과 다릅니다. 계산 결과는 입력한 값과 일반적인 기준에 따른 예상 금액입니다. 세금, 보험료, 임금처럼 중요한 결정은 홈택스, 4대보험 공단, 세무사나 노무사를 통해 확인하세요.</p>
    <p>틀린 내용이나 바뀐 조건을 발견하면 <a href="mailto:lion77q@naver.com">lion77q@naver.com</a> 또는 <a href="../contact/">문의 페이지</a>로 알려주세요. 확인해서 고치겠습니다.</p>
  </section>`
    },
    {
      slug: "privacy", kind: "site", short: "개인정보처리방침", title: "개인정보처리방침",
      desc: SITE + "의 개인정보처리방침입니다. 회원가입이 없고, 입력한 숫자는 서버로 전송되지 않습니다. 방문 통계에는 Google 애널리틱스를, 광고에는 Google 애드센스를 사용합니다.",
      foot: "시행일: 2026년 12월 11일 (방문 통계와 광고 도구 도입에 따라 개정)",
      body: () => `<section class="hero">
    <h1>개인정보처리방침</h1>
    <p class="lede">${SITE}는 회원가입을 받지 않으며, 방문자의 이름·연락처 같은 개인정보를 수집하지 않습니다.</p>
  </section>
  <section class="card prose">
    <h2>1. 수집하는 정보</h2>
    <p>이 사이트는 이름·연락처 같은 개인정보를 직접 수집하거나 저장하지 않습니다. 다만 방문 통계를 위해 아래 4번의 분석 도구를 사용합니다. 계산기에 입력한 금액과 날짜는 방문자의 기기 안에서만 계산되며 서버로 전송되지 않습니다.</p>
    <h2>2. 기기에 저장되는 정보</h2>
    <p>메뉴 원가·마진 계산기는 다시 방문했을 때 이어서 쓸 수 있도록 입력한 메뉴와 재료 내용을, 시세 페이지는 관심 품목으로 고른 목록을 방문자 브라우저의 저장 공간(localStorage)에 보관합니다. 또한 인터넷이 끊겨도 열리도록 방문한 페이지를 기기에 임시로 저장합니다. 이 내용은 운영자에게 전달되지 않으며, 브라우저의 사이트 데이터 삭제로 지울 수 있습니다.</p>
    <h2>3. 외부 서비스</h2>
    <ul>
      <li>호스팅: 이 사이트는 GitHub Pages로 제공됩니다. GitHub는 서비스 운영과 보안을 위해 접속 IP 주소 등 접속 기록을 수집할 수 있습니다.</li>
      <li>글꼴: 화면 글꼴을 jsDelivr에서 불러옵니다. 이 과정에서 jsDelivr에 접속 기록이 남을 수 있습니다.</li>
      <li>외부 링크: 구매처 등 외부 사이트로 이동하면 해당 사이트의 개인정보처리방침이 적용됩니다.</li>
    </ul>
    <h2>4. 방문 통계와 쿠키</h2>
    <p>이 사이트는 방문자 수와 많이 본 페이지를 파악하기 위해 Google 애널리틱스(Google LLC 제공)를 사용합니다. 이 도구는 방문자 브라우저에 쿠키를 저장하고, 방문한 페이지 주소, 방문 시각, 유입 경로, 기기와 브라우저 종류, 대략적인 지역 같은 이용 기록을 Google 서버로 보냅니다. 운영자는 개인을 식별할 수 없는 통계 형태로만 이 정보를 봅니다. 계산기에 입력한 숫자와 저장한 메뉴는 전송되지 않습니다.</p>
    <ul>
      <li>거부 방법: 브라우저 설정에서 쿠키를 차단하거나, Google이 제공하는 <a href="https://tools.google.com/dlpage/gaoptout?hl=ko" rel="noopener" target="_blank">애널리틱스 차단 브라우저 부가 기능</a>을 설치하면 수집되지 않습니다. 거부해도 사이트의 모든 기능을 그대로 쓸 수 있습니다.</li>
      <li>Google의 정보 처리 방식은 <a href="https://policies.google.com/technologies/partner-sites?hl=ko" rel="noopener" target="_blank">Google 개인정보처리방침 안내</a>에서 확인할 수 있습니다.</li>
    </ul>
    <h2>4-1. 광고</h2>
    <p>이 사이트는 Google 애드센스(Google LLC 제공) 광고를 싣기 위한 코드를 사용합니다. 광고가 표시되는 경우 Google과 제휴 광고 사업자는 쿠키를 사용해 방문자가 이 사이트나 다른 사이트를 방문한 기록을 바탕으로 광고를 보여줄 수 있습니다.</p>
    <ul>
      <li>맞춤 광고 끄기: <a href="https://adssettings.google.com/?hl=ko" rel="noopener" target="_blank">Google 광고 설정</a>에서 맞춤 광고를 끌 수 있습니다. 브라우저 설정에서 쿠키를 차단해도 됩니다.</li>
      <li>Google이 광고에서 정보를 사용하는 방식은 <a href="https://policies.google.com/technologies/ads?hl=ko" rel="noopener" target="_blank">Google 광고 정책 안내</a>에서 확인할 수 있습니다.</li>
      <li>광고는 사이트 내용과 구분되도록 표시하며, 계산 결과나 시세 내용은 광고주의 영향을 받지 않습니다.</li>
    </ul>
    <h2>5. 문의</h2>
    <p>개인정보와 관련한 문의는 <a href="../contact/">문의 페이지</a>에 안내된 방법으로 보내 주세요.</p>
    <h2>6. 변경</h2>
    <p>이 방침이 바뀌면 이 페이지에 시행일과 함께 올립니다.</p>
  </section>`
    },
    {
      slug: "contact", kind: "site", short: "문의", title: "문의",
      desc: SITE + "에 틀린 내용 제보, 추가 요청, 기타 문의를 보내는 방법입니다.",
      foot: "보내 주신 내용은 사이트 개선에만 사용합니다.",
      body: () => `<section class="hero">
    <h1>문의</h1>
    <p class="lede">틀린 내용, 바뀐 조건, 추가했으면 하는 계산기나 구매처가 있으면 알려주세요.</p>
  </section>
  <section class="card prose">
    <h2>보내는 방법</h2>
    <p>이메일로 보내 주세요. 보통 며칠 안에 확인합니다.</p>
    <a class="btn" href="mailto:lion77q@naver.com">lion77q@naver.com 으로 메일 쓰기</a>
    <p class="hint">틀린 내용 제보, 추가했으면 하는 기능이나 메뉴, 업체 정보 정정 요청, 광고·제휴 문의를 받습니다.</p>
  </section>
  <section class="card prose">
    <h2>알려주시면 좋은 내용</h2>
    <ul>
      <li>어느 페이지의 어떤 내용인지</li>
      <li>무엇이 틀렸거나 바뀌었는지, 확인할 수 있는 출처가 있다면 그 주소</li>
      <li>업체 관계자라면 공식 안내 페이지 주소</li>
      <li>광고·제휴 문의라면 회사 이름과 담당자, 제안 내용</li>
    </ul>
  </section>`
    }
  ];
};
