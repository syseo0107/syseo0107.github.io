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
  // 공급처 색: 색각 이상 검증을 통과한 범주 색 1~3번을 공급처 순서대로 고정합니다. (순위가 바뀌어도 색은 그대로)
  const SUP_COLOR = Object.fromEntries(SUPS.map((s, i) => [s, ["#4a95ec", "#f47230", "#00b894"][i]]));
  const dot = (sup) => `<i class="sw" style="background:${SUP_COLOR[sup]}"></i>`;

  // 예측할 날: 데이터 마지막 날(12/13) 다음 날부터 7일
  const WD = "일월화수목금토";
  const days = [...Array(7)].map((_, i) => {
    const d = new Date(2026, 11, 14 + i);
    const wd = WD[d.getDay()];
    const md = `${d.getMonth() + 1}/${d.getDate()}`;
    return { value: wd, text: `${md} (${wd})${i === 0 ? " 내일" : ""}`, label: i === 0 ? `내일(${md} ${wd})은` : `${md}(${wd})은` };
  });
  const fill = (sel, opts) => (sel.innerHTML = opts.map((o) => `<option value="${esc(o.value)}">${esc(o.text)}</option>`).join(""));
  fill($("weekday"), days);
  fill($("weather"), Object.keys(L.WEATHER_FX).map((v) => ({ value: v, text: v })));
  fill($("event"), Object.keys(L.EVENT_FX).map((v) => ({ value: v, text: v })));
  $("weather").value = "비";

  let state = null; // { ctx, rows, orders, include:{id:bool}, qty:{id:number} }

  function ctxNow() {
    const d = days[$("weekday").selectedIndex];
    return { weekday: d.value, label: d.label, weather: $("weather").value, event: $("event").value };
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
        <td><div class="bar" tabindex="0" data-tip="${escTip(r.item.품목명)}<br>내일 예상 <b>${r.expected}${esc(r.item.단위)}</b><br>지난 14일 하루 평균 ${r.avg14.toFixed(1)}${esc(r.item.단위)}" aria-label="${esc(r.item.품목명)} 내일 예상 ${r.expected}${esc(r.item.단위)}, 지난 14일 하루 평균 ${r.avg14.toFixed(1)}">
          <span class="bar__track"><span class="bar__fill" style="width:${(r.value / max) * 100}%"></span><i class="bar__avg" style="left:${(r.avg14 / max) * 100}%"></i></span><b>${r.expected}</b><small>${esc(r.item.단위)}</small></div></td>
        <td class="chips">${chips || '<span class="muted">–</span>'}</td>
      </tr>`;
    }).join("");
  }

  function badgeOf(r) {
    if (r.stockoutRisk) return '<span class="badge badge--risk">품절 위험</span>';
    if (r.tight) return '<span class="badge badge--tight">빠듯함</span>';
    if (r.perishable) return '<span class="badge badge--fresh">신선 · 하루치</span>';
    return '<span class="badge">채워 두기</span>';
  }

  function renderOrders() {
    const { orders } = state;
    $("order-body").innerHTML = orders.map((r) => {
      const id = r.item.품목ID;
      const u = esc(r.item.단위);
      const pack = r.item.주문묶음 > 1 ? `${r.item.주문묶음}${u}씩 주문` : `1${u}씩 주문`;
      return `<tr class="${state.include[id] ? "" : "is-off"}" data-row="${id}">
        <td class="c-chk"><label class="hit"><input type="checkbox" data-inc="${id}" ${state.include[id] ? "checked" : ""} aria-label="${esc(r.item.품목명)} 주문에 포함"></label></td>
        <th scope="row" class="c-name">${esc(r.item.품목명)}<span class="pack">${pack}</span>
          <span class="meta">재고 ${r.stock}${u} · 내일 ${r.expected}${u} ${badgeOf(r)}</span></th>
        <td class="num c-stock">${r.stock}${u}</td>
        <td class="num c-exp">${r.expected}${u}</td>
        <td class="num c-qty"><input class="qty" type="number" inputmode="numeric" min="0" max="9999" step="${r.item.주문묶음}" value="${state.qty[id]}" data-qty="${id}" aria-label="${esc(r.item.품목명)} 주문 수량(${u})"> <span class="unit">${u}</span>
          <span class="rec" data-rec="${id}" hidden>추천 ${r.qty}${u}</span>
          <span class="qwarn" data-warn="${id}" hidden>${r.item.주문묶음}${u} 단위로 주문해요</span></td>
        <td class="c-state">${badgeOf(r)}</td>
      </tr>`;
    }).join("");
  }

  function activeOrders() {
    return state.orders
      .filter((r) => state.include[r.item.품목ID] && state.qty[r.item.품목ID] > 0)
      .map((r) => ({ ...r, qty: state.qty[r.item.품목ID] }));
  }

  function renderPriceAndKpis() {
    const act = activeOrders();
    const sum = L.priceSummary(data, act);
    $("price-head").innerHTML = `<tr><th scope="col">품목</th><th scope="col" class="num">수량</th>${SUPS.map((s) => `<th scope="col" class="num">${dot(s)}${esc(s)}</th>`).join("")}<th scope="col" class="num">최저가 합계</th></tr>`;
    $("price-body").innerHTML = act.map((r) => {
      const cells = SUPS.map((s) => {
        const p = r.prices.find((x) => x.공급처 === s);
        const best = p.매입단가 === r.min;
        return `<td class="num ${best ? "is-best" : ""}">${best ? '<span class="best-chip">최저</span>' : ""}${p.매입단가.toLocaleString("ko-KR")}</td>`;
      }).join("");
      return `<tr><th scope="row">${esc(r.item.품목명)}</th><td class="num">${r.qty}${esc(r.item.단위)}</td>${cells}<td class="num strong">${(r.min * r.qty).toLocaleString("ko-KR")}</td></tr>`;
    }).join("") || `<tr><td colspan="${SUPS.length + 3}" class="empty">주문에 넣은 품목이 없어요.</td></tr>`;
    $("price-foot").innerHTML = `
      <tr><th scope="row" colspan="2">한 곳에서 모두 살 때</th>${SUPS.map((s) => `<td class="num ${s === sum.cheapestSingle ? "strong" : ""}">${L.won(sum.single[s])}</td>`).join("")}<td></td></tr>
      <tr class="row-best"><th scope="row" colspan="2">품목마다 최저가로 나눠 살 때</th>${SUPS.map((s) => `<td class="num">${sum.mixBySup[s] ? L.won(sum.mixBySup[s]) : "—"}</td>`).join("")}<td class="num strong">${L.won(sum.mixTotal)}</td></tr>`;
    $("price-note").textContent =
      `매입가는 가상 데이터입니다. C 온라인도매몰은 5만 원 미만 주문 시 배송비 3,000원을 더했습니다${sum.mixShip ? "(나눠 사기에 포함됨)" : ""}. ` +
      `가장 비싼 한 곳(${sum.priciestSingle})에서 모두 사는 것보다 ${L.won(sum.saveVsPriciest)} 아낄 수 있어요. 직접 가야 하는 곳이 늘어나는 수고는 사장님이 판단해 주세요.`;

    const risk = state.rows.filter((r) => r.stockoutRisk).length;
    const kpis = [
      { k: "주문할 품목", v: act.length, u: "개", d: `전체 ${state.rows.length}개 중` },
      { k: "예상 주문 금액", v: Math.round(sum.mixTotal).toLocaleString("ko-KR"), u: "원", d: "최저가로 나눠 살 때" },
      { k: "아끼는 금액", v: Math.round(sum.saveVsPriciest).toLocaleString("ko-KR"), u: "원", d: "가장 비싼 한 곳 대비" },
      { k: "품절 위험", v: risk, u: "개", d: "재고 < 내일 예상", risk: risk > 0 },
    ];
    $("kpis").innerHTML = kpis.map((x) => `<li class="kpi ${x.risk ? "kpi--risk" : ""}"><span class="kpi__k">${x.k}</span><span class="kpi__v">${x.v}<small>${x.u}</small></span><span class="kpi__d">${x.d}</span></li>`).join("");
    $("order-sum").innerHTML = act.length
      ? `<b>${act.length}개 품목</b> · 최저가로 나눠 사면 약 <b>${L.won(sum.mixTotal)}</b>`
      : "주문에 넣은 품목이 없어요";
    renderSend(act, sum);
    renderPriceViz(act, sum);
  }

  // 구매 방법별 총액(가로 막대) + 나눠 살 때 공급처별 금액(나눔 막대)
  function renderPriceViz(act, sum) {
    if (!act.length) {
      $("buy-title").textContent = "주문에 넣은 품목이 없어요";
      $("buy-bars").innerHTML = $("split-bar").innerHTML = $("split-legend").innerHTML = "";
      return;
    }
    // 총액은 4% 안쪽으로 비슷해서 0부터 그리면 차이가 안 보입니다.
    // 그래서 "나눠 살 때보다 더 드는 돈"을 0부터 그립니다.
    const opts = SUPS.map((s) => ({ label: `${s}에서 모두`, v: sum.single[s], sup: s, extra: sum.single[s] - sum.mixTotal }));
    const maxExtra = Math.max(...opts.map((o) => o.extra), 1);
    const saveVsCheapest = sum.single[sum.cheapestSingle] - sum.mixTotal;
    $("buy-title").innerHTML = saveVsCheapest > 0
      ? `나눠 사면 한 곳 중 가장 싼 ${esc(sum.cheapestSingle)}보다 <em>${L.won(saveVsCheapest)}</em> 덜 들어요`
      : `${esc(sum.cheapestSingle)} 한 곳에서 모두 사는 것이 가장 싸요`;
    $("buy-bars").innerHTML = `<div class="hbar hbar--base"><span class="hbar__k">기준: 품목마다 최저가로 나눠 살 때</span><span class="hbar__track"></span><span class="hbar__v">${L.won(sum.mixTotal)}</span></div>` +
      opts.map((o) => {
        const ship = o.sup === "C 온라인도매몰" && sum.single[o.sup] - act.reduce((a, r) => a + r.prices.find((p) => p.공급처 === o.sup).매입단가 * r.qty, 0) > 0 ? " · 배송비 포함" : "";
        return `<div class="hbar" tabindex="0"
          data-tip="${escTip(o.label)} 살 때${ship}<br>총 <b>${L.won(o.v)}</b><br>나눠 살 때보다 ${L.won(o.extra)} 더"
          aria-label="${esc(o.label)} 살 때 총 ${L.won(o.v)}, 나눠 살 때보다 ${L.won(o.extra)} 더 듦">
        <span class="hbar__k">${dot(o.sup)}${esc(o.label)}</span>
        <span class="hbar__track"><span class="hbar__fill" style="width:${Math.max(0, o.extra / maxExtra) * 100}%"></span></span>
        <span class="hbar__v">+${L.won(o.extra)}<small>총 ${Math.round(o.v / 1000).toLocaleString("ko-KR")}천 원</small></span>
      </div>`;
      }).join("") + `<p class="viz__note">막대 = 나눠 살 때보다 더 드는 돈. 오른쪽 작은 숫자는 그곳에서 모두 살 때 총액이에요.</p>`;

    const parts = SUPS.map((s) => ({ s, v: sum.mixBySup[s] + (s === "C 온라인도매몰" ? sum.mixShip : 0) })).filter((p) => p.v > 0);
    const total = parts.reduce((a, p) => a + p.v, 0);
    $("split-bar").innerHTML = parts.map((p) => {
      const share = Math.round((p.v / total) * 100);
      const n = act.filter((r) => r.best === p.s).length;
      return `<span class="seg__part" tabindex="0" style="flex:${p.v};background:${SUP_COLOR[p.s]}"
          data-tip="${escTip(p.s)}<br><b>${L.won(p.v)}</b> · ${share}%<br>${n}개 품목" aria-label="${esc(p.s)} ${L.won(p.v)}, ${share}%, ${n}개 품목">
        <b>${share >= 12 ? share + "%" : ""}</b></span>`;
    }).join("");
    $("split-legend").innerHTML = parts.map((p) => {
      const n = act.filter((r) => r.best === p.s).length;
      return `<li>${dot(p.s)}<span>${esc(p.s)}</span> <b>${L.won(p.v)}</b> <small>${n}개 품목</small></li>`;
    }).join("");
  }

  // 공급처마다 주문 방법이 달라서(문자 / 직접 구매 / 앱 주문) 방법에 맞는 글을 따로 만듭니다.
  function supplierText(sup, list, sum) {
    const info = SUP_INFO[sup] || {};
    const lines = list.map((r) => {
      const box = r.item.주문묶음 > 1 && r.qty % r.item.주문묶음 === 0 ? ` (${r.qty / r.item.주문묶음}박스)` : "";
      return `- ${r.item.품목명} ${r.qty}${r.item.단위}${box}`;
    });
    const method = info["주문 방법"] || "";
    if (method.includes("문자")) return [`안녕하세요. 내일 받을 물건 주문드립니다.`, ...lines, `확인 부탁드립니다.`].join("\n");
    if (method.includes("현장")) return [`[${sup} 장보기 목록]`, ...lines].join("\n");
    const ship = sup === "C 온라인도매몰" && sum.mixShip ? `\n(5만 원 미만이라 배송비 3,000원이 붙어요)` : "";
    return [`[${sup} 주문 목록]`, ...lines].join("\n") + ship;
  }

  function groupBySupplier(act) {
    const by = {};
    act.forEach((r) => (by[r.best] ||= []).push(r));
    return SUPS.filter((s) => by[s]).map((s) => ({ sup: s, list: by[s] }));
  }

  function renderSend(act, sum) {
    const on = $("confirm").checked && act.length > 0;
    $("send").hidden = !on;
    $("confirm").disabled = act.length === 0;
    if (act.length === 0) {
      $("confirm").checked = false;
      $("confirm-hint").textContent = "주문에 넣은 품목이 없어요. 품목을 체크하거나 수량을 넣어 주세요.";
    } else if (!$("confirm").checked && !/다시 확인/.test($("confirm-hint").textContent)) {
      $("confirm-hint").textContent = "수량을 확인하고 체크하면 공급처별 주문 문자가 아래에 정리돼요.";
    }
    $("confirm-hint").hidden = $("confirm").checked;
    if (!on) return;
    $("send-list").innerHTML = groupBySupplier(act).map(({ sup, list }, i) => {
      const info = SUP_INFO[sup] || {};
      const method = info["주문 방법"] || "";
      const label = method.includes("문자") ? "문자 복사" : method.includes("현장") ? "장보기 목록 복사" : "주문 목록 복사";
      const sub = list.reduce((a, r) => a + r.min * r.qty, 0) + (sup === "C 온라인도매몰" ? sum.mixShip : 0);
      return `<article class="sup">
        <header class="sup__head"><h4>${dot(sup)}${esc(sup)}</h4><span>${esc(method)} · ${esc(info["받는 방법"] || "")}</span></header>
        <pre class="sup__msg" id="msg-${i}">${esc(supplierText(sup, list, sum))}</pre>
        <footer class="sup__foot"><span>${list.length}개 품목 · 약 ${L.won(sub)}</span>
          <button type="button" class="btn btn--sm" data-copy-msg="msg-${i}" aria-label="${esc(sup)} ${label}">${label}</button></footer>
      </article>`;
    }).join("");
  }

  // 재고 + 주문이 내일 예상 판매량을 얼마나 덮는지 한 줄 막대로 보여 줍니다.
  function cover(r) {
    const u = esc(r.item.단위);
    const max = Math.max(r.stock + r.qty, r.value) || 1;
    const pct = (v) => (v / max) * 100;
    const short = r.stock < r.value;
    return `<div class="cover" role="img" aria-label="재고 ${r.stock}${u}, 주문 ${r.qty}${u}, 내일 예상 ${r.expected}${u}${short ? ", 재고만으로는 모자람" : ""}">
      <div class="cover__track">
        <span class="cover__stock ${short ? "is-short" : ""}" style="width:${pct(r.stock)}%"></span><span class="cover__order" style="width:${pct(r.qty)}%"></span>
        <i class="cover__mark" style="left:${pct(r.value)}%"></i>
      </div>
      <div class="cover__legend"><span><i class="k k--stock ${short ? "is-short" : ""}"></i>재고 ${r.stock}</span><span><i class="k k--order"></i>주문 ${r.qty}</span><span><i class="k k--mark"></i>내일 예상 ${r.expected}</span></div>
    </div>`;
  }

  const WHY_FIRST = 6;
  let whyAll = false;
  function renderWhy() {
    // 품절 위험 → 신선품 → 나머지 순서로 보여 줍니다.
    const rank = (r) => (r.stockoutRisk ? 0 : r.perishable ? 1 : 2);
    const list = state.orders.slice().sort((a, b) => rank(a) - rank(b));
    const shown = whyAll ? list : list.slice(0, WHY_FIRST);
    $("why").innerHTML = shown.map((r) => {
      const lines = L.explain(r, state.ctx);
      const tag = r.stockoutRisk ? '<span class="badge badge--risk">품절 위험</span> ' : "";
      return `<li class="why__item"><h3><span class="why__name">${tag}${esc(r.item.품목명)}</span> <span>${r.qty}${esc(r.item.단위)} 추천</span></h3>${cover(r)}<p>${lines.map((l) => `<span>${esc(l)}</span>`).join("")}</p></li>`;
    }).join("");
    const btn = $("why-more");
    const rest = list.length - WHY_FIRST;
    btn.hidden = rest <= 0;
    btn.textContent = whyAll ? "접기" : `나머지 ${rest}개 품목 이유 더 보기`;
    btn.setAttribute("aria-expanded", String(whyAll));
  }
  $("why-more").addEventListener("click", () => { whyAll = !whyAll; renderWhy(); });

  function recalc() {
    if (state && state.edited) toast("조건이 바뀌어 추천을 다시 계산했어요. 고친 수량은 처음 추천값으로 돌아갔어요.");
    const ctx = ctxNow();
    const res = L.run(data, ctx);
    state = { ctx, rows: res.rows, orders: res.orders, include: {}, qty: {} };
    res.orders.forEach((r) => { state.include[r.item.품목ID] = true; state.qty[r.item.품목ID] = r.qty; });
    $("confirm").checked = false;
    // 한 줄 요약은 "추천"이므로 사장님이 고치기 전 추천값 기준으로 둡니다. 고친 결과는 아래 합계에 보입니다.
    $("headline").textContent = L.headline(ctx, res.orders, L.priceSummary(data, res.orders));
    renderForecast(res.rows);
    renderOrders();
    renderPriceAndKpis();
    renderWhy();
  }

  // 이벤트
  ["weekday", "weather", "event"].forEach((id) => $(id).addEventListener("change", recalc));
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
    // 확인 뒤에 주문을 고치면 확인을 다시 받습니다. (확인한 내용과 보낼 내용이 달라지지 않게)
    if ($("confirm").checked) {
      $("confirm").checked = false;
      $("confirm-hint").textContent = "주문이 바뀌었어요. 다시 확인하고 체크해 주세요.";
    }
    renderPriceAndKpis();
  }
  $("order-body").addEventListener("change", onOrderEdit);
  $("order-body").addEventListener("input", (e) => { if (e.target.dataset.qty) onOrderEdit(e); });
  $("confirm").addEventListener("change", () => {
    if ($("confirm").checked) $("confirm-hint").textContent = "";
    renderPriceAndKpis();
    if ($("confirm").checked) $("send").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" });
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
    const act = activeOrders();
    const sum = L.priceSummary(data, act);
    const text = groupBySupplier(act).map(({ sup, list }) => `[${sup}]\n` + supplierText(sup, list, sum)).join("\n\n");
    copyText(text, "공급처별 주문 내용을 모두 복사했어요.");
  });
  $("send-list").addEventListener("click", (e) => {
    const b = e.target.closest("[data-copy-msg]");
    if (!b) return;
    copyText($(b.dataset.copyMsg).textContent, `${b.getAttribute("aria-label")}했어요. 붙여 넣어 보내세요.`);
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
})();
