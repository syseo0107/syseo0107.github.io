/* 도매몰 주문 화면. 응답은 api.js(가상 API)가 만듭니다. */
(function () {
  "use strict";
  const L = window.Logic;
  const MALL = "C 온라인도매몰";
  const data = L.loadData(window.SAMPLE_CSV);
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const catalog = Object.fromEntries(data.items.map((it) => [it.품목ID, {
    name: it.품목명, category: it.분류, unit: it.단위, pack: it.주문묶음,
    price: data.pricesById[it.품목ID].find((p) => p.공급처 === MALL).매입단가,
  }]));

  // 발주 도우미가 주소 뒤에 붙여 준 주문을 읽습니다. 예: #P01x6,P04x6
  function fromHash() {
    const seen = {};
    decodeURIComponent(location.hash.slice(1)).split(",").forEach((t) => {
      const m = /^(P\d+)x(\d{1,4})$/.exec(t);
      if (m && catalog[m[1]] && Number(m[2]) > 0) seen[m[1]] = Number(m[2]);
    });
    return Object.entries(seen).map(([sku, quantity]) => ({ sku, quantity }));
  }
  // 이 페이지를 바로 열었을 때는 발주 도우미의 기본 추천(12/14 월, 비)을 보여 줍니다.
  function sample() {
    return L.run(data, { weekday: "월", weather: "비", event: "없음" }).orders
      .filter((r) => r.best === MALL).map((r) => ({ sku: r.item.품목ID, quantity: r.qty }));
  }

  const sigOf = (items) => items.map((i) => `${i.sku}x${i.quantity}`).join(",");
  const newKey = () => "demo-" + Math.random().toString(36).slice(2, 10);
  let api, items, from, key, step, last; // step: ready → sending → done | error

  function start() {
    let read = [];
    try { read = fromHash(); } catch { /* 잘못된 주소면 기본 주문 */ }
    items = read.length ? read : sample();
    from = sigOf(items);
    api = window.MallApi.createMallApi(catalog);
    key = newKey(); step = "ready"; last = null;
    render();
  }

  function render() {
    const total = items.reduce((a, i) => a + catalog[i.sku].price * i.quantity, 0);
    const ship = items.length && total < window.MallApi.FREE_SHIP_MIN ? window.MallApi.SHIP_FEE : 0;
    const err = step === "error" ? last.body.error : null;
    const bad = Object.fromEntries(((err && err.details) || []).map((d) => [d.sku, d]));

    $("rows").innerHTML = items.map((i) => {
      const c = catalog[i.sku], d = bad[i.sku];
      return `<tr class="${d ? "is-bad" : ""}"><th scope="row">${esc(c.name)}${d ? `<span class="why-bad">${d.suggested ? `${d.suggested}${esc(c.unit)}로 주문할 수 있어요` : "지금은 주문할 수 없어요"}</span>` : ""}</th>
        <td class="num">${i.quantity}${esc(c.unit)}</td><td class="num c-price">${L.won(c.price)}</td><td class="num">${L.won(c.price * i.quantity)}</td></tr>`;
    }).join("");
    $("ship").textContent = ship ? L.won(ship) : "무료";
    $("total").innerHTML = `${(total + ship).toLocaleString("ko-KR")}<small>원</small>`;

    const btn = $("go");
    btn.disabled = step === "sending" || !items.length;
    $("scenario").disabled = step === "sending" || step === "done";
    $("again").hidden = step !== "done";
    $("state").classList.toggle("is-error", step === "error");
    if (step === "ready") {
      $("title").textContent = `C 온라인도매몰에 ${items.length}개 품목을 주문해요`;
      $("state").textContent = "품목과 금액을 확인하고 주문을 넣어 주세요.";
      btn.textContent = "주문 넣기";
    } else if (step === "sending") {
      $("state").textContent = "도매몰에 주문을 보내고 있어요.";
      btn.textContent = "주문 넣는 중";
    } else if (step === "done") {
      $("title").textContent = "주문이 접수됐어요";
      $("state").textContent = `주문번호 ${last.body.orderNo}, 다음 날 배송 예정이에요.`;
      btn.textContent = "발주 도우미로 돌아가기";
    } else {
      $("title").textContent = "주문이 아직 접수되지 않았어요";
      $("state").textContent = !items.length ? "주문할 수 있는 품목이 남지 않았어요."
        : err.code === "OUT_OF_STOCK" ? "도매몰 재고가 모자란 품목이 있어요."
        : err.code === "INVALID_QUANTITY" ? "묶음 단위에 맞지 않는 품목이 있어요."
        : "도매몰이 잠시 응답하지 않아요. 다시 넣어도 두 번 주문되지 않아요.";
      btn.textContent = err.details ? "가능한 수량으로 주문하기" : "다시 넣기";
    }
    renderLog();
  }

  const STATUS = { 201: "201 Created", 409: "409 Conflict", 422: "422 Unprocessable Content", 503: "503 Service Unavailable" };
  function renderLog() {
    const req = (last && last.req) || api.buildRequest(items, key);
    $("req").textContent = `${req.method} ${req.url}\n${Object.entries(req.headers).map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n${JSON.stringify(req.body, null, 2)}`;
    $("res").textContent = step === "sending" ? "응답을 기다리고 있어요." : last ? `HTTP ${STATUS[last.status]}\n\n${JSON.stringify(last.body, null, 2)}` : "주문을 넣으면 여기에 응답이 보여요.";
  }

  async function submit() {
    if (step === "done") {
      window.close(); // 발주 도우미가 연 탭이면 닫고, 아니면 이동합니다.
      setTimeout(() => { location.href = "../"; }, 200);
      return;
    }
    if (step === "error" && last.body.error.details) {
      const fix = Object.fromEntries(last.body.error.details.map((d) => [d.sku, d.suggested]));
      items = items.map((i) => (i.sku in fix ? { ...i, quantity: fix[i.sku] } : i)).filter((i) => i.quantity > 0);
      key = newKey(); // 내용이 바뀌었으니 새 주문입니다.
      if (!items.length) { last = null; step = "ready"; render(); $("title").textContent = "주문할 수 있는 품목이 없어요"; $("state").textContent = "발주 도우미에서 다른 공급처를 확인해 주세요."; return; }
    }
    const req = api.buildRequest(items, key);
    step = "sending"; last = { req }; render();
    const res = await api.createOrder(req, $("scenario").value);
    last = { ...res, req };
    step = res.status === 201 ? "done" : "error";
    if (step === "done") {
      try {
        localStorage.setItem("mall-result", JSON.stringify({ at: Date.now(), from, orderNo: res.body.orderNo, total: res.body.total, adjusted: sigOf(items) !== from,
          ship: res.body.shippingFee, items: res.body.items.map((l) => ({ name: catalog[l.sku].name, unit: catalog[l.sku].unit, qty: l.quantity, amount: l.amount })) }));
      } catch { /* 저장이 막힌 브라우저에서는 이 페이지에서만 결과를 보여 줍니다. */ }
    }
    render();
    $("title").focus();
    scrollTo({ top: 0 });
    if (step === "done") window.Tour.emit("placed");
  }

  $("go").addEventListener("click", submit);
  $("again").addEventListener("click", () => {
    try { localStorage.removeItem("mall-result"); } catch { /* 저장이 막혀 있으면 지울 것도 없습니다. */ }
    $("scenario").value = "ok";
    start();
  });
  addEventListener("hashchange", start);
  start();

  // 발주 도우미에서 따라 하기 중에 넘어왔으면 이 페이지에서도 이어서 안내합니다.
  if (new URLSearchParams(location.search).get("tour") === "1") {
    const press = () => $("go").click();
    window.Tour.start([
      { no: 6, of: 7, title: "주문 넣기를 누르세요", text: "가상 API로 주문이 접수돼요. 실제 주문이나 결제는 일어나지 않아요.", until: "placed", target: () => $("go"), act: press },
      { no: 6, of: 7, title: "발주 도우미로 돌아가세요", text: "주문번호가 나왔어요. 돌아가면 마지막 단계를 이어서 안내해요.", target: () => $("go"), act: press },
    ]);
  }
})();
