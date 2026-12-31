/*
 * 따라 하기 안내: 눌러야 할 곳을 밝게 비추고, 사용자가 실제로 누르면 다음 단계로 넘어갑니다.
 * 화면(app.js, mall.js)은 무슨 일이 일어났는지 "demo" 이벤트로만 알려 줍니다.
 */
(function () {
  "use strict";
  let steps = [], at = -1, frame = 0, box, ring, bubble, onStop = null, pending = 0;

  function build() {
    box = document.createElement("div");
    box.className = "tour";
    box.innerHTML = `<div class="tour__ring" aria-hidden="true"></div>
      <div class="tour__bubble" role="group" aria-label="따라 하기 안내">
        <div aria-live="polite"><p class="tour__n"></p><p class="tour__t"></p><p class="tour__d"></p></div>
        <div class="tour__btns"><button type="button" class="tour__quit"></button><button type="button" class="tour__do"></button></div>
      </div>`;
    ring = box.querySelector(".tour__ring");
    bubble = box.querySelector(".tour__bubble");
    box.querySelector(".tour__quit").addEventListener("click", stop);
    box.querySelector(".tour__do").addEventListener("click", () => {
      const s = steps[at], el = s.target && s.target();
      if (s.act) s.act(el);
    });
    // 안내 단추를 눌러도 뒤의 창이 닫히지 않게 합니다.
    box.addEventListener("click", (e) => e.stopPropagation());
  }

  const visible = (el) => el && el.isConnected && el.getClientRects().length > 0;

  function show(i) {
    at = i;
    const s = steps[at];
    if (!s) return stop();
    const el = s.target && s.target();
    if (s.target && !visible(el)) {
      const back = s.fallback ? s.fallback() : at + 1; // 할 일이 이미 끝난 단계는 건너뜁니다.
      return show(back);
    }
    // 열린 창이 있으면 그 안에 넣어야 창 위에 보이고 누를 수 있습니다.
    const host = document.querySelector("dialog[open]") || document.body;
    if (box.parentNode !== host) host.appendChild(box);
    box.querySelector(".tour__n").textContent = s.last ? "" : `${s.no || at + 1} / ${s.of || steps.filter((x) => !x.last).length}`;
    box.querySelector(".tour__t").textContent = s.title;
    box.querySelector(".tour__d").textContent = s.text;
    box.querySelector(".tour__quit").textContent = s.last ? "처음부터 다시" : "그만하기";
    box.querySelector(".tour__quit").onclick = s.last ? () => s.again() : null;
    box.querySelector(".tour__do").textContent = s.last ? "마치기" : "대신 눌러 주기";
    box.classList.toggle("is-last", !!s.last);
    if (el) {
      el.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      const f = el.matches("button, a, select") ? el : el.querySelector("button, a, select");
      if (f) f.focus({ preventScroll: true });
    }
  }

  // 스크롤이나 화면 변화가 있어도 비추는 곳이 따라가도록 매 프레임 위치를 맞춥니다.
  function follow() {
    frame = requestAnimationFrame(follow);
    const s = steps[at];
    if (!s || pending) return;
    const el = s.target && s.target();
    const vw = document.documentElement.clientWidth, vh = innerHeight;
    if (!s.target) {
      ring.style.display = "none";
      bubble.style.left = Math.max(12, (vw - bubble.offsetWidth) / 2) + "px";
      // 열린 창을 가리지 않게 아래나 위의 빈 곳에 둡니다.
      const d = document.querySelector("dialog[open]"), h = bubble.offsetHeight;
      const top = d && d.getBoundingClientRect().bottom + h + 24 > vh && d.getBoundingClientRect().top > h + 24;
      bubble.style.top = (top ? 12 : vh - h - 24) + "px";
      return;
    }
    const host = document.querySelector("dialog[open]") || document.body;
    if (!visible(el) || box.parentNode !== host) return show(at); // 창을 닫았거나 대상이 바뀐 경우
    const r = el.getBoundingClientRect(), p = 6;
    ring.style.display = "";
    ring.style.transform = `translate(${r.left - p}px, ${r.top - p}px)`;
    ring.style.width = r.width + p * 2 + "px";
    ring.style.height = r.height + p * 2 + "px";
    const h = bubble.offsetHeight, w = bubble.offsetWidth, gap = 14;
    const below = r.bottom + gap + h < vh - 8;
    const top = below ? r.bottom + gap : r.top - gap - h;
    bubble.style.top = Math.max(8, Math.min(top, vh - h - 8)) + "px";
    bubble.style.left = Math.max(12, Math.min(r.left + r.width / 2 - w / 2, vw - w - 12)) + "px";
  }

  function start(list, stopped) {
    stop();
    if (!box) build();
    steps = list; onStop = stopped || null;
    show(0);
    if (at >= 0) follow();
  }
  function stop() {
    if (at < 0) return;
    at = -1; pending = 0;
    cancelAnimationFrame(frame);
    box.remove();
    const f = onStop; onStop = null;
    if (f) f();
  }

  addEventListener("demo", (e) => {
    if (at < 0 || !steps[at] || steps[at].until !== e.detail) return;
    // 창이 열리고 화면이 다시 그려진 다음에 다음 단계를 비춥니다.
    const next = at + 1;
    pending = setTimeout(() => { pending = 0; if (at >= 0) show(next); }, 60);
  });

  window.Tour = { start, stop, emit: (name) => dispatchEvent(new CustomEvent("demo", { detail: name })) };
})();
