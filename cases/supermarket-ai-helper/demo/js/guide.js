/* 발주 도우미의 따라 하기 단계 */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const q = (s) => document.querySelector(s);
  const CONFIRM = 3; // "확인하고 주문하기" 단계의 순서
  const inSend = (s) => () => ($("send").open ? q(s) : null);
  const click = (el) => (el.matches("button, a") ? el : el.querySelector("button:not(:disabled), a.btn"))?.click();

  const steps = [
    { title: "날씨를 바꿔 보세요", text: "날씨에 따라 팔리는 양이 달라서 추천도 바뀌어요.", until: "condition",
      target: () => $("weather"),
      act: (el) => { el.value = el.value === "맑음" ? "비" : "맑음"; el.dispatchEvent(new Event("change", { bubbles: true })); } },
    { title: "이유를 눌러 보세요", text: "추천이 새로 계산됐어요. 왜 이만큼 주문하는지 품목마다 볼 수 있어요.", until: "why",
      target: () => q(".why-btn"), act: click },
    { title: "+를 눌러 수량을 늘려 보세요", text: "추천은 참고예요. 묶음 단위로 늘고, 주문 금액도 바로 바뀌어요.", until: "qty",
      target: () => q('[data-step="1"]'), act: click },
    { title: "확인하고 주문하기를 누르세요", text: "고친 수량대로 공급처별 주문이 만들어져요.", until: "confirm",
      target: () => $("confirm"), act: click },
    { title: "메일과 문자를 보내 보세요", text: "지역도매상은 메일과 문자로 주문해요. 시연이라 실제로 나가지는 않아요.", until: "sent",
      target: inSend("[data-ch=mail] .btn"), fallback: () => ($("send").open ? CONFIRM + 2 : CONFIRM), act: click },
    { title: "도매몰에 주문을 넣어 보세요", text: "식자재마트는 보이는 번호로 전화하면 돼요. 도매몰은 새 탭에서 주문하고 돌아오면 이어서 안내해요.", until: "ordered",
      target: inSend("[data-ch=api] .btn"), fallback: () => ($("send").open ? CONFIRM + 3 : CONFIRM), act: click },
    { title: "주문 내역을 확인해 보세요", text: "언제, 어디에, 무엇을 주문했는지 남아 있어요.", until: "history",
      target: () => ($("send").open && !$("send-history").hidden ? $("send-history") : $("send").open ? $("send-close") : $("history-open")), act: click },
    { last: true, title: "끝났어요", text: "이제 조건과 수량을 바꿔 가며 자유롭게 써 보세요.",
      act: () => { window.Tour.stop(); }, again: () => begin() },
  ];

  const seen = () => { try { return localStorage.getItem("tour-seen") === "1"; } catch { return false; } };
  const markSeen = () => { try { localStorage.setItem("tour-seen", "1"); } catch { /* 저장이 막히면 다음에도 안내합니다. */ } $("welcome").hidden = true; };

  function begin() {
    window.Tour.stop();
    document.querySelectorAll("dialog[open]").forEach((d) => d.close());
    markSeen();
    window.touring = true;
    window.Tour.emit("fresh"); // 지난 시연의 주문과 섞이지 않게 새 발주로 시작합니다.
    window.Tour.start(steps, () => { window.touring = false; });
  }

  $("welcome").hidden = seen();
  $("welcome-go").addEventListener("click", begin);
  $("welcome-no").addEventListener("click", markSeen);
  $("guide-open").addEventListener("click", begin);
  if (new URLSearchParams(location.search).get("tour") === "1") begin();
})();
