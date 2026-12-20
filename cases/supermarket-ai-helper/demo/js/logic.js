/*
 * 동네 슈퍼 AI 발주 도우미 — 계산 로직 (프로토타입)
 *
 * [정직하게 밝혀 둡니다]
 * - 이 파일에는 학습된 AI 모델이나 외부 AI API(예: 언어 모델, 날씨 API, 공급처 가격 API)가 없습니다.
 * - 수요 예측은 "같은 요일 평균 + 최근 7일 평균"에 요일·날씨·행사 가정값(아래 표)을 곱하는 규칙 기반 계산입니다.
 * - 설명 문장은 정해 둔 문장 틀에 숫자를 채워 넣는 방식입니다. (언어 모델이 쓴 문장이 아님)
 * - 날씨·행사는 화면에서 사장님이 고르는 값입니다. (실제 서비스에서는 기상청 예보 등과 연결 예정)
 * - 공급처 가격은 가상의 고정 데이터입니다. (실제 서비스에서는 공급처 가격표 수집·연동 예정)
 * - 실제 서비스 단계에서는 가게별 데이터가 쌓이면 아래 가정값을 데이터로 학습한 값으로 바꾸는 것이 목표입니다.
 */
(function (root) {
  "use strict";

  // ── 가정값 표 (tools/make_sample_data.py 와 같은 값) ─────────────────────
  // "*"는 모든 품목, 그 밖의 키는 분류 이름 또는 품목 이름입니다. 품목 이름이 분류보다 우선합니다.
  const WEEKDAY_FX = {
    월: { "*": 0.92 }, 화: { "*": 0.95 }, 수: { "*": 1.0 }, 목: { "*": 1.0 },
    금: { "*": 1.08, 주류: 1.35, 과자: 1.2 },
    토: { "*": 1.15, 주류: 1.4, 과자: 1.25, 신선: 1.1 },
    일: { "*": 1.05, 신선: 1.15, 채소: 1.15 },
  };
  const WEATHER_FX = {
    맑음: {}, 흐림: { "*": 0.97 },
    비: { "*": 0.9, 가공식품: 1.25, 막걸리: 1.5, 음료: 0.85 },
    눈: { "*": 0.88, 가공식품: 1.3, 막걸리: 1.4, 음료: 0.8 },
    한파: { "*": 0.9, 가공식품: 1.3, 냉동: 1.2, "아이스크림 바": 0.5, 음료: 0.8 },
  };
  const EVENT_FX = {
    없음: {},
    "연말 모임": { 주류: 1.35, 과자: 1.3, 음료: 1.15 },
    "동네 행사": { "*": 1.1, 음료: 1.3, 과자: 1.3, 주류: 1.2 },
  };

  // ── 발주 규칙 (가정) ──────────────────────────────────────────────
  // 유통기한이 짧은 신선품(10일 이하)은 매일 주문해 하루치만, 나머지는 이틀에 한 번 주문해 이틀치를 채웁니다.
  const PERISHABLE_DAYS = 10;
  const SAFETY_RATE = { perishable: 0.15, normal: 0.3 }; // 하루 예측량의 15% / 30%를 여유분으로
  const FREE_SHIP_SUPPLIER = "C 온라인도매몰";
  const FREE_SHIP_MIN = 50000;
  const SHIP_FEE = 3000;

  // ── CSV 읽기 (따옴표로 감싼 값 안의 쉼표도 처리합니다. 예: "5만 원 미만 배송비 3,000원") ──
  function splitRow(line) {
    const out = [];
    let cur = "", q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) {
        if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') q = false;
        else cur += ch;
      } else if (ch === '"') q = true;
      else if (ch === ",") { out.push(cur); cur = ""; }
      else cur += ch;
    }
    out.push(cur);
    return out;
  }
  function parseCSV(text) {
    const lines = text.replace(/^﻿/, "").trim().split(/\r?\n/);
    const head = splitRow(lines.shift());
    return lines.map((l) => {
      const cells = splitRow(l);
      const row = {};
      head.forEach((h, i) => {
        const v = cells[i];
        row[h] = v !== "" && !isNaN(v) ? Number(v) : v;
      });
      return row;
    });
  }

  function loadData(csv) {
    const items = parseCSV(csv.items);
    const conditions = parseCSV(csv.conditions);
    const sales = parseCSV(csv.daily_sales);
    const inventory = parseCSV(csv.inventory);
    const prices = parseCSV(csv.supplier_prices);
    const suppliers = parseCSV(csv.suppliers);
    const condByDate = Object.fromEntries(conditions.map((c) => [c.날짜, c]));
    const stockById = Object.fromEntries(inventory.map((r) => [r.품목ID, r.현재재고]));
    const salesById = {};
    sales.forEach((s) => (salesById[s.품목ID] ||= []).push(s));
    const pricesById = {};
    prices.forEach((p) => (pricesById[p.품목ID] ||= []).push(p));
    return { items, conditions, condByDate, stockById, salesById, pricesById, suppliers };
  }

  // 표에서 품목에 맞는 배율 찾기
  function fx(table, item) {
    const all = table["*"] ?? 1;
    if (item.품목명 in table) return all * table[item.품목명];
    return all * (table[item.분류] ?? 1);
  }
  const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

  // ── a) 수요 예측 ─────────────────────────────────────────────────
  function forecastItem(data, item, ctx) {
    const hist = data.salesById[item.품목ID] || [];
    // 지난 날의 판매량에서 그날의 요일·날씨·행사 영향을 덜어 내 "평소 판매량"으로 맞춥니다.
    const normal = hist.map((s) => {
      const c = data.condByDate[s.날짜];
      const f = fx(WEEKDAY_FX[c.요일], item) * fx(WEATHER_FX[c.날씨], item) * fx(EVENT_FX[c.행사], item);
      return { ...s, normal: s.판매수량 / f };
    });
    const sameWd = normal.filter((s) => s.요일 === ctx.weekday);
    const last7 = normal.slice(-7);
    const base = 0.5 * avg(sameWd.map((s) => s.normal)) + 0.5 * avg(last7.map((s) => s.normal));

    const fWd = fx(WEEKDAY_FX[ctx.weekday], item);
    const fWeather = fx(WEATHER_FX[ctx.weather], item);
    const fEvent = fx(EVENT_FX[ctx.event], item);
    const value = base * fWd * fWeather * fEvent;

    return {
      item,
      history: hist.map((s) => s.판매수량),
      avg14: avg(hist.map((s) => s.판매수량)),
      base,
      factors: [
        { label: ctx.weekday + "요일", f: fWd },
        { label: ctx.weather, f: fWeather },
        { label: ctx.event, f: fEvent },
      ].filter((x) => Math.abs(x.f - 1) >= 0.02),
      value,
      expected: Math.round(value),
    };
  }

  // ── b) 발주 리스트 ───────────────────────────────────────────────
  function orderItem(data, fc) {
    const it = fc.item;
    const stock = data.stockById[it.품목ID] ?? 0;
    const perishable = it.유통기한일 <= PERISHABLE_DAYS;
    const coverDays = perishable ? 1 : 2;
    const safety = Math.ceil(fc.value * (perishable ? SAFETY_RATE.perishable : SAFETY_RATE.normal));
    const need = Math.ceil(fc.value * coverDays + safety - stock);
    const qty = need > 0 ? Math.ceil(need / it.주문묶음) * it.주문묶음 : 0;
    return {
      stock, perishable, coverDays, safety, need: Math.max(0, need), qty,
      packs: qty / it.주문묶음,
      extra: qty - Math.max(0, need), // 묶음 단위 때문에 더 들어오는 양
      // 화면에는 반올림한 예상치가 보이므로, 같은 숫자로 판정해야 "재고 20 · 예상 20인데 품절 위험" 같은 모순이 없습니다.
      stockoutRisk: stock < fc.expected,
      tight: stock >= fc.expected && stock < fc.value, // 반올림하면 같지만 실제로는 살짝 모자람
    };
  }

  // ── c) 가격 비교 ─────────────────────────────────────────────────
  function priceRows(data, rows) {
    return rows.map((r) => {
      const ps = (data.pricesById[r.item.품목ID] || []).slice();
      const min = Math.min(...ps.map((p) => p.매입단가));
      const max = Math.max(...ps.map((p) => p.매입단가));
      const best = ps.find((p) => p.매입단가 === min);
      return { ...r, prices: ps, min, max, best: best.공급처, gapPerUnit: max - min };
    });
  }

  function priceSummary(data, rows) {
    const names = data.suppliers.map((s) => s.공급처);
    const single = Object.fromEntries(names.map((n) => [n, 0]));
    const mixBySup = Object.fromEntries(names.map((n) => [n, 0]));
    rows.forEach((r) => {
      r.prices.forEach((p) => (single[p.공급처] += p.매입단가 * r.qty));
      mixBySup[r.best] += r.min * r.qty;
    });
    // C 온라인도매몰은 5만 원 미만이면 배송비 3,000원 (가상 조건)
    const ship = (sup, amount) => (sup === FREE_SHIP_SUPPLIER && amount > 0 && amount < FREE_SHIP_MIN ? SHIP_FEE : 0);
    names.forEach((n) => (single[n] += ship(n, single[n])));
    const mixShip = ship(FREE_SHIP_SUPPLIER, mixBySup[FREE_SHIP_SUPPLIER]);
    const mixTotal = Object.values(mixBySup).reduce((a, b) => a + b, 0) + mixShip;
    const cheapestSingle = names.reduce((a, b) => (single[a] <= single[b] ? a : b));
    const priciestSingle = names.reduce((a, b) => (single[a] >= single[b] ? a : b));
    return { single, mixBySup, mixShip, mixTotal, cheapestSingle, priciestSingle,
      saveVsPriciest: single[priciestSingle] - mixTotal };
  }

  // ── d) 설명 문장 (문장 틀 + 숫자) ───────────────────────────────────
  // 받침 유무에 따라 조사 고르기 (예: 도매몰이 / 마트가)
  function josa(word, withBatchim, without) {
    const c = word.charCodeAt(word.length - 1);
    if (c < 0xac00 || c > 0xd7a3) return word + without;
    return word + ((c - 0xac00) % 28 ? withBatchim : without);
  }
  const won = (n) => Math.round(n).toLocaleString("ko-KR") + "원";
  const pct = (f) => (f >= 1 ? "+" : "−") + Math.round(Math.abs(f - 1) * 100) + "%";

  function explain(r, ctx) {
    const it = r.item;
    const u = it.단위;
    const s = [];
    const typical = Math.round(r.base * (r.factors.find((f) => f.label.endsWith("요일"))?.f ?? 1));
    s.push(`평소 ${ctx.weekday}요일엔 ${typical}${u}쯤 팔려요.`);
    const ups = r.factors.filter((f) => f.f > 1 && !f.label.endsWith("요일"));
    const downs = r.factors.filter((f) => f.f < 1 && !f.label.endsWith("요일"));
    if (ups.length) s.push(`${ups.map((f) => f.label).join("·")} 영향으로 더 나갈 것 같아요(${ups.map((f) => pct(f.f)).join(", ")}).`);
    if (downs.length) s.push(`${downs.map((f) => f.label).join("·")} 영향으로 조금 덜 나갈 것 같아요(${downs.map((f) => pct(f.f)).join(", ")}).`);
    s.push(`내일 예상은 ${r.expected}${u}.`);
    if (r.qty > 0) {
      const box = it.주문묶음 > 1 ? `(${it.주문묶음}${u}들이 ${r.packs}박스)` : "";
      s.push(`재고가 ${r.stock}${u}라 ${r.coverDays === 1 ? "내일 하루" : "이틀"}치와 여유분 ${josa(r.safety + u, "을", "를")} 채우려면 ${r.qty}${u}${box} 주문하세요.`);
      if (r.perishable && r.extra >= it.주문묶음 / 2)
        s.push(`박스 단위라 ${josa(r.extra + u, "이", "가")} 더 들어와요. 유통기한이 ${it.유통기한일}일이니 앞쪽에 진열해 주세요.`);
      if (r.gapPerUnit > 0)
        s.push(`${josa(r.best, "이", "가")} 가장 싸서 ${u}당 최대 ${won(r.gapPerUnit)} 아껴요.`);
    } else {
      s.push(`재고 ${r.stock}${u}로 충분해서 오늘은 주문하지 않아도 돼요.`);
    }
    return s;
  }

  function headline(ctx, orders, summary) {
    const n = orders.length;
    const weatherTxt = { 맑음: "맑은 날씨가 예상돼요", 흐림: "흐린 날씨가 예상돼요", 비: "비 소식이 있어요",
      눈: "눈 소식이 있어요", 한파: "한파가 예보됐어요" }[ctx.weather];
    const eventTxt = ctx.event === "없음" ? "" : ` ${ctx.event}도 반영했어요.`;
    return `${ctx.label} ${weatherTxt}.${eventTxt} 오늘은 ${n}개 품목, 최저가 기준 약 ${won(summary.mixTotal)}어치 주문을 추천해요.`;
  }

  // ── 전체 계산 ────────────────────────────────────────────────────
  function run(data, ctx) {
    const rows = data.items.map((item) => {
      const fc = forecastItem(data, item, ctx);
      return { ...fc, ...orderItem(data, fc) };
    });
    const priced = priceRows(data, rows);
    const orders = priced.filter((r) => r.qty > 0);
    return { rows: priced, orders };
  }

  const api = { WEEKDAY_FX, WEATHER_FX, EVENT_FX, parseCSV, loadData, run, priceSummary, explain, headline, won, pct, josa };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Logic = api;
})(typeof window !== "undefined" ? window : globalThis);
