/* 화면 그리기. 계산은 js/logic.js 에 있습니다. */
(function () {
  "use strict";
  const L = window.Logic;
  const data = L.loadData(window.SAMPLE_CSV);
  const $ = (id) => document.getElementById(id);
  const escTip = (s) => esc(esc(s)); // data-tip은 innerHTML로 다시 그려지므로 한 번 더 이스케이프
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const SUPS = data.suppliers.map((s) => s.공급처);
  const SUP_INFO = Object.fromEntries(data.suppliers.map((s) => [s.공급처, s]));

  // 예측할 날: 데이터 마지막 날(12/13) 다음 날부터 7일
  const WD = "일월화수목금토";
  const days = [...Array(7)].map((_, i) => {
    const d = new Date(2026, 11, 14 + i);
    const wd = WD[d.getDay()];
    const md = `${d.getMonth() + 1}/${d.getDate()}`;
    return { value: wd, text: `${md} (${wd})${i === 0 ? " 내일" : ""}`, name: i === 0 ? `내일(${md} ${wd})` : `${md}(${wd})`, short: i === 0 ? "내일" : md };
  });
  const fill = (sel, opts) => (sel.innerHTML = opts.map((o) => `<option value="${esc(o.value)}">${esc(o.text)}</option>`).join(""));
  fill($("weekday"), days);
  fill($("weather"), Object.keys(L.WEATHER_FX).map((v) => ({ value: v, text: v })));
  fill($("event"), Object.keys(L.EVENT_FX).map((v) => ({ value: v, text: v })));
  $("weather").value = "비";

  const emit = (name) => window.Tour && window.Tour.emit(name); // 따라 하기 안내에 무슨 일이 있었는지 알립니다.
  let state = null; // { ctx, rows, orders, include:{id:bool}, qty:{id:number} }

  function ctxNow() {
    const d = days[$("weekday").selectedIndex];
    return { weekday: d.value, name: d.name, short: d.short, weather: $("weather").value, event: $("event").value };
  }

  function spark(hist) {
    const max = Math.max(...hist, 1);
    const bw = 6, gap = 2, h = 24;
    const bars = hist.map((v, i) => {
      const bh = Math.max(1, Math.round((v / max) * h));
      return `<rect x="${i * (bw + gap)}" y="${h - bh}" width="${bw}" height="${bh}" rx="1"/>`;
    }).join("");
    return `<svg class="spark" viewBox="0 0 ${hist.length * (bw + gap) - gap} ${h}" role="img" aria-label="지난 14일 판매량: ${hist.join(", ")}">${bars}</svg>`;
  }

  // 모든 품목에 같은 배율이 붙는 요인(예: 월요일 −8%)은 표 위에 한 번만 보여 주고,
  // 표에는 품목마다 다른 부분만 남깁니다.
  function commonFactors(rows) {
    const labels = [state.ctx.weekday + "요일", state.ctx.weather, state.ctx.event];
    return labels.map((label) => {
      const count = {};
      rows.forEach((r) => {
        const f = (r.factors.find((x) => x.label === label) || { f: 1 }).f.toFixed(3);
        count[f] = (count[f] || 0) + 1;
      });
      const [f] = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
      return { label, f: Number(f) };
    });
  }

  function renderForecast(rows) {
    const max = Math.max(...rows.map((r) => Math.max(r.value, r.avg14)));
    const common = commonFactors(rows);
    const shown = common.filter((c) => Math.abs(c.f - 1) >= 0.02);
    $("fc-title").textContent = `전체 ${rows.length}개 품목, ${state.ctx.short} 기준`;
    $("fc-common").innerHTML = shown.length
      ? `<b>모든 품목 공통</b> ${shown.map((c) => `<span class="chip ${c.f > 1 ? "chip--up" : "chip--down"}">${esc(c.label)} ${L.pct(c.f)}</span>`).join("")}`
      : `<b>모든 품목 공통</b> <span class="muted">평소와 같은 조건이에요</span>`;
    $("fc-body").innerHTML = rows.map((r) => {
      const diff = common.map((c) => {
        const f = (r.factors.find((x) => x.label === c.label) || { f: 1 }).f;
        return Math.abs(f - c.f) < 0.005 ? null : { label: c.label, f };
      }).filter(Boolean);
      const chips = diff.map((f) => `<span class="chip ${f.f > 1 ? "chip--up" : "chip--down"}">${esc(f.label)} ${L.pct(f.f)}</span>`).join("");
      return `<tr>
        <th scope="row">${esc(r.item.품목명)}</th>
        <td>${spark(r.history)}</td>
        <td><div class="bar" tabindex="0" data-tip="${escTip(r.item.품목명)}<br>${state.ctx.short} 예상 <b>${r.expected}${esc(r.item.단위)}</b><br>지난 14일 하루 평균 ${r.avg14.toFixed(1)}${esc(r.item.단위)}" aria-label="${esc(r.item.품목명)} ${state.ctx.short} 예상 ${r.expected}${esc(r.item.단위)}, 지난 14일 하루 평균 ${r.avg14.toFixed(1)}">
          <span class="bar__track"><span class="bar__fill" style="width:${(r.value / max) * 100}%"></span><i class="bar__avg" style="left:${(r.avg14 / max) * 100}%"></i></span><b>${r.expected}</b><small>${esc(r.item.단위)}</small></div></td>
        <td class="chips">${chips || '<span class="sr">없음</span>'}</td>
      </tr>`;
    }).join("");
  }

  // 재고가 모자란 품목을 먼저, 미리 채워 둘 품목을 나중에 한 묶음씩 보여 줍니다.
  // 상태는 묶음 제목이 한 번만 말하고, 줄마다 배지를 붙이지 않습니다.
  function renderOrders() {
    const { orders, ctx } = state;
    $("exp-head").textContent = `${ctx.short} 예상`;
    const groups = [
      { cls: "is-risk", title: "먼저 챙길 것", note: `재고가 ${ctx.short} 예상보다 적어요`, list: orders.filter((r) => r.stockoutRisk) },
      { cls: "", title: "채워 둘 것", note: "당장은 괜찮지만 여유분이 모자라요", list: orders.filter((r) => !r.stockoutRisk) },
    ].filter((g) => g.list.length);
    $("order-body").innerHTML = groups.map((g) => `<tr class="grp ${g.cls}"><th colspan="7" scope="rowgroup"><b>${g.title} ${g.list.length}개</b><span>${g.note}</span></th></tr>`
      + g.list.map(orderRow).join("")).join("");
  }

  function orderRow(r) {
    const id = r.item.품목ID;
    const u = esc(r.item.단위);
    const name = esc(r.item.품목명);
    const n = r.item.주문묶음;
    return `<tr class="row" data-row="${id}">
        <td class="c-chk"><label class="hit"><input type="checkbox" data-inc="${id}" checked aria-label="${name} 주문에 포함"></label></td>
        <th scope="row" class="c-name">${name}<span class="meta">재고 ${r.stock}${u}, ${state.ctx.short} 예상 ${r.expected}${u}</span></th>
        <td class="num c-stock">${r.stock}${u}</td>
        <td class="num c-exp">${r.expected}${u}</td>
        <td class="c-qty"><span class="step"><button type="button" data-step="-1" data-id="${id}" aria-label="${name} ${n}${u} 줄이기">−</button><input class="qty" type="number" inputmode="numeric" min="0" max="9999" step="${n}" value="${r.qty}" data-qty="${id}" aria-label="${name} 주문 수량(${u})"><button type="button" data-step="1" data-id="${id}" aria-label="${name} ${n}${u} 늘리기">+</button></span><span class="unit">${u}</span>
          <span class="rec" data-rec="${id}" hidden>추천 ${r.qty}${u}</span>
          <span class="qwarn" data-warn="${id}" hidden>${n}${u} 단위로 주문해요</span></td>
        <td class="c-sup">${esc(r.best)}</td>
        <td class="c-why"><button type="button" class="why-btn" data-why="${id}" aria-expanded="false" aria-controls="why-${id}" aria-label="${name} 이유 보기">이유</button></td>
      </tr>
      <tr class="why" id="why-${id}" hidden><td colspan="7"><div class="why__in">${cover(r)}<p>${explain(r).map((l) => `<span>${esc(l)}</span>`).join("")}</p></div></td></tr>`;
  }

  // 설명 문장 틀은 "내일" 기준이라, 다른 날을 고르면 "그날"로 바꿔 보여 줍니다.
  function explain(r) {
    const lines = L.explain(r, state.ctx);
    return state.ctx.short === "내일" ? lines : lines.map((l) => l.replace(/내일/g, "그날"));
  }

  function activeOrders() {
    return state.orders
      .filter((r) => state.include[r.item.품목ID] && state.qty[r.item.품목ID] > 0)
      .map((r) => ({ ...r, qty: state.qty[r.item.품목ID] }));
  }

  function renderSummary() {
    const act = activeOrders();
    const sum = L.priceSummary(data, act);
    $("price-head").innerHTML = `<tr><th scope="col">품목</th><th scope="col" class="num">수량</th>${SUPS.map((s) => `<th scope="col" class="num">${esc(s)}</th>`).join("")}<th scope="col" class="num">최저가 합계</th></tr>`;
    $("price-body").innerHTML = act.map((r) => {
      const cells = SUPS.map((s) => {
        const p = r.prices.find((x) => x.공급처 === s);
        const best = p.매입단가 === r.min;
        return `<td class="num ${best ? "is-best" : ""}">${best ? '<span class="sr">최저 </span>' : ""}${p.매입단가.toLocaleString("ko-KR")}</td>`;
      }).join("");
      return `<tr><th scope="row">${esc(r.item.품목명)}</th><td class="num">${r.qty}${esc(r.item.단위)}</td>${cells}<td class="num strong">${(r.min * r.qty).toLocaleString("ko-KR")}</td></tr>`;
    }).join("") || `<tr><td colspan="${SUPS.length + 3}" class="empty">주문에 넣은 품목이 없어요.</td></tr>`;
    $("price-foot").innerHTML = `
      <tr><th scope="row" colspan="2">한 곳에서 모두 살 때</th>${SUPS.map((s) => `<td class="num ${s === sum.cheapestSingle ? "strong" : ""}">${L.won(sum.single[s])}</td>`).join("")}<td></td></tr>
      <tr class="row-best"><th scope="row" colspan="2">품목마다 최저가로 나눠 살 때</th>${SUPS.map((s) => `<td class="num">${sum.mixBySup[s] ? L.won(sum.mixBySup[s]) : "—"}</td>`).join("")}<td class="num strong">${L.won(sum.mixTotal)}</td></tr>`;
    $("price-note").textContent =
      `매입가는 가상 데이터입니다. C 온라인도매몰은 5만 원 미만 주문 시 배송비 3,000원을 더했습니다${sum.mixShip ? "(나눠 사기에 포함됨)" : ""}. ` +
      `가장 비싼 한 곳(${sum.priciestSingle})에서 모두 사는 것보다 ${L.won(sum.saveVsPriciest)} 아낄 수 있어요. 직접 가야 하는 곳이 늘어나는 수고는 사장님이 판단해 주세요.`;

    $("headline").textContent = act.length ? `오늘 ${act.length}개 품목을 주문하세요`
      : state.orders.length ? "주문할 품목을 골라 주세요" : "오늘은 주문할 품목이 없어요";
    // 주문 요약: 총액 하나를 크게, 공급처별 금액은 작게
    $("sum-total").innerHTML = `${Math.round(sum.mixTotal).toLocaleString("ko-KR")}<small>원</small>`;
    $("sum-list").innerHTML = groupBySupplier(act).map(({ sup, list }) => {
      const shipped = sup === "C 온라인도매몰" && sum.mixShip;
      return `<li><span>${esc(sup)}<small>${list.length}개 품목${shipped ? ", 배송비 포함" : ""}</small></span><b>${L.won(sum.mixBySup[sup] + (shipped ? sum.mixShip : 0))}</b></li>`;
    }).join("");
    const save = sum.single[sum.cheapestSingle] - sum.mixTotal;
    $("sum-save").textContent = !act.length ? "주문에 넣은 품목이 없어요."
      : save > 0 ? `한 곳에서 모두 사는 것보다 ${L.won(save)} 이상 덜 들어요.`
      : save < 0 ? `${sum.cheapestSingle} 한 곳에서 모두 사면 ${L.won(-save)} 덜 들어요.`
      : `${sum.cheapestSingle} 한 곳에서 모두 살 때와 금액이 같아요.`;
    $("confirm").disabled = !act.length;
    renderPriceViz(act, sum);
  }

  // 구매 방법별 총액(가로 막대)
  function renderPriceViz(act, sum) {
    if (!act.length) {
      $("buy-title").textContent = "주문에 넣은 품목이 없어요";
      $("buy-bars").innerHTML = "";
      return;
    }
    // 총액은 4% 안쪽으로 비슷해서 0부터 그리면 차이가 안 보입니다.
    // 그래서 "나눠 살 때보다 더 드는 돈"을 0부터 그립니다.
    const opts = SUPS.map((s) => ({ label: `${s}에서 모두`, v: sum.single[s], sup: s, extra: sum.single[s] - sum.mixTotal }));
    const maxExtra = Math.max(...opts.map((o) => o.extra), 1);
    $("buy-title").textContent = `공급처 ${SUPS.length}곳, 주문할 ${act.length}개 품목`;
    $("buy-bars").innerHTML = `<div class="hbar hbar--base"><span class="hbar__k">품목마다 싼 곳에서 나눠 살 때</span><span class="hbar__track"></span><span class="hbar__v">${L.won(sum.mixTotal)}</span></div>` +
      opts.map((o) => {
        const ship = o.sup === "C 온라인도매몰" && sum.single[o.sup] - act.reduce((a, r) => a + r.prices.find((p) => p.공급처 === o.sup).매입단가 * r.qty, 0) > 0 ? " · 배송비 포함" : "";
        return `<div class="hbar" tabindex="0"
          data-tip="${escTip(o.label)} 살 때${ship}<br>총 <b>${L.won(o.v)}</b><br>나눠 살 때보다 ${L.won(o.extra)} 더"
          aria-label="${esc(o.label)} 살 때 총 ${L.won(o.v)}, 나눠 살 때보다 ${L.won(o.extra)} 더 듦">
        <span class="hbar__k">${esc(o.label)}</span>
        <span class="hbar__track"><span class="hbar__fill" style="width:${Math.max(0, o.extra / maxExtra) * 100}%"></span></span>
        <span class="hbar__v">+${L.won(o.extra)}<small>총 ${Math.round(o.v / 1000).toLocaleString("ko-KR")}천 원</small></span>
      </div>`;
      }).join("") + `<p class="viz__note">막대는 나눠 살 때보다 더 드는 돈이에요. 작은 숫자는 그곳에서 모두 살 때 총액이에요.</p>`;

  }

  // 공급처마다 주문 방법이 다릅니다. A = 메일과 문자, B = 전화, C = 온라인 주문(API)
  const itemLines = (list) => list.map((r) => {
    const box = r.item.주문묶음 > 1 && r.qty % r.item.주문묶음 === 0 ? ` (${r.qty / r.item.주문묶음}박스)` : "";
    return `- ${r.item.품목명} ${r.qty}${r.item.단위}${box}`;
  });
  const channelOf = (sup) => {
    const m = SUP_INFO[sup]["주문 방법"] || "";
    return m.includes("메일") ? "mail" : m.includes("전화") ? "call" : "api";
  };
  function supplierText(sup, list) {
    if (channelOf(sup) !== "mail") return itemLines(list).join("\n");
    return ["안녕하세요. 동네 슈퍼(가상)입니다.", "내일 받을 물건 주문드립니다.", "", ...itemLines(list), "", "확인 부탁드립니다."].join("\n");
  }
  const mailSubject = (list) => `[발주] 동네 슈퍼(가상) ${list.length}개 품목`;
  const smsText = (list) => `동네 슈퍼(가상)입니다. ${list.length}개 품목 발주서를 메일로 보냈습니다. 확인 부탁드립니다.`;
  // 도매몰 페이지에 넘길 주문. 예: P01x6,P04x6
  const orderSig = (list) => list.map((r) => `${r.item.품목ID}x${r.qty}`).join(",");

  function groupBySupplier(act) {
    const by = {};
    act.forEach((r) => (by[r.best] ||= []).push(r));
    return SUPS.filter((s) => by[s]).map((s) => ({ sup: s, list: by[s] }));
  }

  // ── 주문 내역 ─────────────────────────────────────────────
  // 이 브라우저에만 저장합니다. 한 번의 발주(batch)에 공급처별 주문을 모읍니다.
  // batch = { at, key, cond, orders: 보낸 주문, rest: 전화할 곳과 아직 안 보낸 곳 }
  const HISTORY = "order-history", HOUR = 3600e3;
  const readStore = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  let history = readStore(HISTORY);
  if (!Array.isArray(history)) history = [];
  let batch = null, batchLive = false, fresh = false; // batchLive: 새로고침 뒤 처음 추천값으로 지난 내역을 덮지 않게 합니다.
  const sending = {}; // 보내는 중인 단계. mail → sms
  const saveHistory = () => { try { localStorage.setItem(HISTORY, JSON.stringify(history)); } catch { /* 저장이 막히면 화면을 닫을 때까지만 남습니다. */ } };
  const ctxKey = () => `${state.ctx.weekday}|${state.ctx.weather}|${state.ctx.event}`;
  const lastOrder = (sup) => batch && batch.orders.filter((o) => o.sup === sup).pop();
  const snapshot = (sup, list, ship) => ({
    sup, sig: orderSig(list), total: list.reduce((a, r) => a + r.min * r.qty, 0) + ship, ship,
    items: list.map((r) => ({ name: r.item.품목명, qty: r.qty, unit: r.item.단위, amount: r.min * r.qty })),
  });

  // 조건이 같고 한 시간 안에 하던 발주가 있으면 이어서 씁니다.
  function pickBatch() {
    const b = history[0];
    batch = !fresh && b && b.key === ctxKey() && Date.now() - b.at < HOUR ? b : null;
    batchLive = false;
  }

  function record(order) {
    if (!batch) {
      batch = { at: Date.now(), key: ctxKey(), cond: `${state.ctx.name}, ${state.ctx.weather}${state.ctx.event === "없음" ? "" : ", " + state.ctx.event}`, orders: [], rest: [] };
      history.unshift(batch);
      history = history.slice(0, 30);
    }
    batchLive = true;
    // 메일은 고쳐 보내면 앞의 발주를 대신하고, 도매몰은 넣을 때마다 따로 접수됩니다.
    if (channelOf(order.sup) === "mail" && lastOrder(order.sup)) {
      batch.orders = batch.orders.filter((o) => o.sup !== order.sup);
      order.resent = true;
    }
    batch.orders.push({ ...order, at: Date.now() });
    syncRest();
    emit(channelOf(order.sup) === "api" ? "ordered" : "sent");
  }

  // 아직 보내지 않은 공급처와 전화로 주문할 공급처도 내역에 함께 보여 줍니다.
  function syncRest() {
    if (batch && batchLive) {
      const act = activeOrders();
      const sum = L.priceSummary(data, act);
      batch.rest = groupBySupplier(act).filter(({ sup }) => !lastOrder(sup))
        .map(({ sup, list }) => snapshot(sup, list, channelOf(sup) === "api" ? sum.mixShip : 0));
    }
    saveHistory();
    $("history-n").textContent = history.length || "";
  }

  // 도매몰 페이지가 남긴 결과를 내역으로 옮깁니다. 같은 주문번호는 한 번만 넣습니다.
  function takeMallResult() {
    const r = readStore("mall-result");
    if (!r || !Array.isArray(r.items) || Date.now() - r.at > HOUR) return;
    if (history.some((b) => b.orders.some((o) => o.ref === r.orderNo))) return;
    record({ sup: "C 온라인도매몰", sig: r.from, ref: r.orderNo, total: r.total, ship: r.ship, items: r.items, adjusted: r.adjusted });
  }

  function historyRow(o, isRest) {
    const ch = channelOf(o.sup);
    const status = ch === "call" ? `전화 주문 ${SUP_INFO[o.sup].전화번호}`
      : isRest ? "아직 주문하지 않았어요"
      : ch === "mail" ? `메일과 문자 보냄${o.resent ? " (고쳐서 다시 보냄)" : ""}` : `접수됨 ${o.ref}`;
    return `<details class="h-row ${isRest && ch !== "call" ? "is-wait" : ""}">
      <summary><span class="h-row__k"><b>${esc(o.sup)}</b><small>${esc(status)}</small></span><span class="h-row__v">${o.items.length}개 품목<b>${L.won(o.total)}</b></span></summary>
      <ul>${o.items.map((i) => `<li><span>${esc(i.name)} ${i.qty}${esc(i.unit)}</span><span>${L.won(i.amount)}</span></li>`).join("")}${o.ship ? `<li><span>배송비</span><span>${L.won(o.ship)}</span></li>` : ""}</ul>
      ${o.adjusted ? '<p>도매몰에서 가능한 수량으로 고쳐 넣었어요.</p>' : ""}
    </details>`;
  }

  function renderHistory() {
    const when = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`; };
    $("history-lead").textContent = history.length ? "공급처를 누르면 주문한 품목이 보여요." : "아직 주문한 내역이 없어요. 공급처별로 주문하면 여기에 남아요.";
    $("history-clear").hidden = !history.length;
    $("history-list").innerHTML = history.map((b) => {
      const waiting = b.rest.filter((o) => channelOf(o.sup) !== "call");
      const calls = b.rest.filter((o) => channelOf(o.sup) === "call");
      const total = [...b.orders, ...calls].reduce((a, o) => a + o.total, 0);
      const rows = [...b.orders.map((o) => [o, false]), ...b.rest.map((o) => [o, true])].sort((x, y) => SUPS.indexOf(x[0].sup) - SUPS.indexOf(y[0].sup));
      return `<section class="h-batch"><header><div><h3>${when(b.at)} 주문</h3><p>${esc(b.cond)} 기준${waiting.length ? `. <b>${waiting.length}곳이 남았어요</b>` : ""}</p></div><strong>${L.won(total)}</strong></header>${rows.map(([o, r]) => historyRow(o, r)).join("")}</section>`;
    }).join("");
  }

  function renderSend() {
    const act = activeOrders();
    const sum = L.priceSummary(data, act);
    $("send-list").innerHTML = groupBySupplier(act).map(({ sup, list }) => {
      const info = SUP_INFO[sup];
      const ch = channelOf(sup);
      const sub = list.reduce((a, r) => a + r.min * r.qty, 0) + (ch === "api" ? sum.mixShip : 0);
      const text = esc(supplierText(sup, list));
      const body = ch === "mail"
        ? `<dl class="msg"><dt>메일</dt><dd class="msg__to">${esc(info.이메일)}</dd><dd><b>${esc(mailSubject(list))}</b><pre>${text}</pre></dd></dl>
           <dl class="msg"><dt>문자</dt><dd class="msg__to">${esc(info.전화번호)}</dd><dd>${esc(smsText(list))}</dd></dl>`
        : `<div class="msg"><pre>${text}</pre></div>`;
      return `<article class="sup" data-sup="${esc(sup)}" data-ch="${ch}">
        <header class="sup__head"><h3>${esc(sup)}</h3><span>${esc(info["주문 방법"])}, ${esc(info["받는 방법"])}</span></header>
        ${body}
        <p class="sup__sum">${list.length}개 품목, 약 ${L.won(sub)}</p>
        <div class="sup__act" aria-live="polite"></div>
      </article>`;
    }).join("");
    renderActions();
  }

  // 카드 아래쪽(다음 행동과 결과)만 다시 그립니다.
  function renderActions() {
    syncRest();
    const act = activeOrders();
    const groups = groupBySupplier(act);
    let left = 0, calls = "";
    groups.forEach(({ sup, list }) => {
      const box = document.querySelector(`.sup[data-sup="${sup}"] .sup__act`);
      if (!box) return;
      const ch = channelOf(sup), sig = orderSig(list);
      let html;
      if (ch === "call") {
        calls = sup;
        html = `<p class="phone"><span>전화로 주문하세요</span><b>${esc(SUP_INFO[sup].전화번호)}</b></p>`;
      } else if (ch === "mail") {
        const s = lastOrder(sup);
        const same = s && s.sig === sig;
        if (!same || sending[sup]) left++;
        if (sending[sup]) html = `<button type="button" class="btn" disabled>${sending[sup] === "mail" ? "메일 보내는 중" : "문자 보내는 중"}</button>`;
        else if (same) html = `<p class="done"><b>메일과 문자를 보냈어요</b><span>시연이라 실제로 나가지는 않았어요.</span></p>`;
        else html = (s ? `<p class="changed">보낸 뒤에 주문이 바뀌었어요. 고친 내용으로 다시 보내 주세요.</p>` : "")
          + `<button type="button" class="btn" data-send="${esc(sup)}">메일과 문자 ${s ? "다시 " : ""}보내기</button>`;
      } else {
        const r = lastOrder(sup);
        const same = r && r.sig === sig;
        if (!same) left++;
        html = same
          ? `<p class="done"><b>주문이 접수됐어요</b><span>주문번호 ${esc(r.ref)}, ${L.won(r.total)}${r.adjusted ? ". 도매몰에서 수량을 고쳐 넣었어요." : ""}</span></p>`
          : (r ? `<p class="changed">이미 접수된 주문(${esc(r.ref)})이 있어요. 새로 넣으면 따로 주문돼요.</p>` : "") + `<a class="btn" href="mall/?v=2${window.touring ? "&tour=1" : ""}#${sig}" target="_blank" rel="opener">도매몰에 주문 넣기</a>`;
      }
      if (box.innerHTML !== html) box.innerHTML = html;
    });
    const sum = L.priceSummary(data, act);
    $("send-history").hidden = !batch;
    $("send-lead").textContent = left ? `${act.length}개 품목, 약 ${L.won(sum.mixTotal)}. 공급처마다 주문 방법이 달라요.`
      : calls ? `보낼 주문은 모두 보냈어요. ${calls}에는 전화해 주세요.` : "주문을 모두 마쳤어요.";
  }

  // 메일 → 문자 순서로 보내는 시늉만 합니다. 실제 발송 서비스와 연결하려면 이 함수의 wait 자리를 바꾸면 됩니다.
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  async function sendMailAndSms(sup) {
    const g = groupBySupplier(activeOrders()).find((x) => x.sup === sup);
    if (!g || sending[sup]) return;
    const order = snapshot(sup, g.list, 0);
    sending[sup] = "mail";
    renderActions();
    await wait(900);
    sending[sup] = "sms"; renderActions();
    await wait(900);
    delete sending[sup];
    record(order);
    renderActions();
  }

  // 재고 + 주문이 내일 예상 판매량을 얼마나 덮는지 한 줄 막대로 보여 줍니다.
  function cover(r) {
    const u = esc(r.item.단위);
    const max = Math.max(r.stock + r.qty, r.value) || 1;
    const pct = (v) => (v / max) * 100;
    const short = r.stock < r.value;
    return `<div class="cover" role="img" aria-label="재고 ${r.stock}${u}, 주문 ${r.qty}${u}, ${state.ctx.short} 예상 ${r.expected}${u}${short ? ", 재고만으로는 모자람" : ""}">
      <div class="cover__track">
        <span class="cover__stock ${short ? "is-short" : ""}" style="width:${pct(r.stock)}%"></span><span class="cover__order" style="width:${pct(r.qty)}%"></span>
        <i class="cover__mark" style="left:${pct(r.value)}%"></i>
      </div>
      <div class="cover__legend"><span><i class="k k--stock ${short ? "is-short" : ""}"></i>재고 ${r.stock}</span><span><i class="k k--order"></i>주문 ${r.qty}</span><span><i class="k k--mark"></i>${state.ctx.short} 예상 ${r.expected}</span></div>
    </div>`;
  }

  // 조건 설명 한 줄. 위의 큰 제목(품목 수)은 사장님이 고칠 때마다 바뀌므로 renderSummary에서 씁니다.
  function renderSubline() {
    const { orders, ctx } = state;
    const risk = orders.filter((r) => r.stockoutRisk).length;
    const when = { 맑음: "맑은", 흐림: "흐린", 비: "비 오는", 눈: "눈 오는", 한파: "한파가 오는" }[ctx.weather];
    const ev = ctx.event === "없음" ? "" : `, ${ctx.event}까지 반영했어요`;
    $("subline").innerHTML = (risk
      ? `${when} ${ctx.name} 기준으로 <b>${risk}개는 재고가 모자랄 수 있어요</b>`
      : `${when} ${ctx.name} 기준으로 재고가 모자란 품목은 없어요`) + ev + ".";
  }

  function recalc() {
    if (state && state.edited) toast("조건이 바뀌어 추천을 다시 계산했어요. 고친 수량은 처음 추천값으로 돌아갔어요.");
    const ctx = ctxNow();
    const res = L.run(data, ctx);
    state = { ctx, rows: res.rows, orders: res.orders, include: {}, qty: {} };
    res.orders.forEach((r) => { state.include[r.item.품목ID] = true; state.qty[r.item.품목ID] = r.qty; });
    pickBatch();
    renderSubline();
    renderForecast(res.rows);
    renderOrders();
    renderSummary();
  }

  // 이벤트
  ["weekday", "weather", "event"].forEach((id) => $(id).addEventListener("change", () => { recalc(); emit("condition"); }));
  addEventListener("demo", (e) => { if (e.detail === "fresh") { fresh = true; recalc(); } });
  function onOrderEdit(e) {
    const t = e.target;
    if (t.dataset.inc) {
      state.include[t.dataset.inc] = t.checked;
      t.closest("tr").classList.toggle("is-off", !t.checked);
    }
    if (t.dataset.qty) {
      const id = t.dataset.qty;
      const raw = Number(t.value);
      state.qty[id] = Number.isFinite(raw) ? Math.min(9999, Math.max(0, Math.round(raw))) : 0;
      // 입력이 끝나면(change) 칸의 숫자도 실제로 쓰는 값으로 맞춥니다. 예: -5 → 0, 3.7 → 4, 빈칸 → 0
      if (e.type === "change" && String(state.qty[id]) !== t.value) t.value = state.qty[id];
      const it = state.orders.find((r) => r.item.품목ID === id).item;
      document.querySelector(`[data-warn="${id}"]`).hidden = state.qty[id] % it.주문묶음 === 0;
      t.closest("tr").classList.toggle("is-zero", state.qty[id] === 0);
      const rec = state.orders.find((r) => r.item.품목ID === id).qty;
      const edited = state.qty[id] !== rec;
      t.classList.toggle("is-edited", edited);
      document.querySelector(`[data-rec="${id}"]`).hidden = !edited;
    }
    state.edited = true;
    if (batch) batchLive = true;
    renderSummary();
  }
  // 줄 단추: 이유 펼치기, 묶음 단위로 수량 늘리고 줄이기
  $("order-body").addEventListener("click", (e) => {
    const why = e.target.closest("[data-why]");
    if (why) {
      const open = why.getAttribute("aria-expanded") !== "true";
      why.setAttribute("aria-expanded", String(open));
      $(why.getAttribute("aria-controls")).hidden = !open;
      if (open) emit("why");
      return;
    }
    const b = e.target.closest("[data-step]");
    if (!b) return;
    const n = state.orders.find((r) => r.item.품목ID === b.dataset.id).item.주문묶음;
    const input = document.querySelector(`[data-qty="${b.dataset.id}"]`);
    const now = state.qty[b.dataset.id];
    // 묶음에 맞지 않는 수량이면 먼저 가까운 묶음으로 맞춥니다. 예: 7 → 6 또는 12
    const next = b.dataset.step === "1" ? (Math.floor(now / n) + 1) * n : (Math.ceil(now / n) - 1) * n;
    input.value = Math.min(9999, Math.max(0, next));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    emit("qty");
  });
  $("order-body").addEventListener("change", onOrderEdit);
  $("order-body").addEventListener("input", (e) => { if (e.target.dataset.qty) onOrderEdit(e); });
  // 확인 → 주문 글 창. 창이 열린 동안에는 뒤의 주문을 고칠 수 없어, 확인한 내용과 글이 달라지지 않습니다.
  const dlg = $("send");
  $("confirm").addEventListener("click", () => {
    renderSend();
    dlg.appendChild($("toast")); // 창 위에도 알림이 보이도록 옮깁니다.
    dlg.showModal();
    dlg.scrollTop = 0;
    document.documentElement.classList.add("is-locked");
    emit("confirm");
  });
  $("send-close").addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("close", () => {
    document.body.appendChild($("toast"));
    document.documentElement.classList.remove("is-locked");
  });

  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast.t);
    toast.t = setTimeout(() => el.classList.remove("show"), 2400);
  }

  async function copyText(text, okMsg) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      if (!ok) { toast("복사하지 못했어요. 글을 길게 눌러 직접 복사해 주세요."); return; }
    }
    toast(okMsg);
  }

  $("copy").addEventListener("click", () => {
    const text = groupBySupplier(activeOrders()).map(({ sup, list }) => `[${sup}]\n` + supplierText(sup, list)).join("\n\n");
    copyText(text, "공급처별 주문 내용을 모두 복사했어요.");
  });
  $("send-list").addEventListener("click", (e) => {
    const b = e.target.closest("[data-send]");
    if (b) sendMailAndSms(b.dataset.send);
  });
  // 도매몰 페이지(새 탭)에서 주문을 넣고 돌아오면 결과를 바로 보여 줍니다.
  addEventListener("storage", (e) => { if (e.key === "mall-result") { takeMallResult(); renderActions(); } });
  addEventListener("focus", () => { takeMallResult(); renderActions(); });

  // 주문 내역 창
  const hist = $("history");
  $("history-open").addEventListener("click", () => openHistory());
  $("send-history").addEventListener("click", () => { dlg.close(); openHistory(); });
  function openHistory() {
    takeMallResult();
    syncRest();
    renderHistory();
    hist.showModal();
    hist.scrollTop = 0;
    document.documentElement.classList.add("is-locked");
    emit("history");
  }
  $("history-close").addEventListener("click", () => hist.close());
  hist.addEventListener("click", (e) => { if (e.target === hist) hist.close(); });
  hist.addEventListener("close", () => document.documentElement.classList.remove("is-locked"));
  $("history-clear").addEventListener("click", () => {
    history = []; batch = null; batchLive = false;
    try { localStorage.removeItem("mall-result"); } catch { /* 저장이 막혀 있으면 지울 것도 없습니다. */ }
    syncRest();
    renderHistory();
    $("history-close").focus();
  });

  // 막대에 마우스를 올리거나 키보드로 초점을 옮기면 값을 보여 줍니다.
  const tip = $("tip");
  function showTip(el) {
    tip.innerHTML = el.dataset.tip;
    tip.hidden = false;
    const b = el.getBoundingClientRect(), t = tip.getBoundingClientRect();
    let x = b.left + b.width / 2 - t.width / 2;
    x = Math.max(8, Math.min(x, innerWidth - t.width - 8));
    let y = b.top - t.height - 8;
    if (y < 8) y = b.bottom + 8;
    tip.style.left = x + "px"; tip.style.top = y + "px";
  }
  const hideTip = () => (tip.hidden = true);
  document.addEventListener("mouseover", (e) => { const el = e.target.closest("[data-tip]"); el ? showTip(el) : hideTip(); });
  document.addEventListener("focusin", (e) => { const el = e.target.closest("[data-tip]"); el ? showTip(el) : hideTip(); });
  document.addEventListener("focusout", hideTip);
  addEventListener("scroll", hideTip, { passive: true });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") hideTip(); });

  recalc();
  takeMallResult();
  syncRest();
})();
