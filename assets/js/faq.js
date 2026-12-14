// 자주 묻는 질문 동작
// - 1024 미만(모바일·태블릿 배치): 아코디언. 비용 질문이 먼저, 처음에는 그것만 펼침. 탭은 숨기고 타투이스트 질문을 보여 줍니다.
// - 1024 이상(데스크톱): 모든 답을 펼치고 접기를 막습니다. 질문 순서는 타투샵부터.
// 탭 전환 자체는 site.js가 맡습니다. 여기서는 모바일로 돌아올 때 타투이스트 탭을 다시 고르기만 합니다.
(function () {
  "use strict";

  var list = document.querySelector("[data-faq-list]");
  if (!list) return;

  var mq = window.matchMedia("(min-width: 1024px)");
  var items = Array.prototype.slice.call(list.querySelectorAll("details.qa"));
  var shop = list.querySelector(".qa--shop");
  var cost = list.querySelector(".qa--cost");
  var artistsTab = document.getElementById("faq-tab-artists");
  var desktop = null;
  var saved = null; // 모바일에서 펼쳐 둔 상태

  var apply = function () {
    var d = mq.matches;
    if (d === desktop) return;
    desktop = d;

    if (d) {
      // 문서 순서: 타투샵 → 비용 → …
      if (shop && cost && shop.nextElementSibling !== cost) list.insertBefore(cost, shop.nextElementSibling);
      saved = items.map(function (el) { return el.open; });
      items.forEach(function (el) {
        el.open = true;
        var s = el.querySelector("summary");
        if (s) { s.setAttribute("tabindex", "-1"); s.setAttribute("aria-disabled", "true"); }
      });
    } else {
      // 문서 순서: 비용 → 타투샵 → …
      if (shop && cost && list.firstElementChild !== cost) list.insertBefore(cost, list.firstElementChild);
      items.forEach(function (el, i) {
        if (saved) el.open = saved[i];
        var s = el.querySelector("summary");
        if (s) { s.removeAttribute("tabindex"); s.removeAttribute("aria-disabled"); }
      });
      // 모바일에는 탭이 없으므로 타투이스트 질문이 보이게 합니다.
      if (artistsTab && artistsTab.getAttribute("aria-selected") !== "true") artistsTab.click();
    }
  };

  // 데스크톱에서는 접기·펼치기를 막습니다 (클릭, Enter, Space 모두 click으로 들어옵니다).
  list.addEventListener("click", function (e) {
    if (!desktop) return;
    if (e.target.closest("summary")) e.preventDefault();
  });

  apply();
  if (mq.addEventListener) mq.addEventListener("change", apply);
  else if (mq.addListener) mq.addListener(apply);
})();
