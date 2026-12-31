/*
 * C 온라인도매몰 가상 API (상품 목록 조회, 주문 넣기)
 * 실제 서버도, 실제 도매몰도 없습니다. 브라우저 안에서 진짜 API처럼 요청을 검사하고 응답을 돌려줍니다.
 * 실제 도매몰과 연결할 때는 listProducts와 createOrder 안을 fetch(...)로 바꾸면 됩니다.
 */
(function (root) {
  "use strict";
  const BASE = "https://api.c-mall.example/v1"; // .example은 실제로 쓸 수 없는 예시 전용 주소입니다.
  const FREE_SHIP_MIN = 50000, SHIP_FEE = 3000;

  // catalog: { sku: { name, category, unit, pack, price } }
  function createMallApi(catalog, delay = 900) {
    const accepted = new Map(); // 같은 Idempotency-Key로 다시 보내면 새 주문을 만들지 않고 처음 응답을 돌려줍니다.
    const failedOnce = new Set();
    const limits = {}; // "재고 부족" 상황에서 정해지는 남은 수량
    let seq = 1;

    function handle(req, scenario) {
      const key = req.headers["Idempotency-Key"];
      if (accepted.has(key)) return accepted.get(key);
      const items = req.body.items;
      const fail = (status, code, message, details) => ({ status, body: { error: { code, message, ...(details && { details }) } } });

      if (!items.length) return fail(422, "EMPTY_ORDER", "주문할 품목이 없습니다.");
      if (items.some((i) => !catalog[i.sku])) return fail(422, "UNKNOWN_SKU", "판매하지 않는 품목이 있습니다.");
      const odd = items.filter((i) => i.quantity % catalog[i.sku].pack);
      if (odd.length) {
        return fail(422, "INVALID_QUANTITY", "묶음 단위에 맞지 않는 수량이 있습니다.",
          odd.map((i) => ({ sku: i.sku, requested: i.quantity, suggested: Math.ceil(i.quantity / catalog[i.sku].pack) * catalog[i.sku].pack })));
      }
      if (scenario === "error" && !failedOnce.has(key)) {
        failedOnce.add(key);
        return fail(503, "TEMPORARILY_UNAVAILABLE", "도매몰 서버가 잠시 응답하지 않습니다.");
      }
      if (scenario === "stock") {
        if (!Object.keys(limits).length) {
          const most = items.reduce((a, b) => (b.quantity / catalog[b.sku].pack > a.quantity / catalog[a.sku].pack ? b : a));
          limits[most.sku] = most.quantity - catalog[most.sku].pack;
        }
        const short = items.filter((i) => i.sku in limits && i.quantity > limits[i.sku]);
        if (short.length) {
          return fail(409, "OUT_OF_STOCK", "재고가 모자란 품목이 있습니다.",
            short.map((i) => ({ sku: i.sku, requested: i.quantity, suggested: limits[i.sku] })));
        }
      }
      const lines = items.map((i) => ({ ...i, unitPrice: catalog[i.sku].price, amount: catalog[i.sku].price * i.quantity }));
      const itemsTotal = lines.reduce((a, l) => a + l.amount, 0);
      const shippingFee = itemsTotal < FREE_SHIP_MIN ? SHIP_FEE : 0;
      const res = { status: 201, body: {
        orderNo: `C-DEMO-${String(Date.now()).slice(-6)}${seq++}`, status: "accepted", delivery: "next_day",
        itemsTotal, shippingFee, total: itemsTotal + shippingFee, items: lines } };
      accepted.set(key, res);
      return res;
    }

    // GET /products?q=라면&category=가공식품
    function products({ q = "", category = "" }) {
      const list = Object.entries(catalog).map(([sku, c]) => ({ sku, name: c.name, category: c.category, unit: c.unit, packSize: c.pack, price: c.price }))
        .filter((p) => (!category || p.category === category) && p.name.replace(/\s/g, "").includes(q.replace(/\s/g, "")));
      return { status: 200, body: { asOf: "2026-12-13", count: list.length, products: list } };
    }

    return {
      buildListRequest: (query) => {
        const qs = Object.entries(query).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
        return { method: "GET", url: `${BASE}/products${qs ? "?" + qs : ""}`, headers: { Accept: "application/json", Authorization: "Bearer demo-key" }, query };
      },
      listProducts: (req) => new Promise((ok) => setTimeout(() => ok(products(req.query)), delay)),
      buildRequest: (items, key) => ({
        method: "POST", url: `${BASE}/orders`,
        headers: { "Content-Type": "application/json", Authorization: "Bearer demo-key", "Idempotency-Key": key },
        body: { buyer: "동네 슈퍼(가상)", items: items.map((i) => ({ sku: i.sku, quantity: i.quantity })) },
      }),
      createOrder: (req, scenario) => new Promise((ok) => setTimeout(() => ok(handle(req, scenario)), delay)),
    };
  }

  const api = { createMallApi, FREE_SHIP_MIN, SHIP_FEE };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.MallApi = api;
})(typeof window !== "undefined" ? window : globalThis);
