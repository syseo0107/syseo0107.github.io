{
/**
 * 따라 하기: 누를 곳에 테두리를 치고 바로 옆에 말풍선 하나를 띄운다. 실제로 누르면 바뀐 결과를 가리킨다.
 * 다른 곳을 눌러도 막지 않는다. 화면을 다시 그리는 페이지에서도 쓰도록 대상은 매번 새로 찾는다.
 */

const CSS = `
.g-ring{position:absolute;z-index:20;pointer-events:none;border:3px solid var(--guide,#14734a);border-radius:8px}
.g-ring.g-do{animation:g-ring 1.4s ease-out infinite}
@keyframes g-ring{0%{box-shadow:0 0 0 2px var(--guide,#14734a)}100%{box-shadow:0 0 0 14px transparent}}
@media(prefers-reduced-motion:reduce){.g-ring.g-do{animation:none}}
.g-tip{position:absolute;z-index:21;width:min(340px,calc(100vw - 32px));padding:16px 18px;border-radius:8px;background:#1c2b33;box-shadow:0 0 0 1px rgb(255 255 255/.45);color:#fff;font-size:16px;line-height:1.5;word-break:keep-all}
.g-tip::before{content:"";position:absolute;left:var(--x);top:-7px;width:14px;height:14px;margin-left:-7px;background:#1c2b33;transform:rotate(45deg)}
.g-tip.g-up::before{top:auto;bottom:-7px}
.g-tip p{margin:0}.g-num{font-size:14px;color:#c9d1d5}.g-say{font-size:19px;font-weight:700}
.g-tip div:last-child{display:flex;gap:8px;margin-top:12px}
.g-tip button{min-height:44px;padding:0 18px;border:0;border-radius:6px;background:#fff;color:#1c2b33;font:inherit;font-weight:600;cursor:pointer}
.g-tip button.g-x{margin-left:auto;padding:0 4px;background:none;color:#fff;font-weight:400;font-size:15px;text-decoration:underline;text-underline-offset:4px}
.g-tip button:focus-visible{outline:3px solid #fff;outline-offset:2px}
/* 페이지가 움직임을 줄이려고 건 transition이 있으면 옮긴 자리를 바로 잴 수 없다 */
.g-ring,.g-tip{transition:none!important}
.g-ring[hidden],.g-tip[hidden],.g-tip [hidden]{display:none}`;

function guide(steps        , { go, reset, auto, top: head = () => 0, bottom = () => 0 }         ) {
  const make = (tag        , name        , text = "") => {
    const e = document.createElement(tag);
    e.className = name;
    e.textContent = text;
    return e;
  };
  const style = make("style", "", CSS), ring = make("div", "g-ring"), tip = make("div", "g-tip");
  const words = make("div", ""), num = make("p", "g-num"), say = make("p", "g-say"), why = make("p", "");
  const acts = make("div", ""), next = make("button", "", "다음"), stop = make("button", "g-x", "그만 보기");
  tip.setAttribute("role", "region");
  tip.setAttribute("aria-label", "따라 하기");
  words.setAttribute("aria-live", "polite");
  words.append(num, say, why);
  acts.append(next, stop);
  tip.append(words, acts);
  ring.hidden = tip.hidden = true;
  document.body.append(style, ring, tip);

  let n = -1, after = false, timer = 0;
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const target = () => (n < 0 ? null : (after ? steps[n] .see () : steps[n] .at()) ?? null);

  function close() {
    n = -1;
    ring.hidden = tip.hidden = true;
  }
  function place() {
    if (n < 0) return;
    const r = target()?.getBoundingClientRect();
    if (!r || !r.width) return close();
    const w = tip.offsetWidth, wide = document.documentElement.clientWidth;
    const x = Math.max(16, Math.min(r.left, wide - w - 16));
    const up = after && !!steps[n] .up && r.top + scrollY > tip.offsetHeight + 24;
    const from = Math.max(2, r.left - 5), to = Math.min(wide - 2, r.right + 5); // 화면 밖으로 넘치지 않게
    ring.style.cssText = `left:${from + scrollX}px;top:${r.top + scrollY - 5}px;width:${to - from}px;height:${r.height + 10}px`;
    tip.classList.toggle("g-up", up);
    tip.style.left = `${x + scrollX}px`;
    tip.style.top = `${scrollY + (up ? r.top - tip.offsetHeight - 18 : r.bottom + 18)}px`;
    tip.style.setProperty("--x", `${Math.max(20, Math.min(r.left - x + Math.min(r.width / 2, 60), w - 20))}px`);
  }
  /** 누를 곳과 말풍선이 함께 보이게 옮긴다. 이미 보이면 움직이지 않는다. */
  function look() {
    const a = ring.getBoundingClientRect(), b = tip.getBoundingClientRect(), view = innerHeight - bottom();
    const top = Math.min(a.top, b.top), end = Math.max(a.bottom, b.bottom);
    if (top >= head() + 8 && end <= view - 8) return;
    // 한 화면에 다 안 들어오면 말풍선 쪽을 먼저 보인다
    const by = end - top > view - head() - 16 ? b.bottom - view + 8 : (top + end - view - head()) / 2;
    scrollBy({ top: by, behavior: calm() ? "auto" : "smooth" });
  }
  function paint(quiet         ) {
    const s = steps[n] , last = n === steps.length - 1;
    ring.hidden = tip.hidden = false;
    ring.classList.toggle("g-do", !after);
    num.textContent = `${n + 1} / ${steps.length}`;
    say.textContent = (after ? s.got : s.say) ?? "";
    why.textContent = (after ? s.gotWhy : s.why) ?? "";
    next.hidden = !after;
    next.textContent = last ? "처음부터 다시" : "다음";
    stop.textContent = last && after ? "닫기" : "그만 보기";
    place();
    if (quiet || n < 0) return;
    look();
    const t = target();
    const f = after ? next : t?.matches("button,a[href],[tabindex]") ? t : t?.querySelector("input,button");
    (f                                  )?.focus({ preventScroll: true });
  }
  const later = (quiet = false) => {
    clearTimeout(timer);
    timer = window.setTimeout(() => n >= 0 && paint(quiet), 60);
  };
  function start(quiet = false) {
    reset();
    n = 0;
    after = false;
    later(quiet);
  }
  function onClick(event       ) {
    const e = event.target           ;
    if (n < 0 || tip.contains(e) || go.contains(e)) return;
    // 라벨을 누르면 안쪽 입력 칸의 클릭이 이어서 온다. 그때 한 번만 센다
    if (e.closest("label")?.querySelector("input") && !e.matches("input")) return;
    if (!after && hit?.contains(e)) {
      if (steps[n] .see) after = true;
      else n++;
      later();
    } else window.setTimeout(place, 60);
  }
  // 누르는 순간 화면이 다시 그려질 수 있어, 누른 곳이 맞는지는 그 전에 본다
  let hit                 = null;
  const before = () => { hit = target(); };
  const onStart = () => start();
  const onNext = () => {
    if (n === steps.length - 1) return start();
    n++;
    after = false;
    later();
  };
  const onStop = () => {
    close();
    go.focus({ preventScroll: true });
  };
  const onKey = (event               ) => {
    // 열린 창이 있으면 Esc는 그 창을 닫는 데 쓴다
    if (event.key === "Escape" && n >= 0 && !event.isComposing && !document.querySelector("dialog[open]")) onStop();
  };
  document.addEventListener("click", before, true);
  document.addEventListener("click", onClick);
  document.addEventListener("keydown", onKey);
  go.addEventListener("click", onStart);
  next.addEventListener("click", onNext);
  stop.addEventListener("click", onStop);
  addEventListener("scroll", place, { passive: true, capture: true });
  addEventListener("resize", place);
  const watch = new ResizeObserver(place);
  watch.observe(document.body);
  if (auto) start(true);

  return () => {
    clearTimeout(timer);
    document.removeEventListener("click", before, true);
    document.removeEventListener("click", onClick);
    document.removeEventListener("keydown", onKey);
    go.removeEventListener("click", onStart);
    removeEventListener("scroll", place, true);
    removeEventListener("resize", place);
    watch.disconnect();
    style.remove();
    ring.remove();
    tip.remove();
  };
}
window.guide = guide;
}
