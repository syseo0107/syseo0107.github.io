/* 도매몰 상품 목록 조회 화면. 응답은 api.js(가상 API)가 만듭니다. */
(function () {
  "use strict";
  const L = window.Logic;
  const data = L.loadData(window.SAMPLE_CSV);
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const catalog = Object.fromEntries(data.items.map((it) => [it.품목ID, {
    name: it.품목명, category: it.분류, unit: it.단위, pack: it.주문묶음,
    price: data.pricesById[it.품목ID].find((p) => p.공급처 === "C 온라인도매몰").매입단가,
  }]));
  const api = window.MallApi.createMallApi(catalog, 400);
  $("category").insertAdjacentHTML("beforeend", [...new Set(data.items.map((i) => i.분류))].map((c) => `<option>${esc(c)}</option>`).join(""));

  let turn = 0; // 늦게 온 예전 응답이 새 결과를 덮지 않게 합니다.
  async function load() {
    const mine = ++turn;
    const req = api.buildListRequest({ q: $("q").value.trim(), category: $("category").value });
    $("state").textContent = "도매몰에서 가격을 가져오고 있어요.";
    $("req").textContent = `${req.method} ${req.url}\n${Object.entries(req.headers).map(([k, v]) => `${k}: ${v}`).join("\n")}`;
    $("res").textContent = "응답을 기다리고 있어요.";
    const res = await api.listProducts(req);
    if (mine !== turn) return;
    const list = res.body.products;
    $("state").textContent = list.length ? `상품 ${list.length}개, 12/13 기준 가격이에요.` : "맞는 상품이 없어요. 다른 이름으로 찾아 보세요.";
    $("rows").innerHTML = list.map((p) => `<tr><th scope="row">${esc(p.name)}</th><td class="c-price">${esc(p.category)}</td><td class="num">${p.packSize}${esc(p.unit)}</td><td class="num">${L.won(p.price)}</td></tr>`).join("")
      || '<tr><td colspan="4" class="empty">조회된 상품이 없어요.</td></tr>';
    $("res").textContent = `HTTP 200 OK\n\n${JSON.stringify(res.body, null, 2)}`;
  }
  $("find").addEventListener("submit", (e) => { e.preventDefault(); load(); });
  $("category").addEventListener("change", load);
  load();
})();
