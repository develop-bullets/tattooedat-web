// 03 타투이스트 페이지 (예시)
// - 연결 버튼(DM · 카카오톡 · 인스타그램 · 작품)은 실제 계정으로 가지 않고 안내만 띄웁니다.
// - 장르 칩으로 작품 자리를 걸러 봅니다.
// - 탭은 지금 보고 있는 곳을 표시합니다.
(function () {
  "use strict";

  var MSG = "예시 페이지라 실제로 연결되지 않습니다.";

  // 안내 토스트
  var toast = document.querySelector("[data-ex-toast]");
  var timer = null;
  var showToast = function () {
    if (!toast) return;
    toast.hidden = true;
    toast.textContent = "";
    clearTimeout(timer);
    // 같은 문구라도 화면 읽기 프로그램이 다시 읽도록 잠깐 비웠다가 채웁니다.
    window.requestAnimationFrame(function () {
      toast.hidden = false;
      toast.textContent = MSG;
      timer = setTimeout(function () { toast.hidden = true; toast.textContent = ""; }, 2600);
    });
  };
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-ex-demo]")) { e.preventDefault(); showToast(); }
  });

  // 장르 칩 · 작품 더 보기
  // 전체 보기는 처음에 모바일·태블릿 6장, 데스크톱 12장만 보이고(CSS), "작품 더 보기"로 나머지를 펼칩니다.
  // 장르를 고르면 그 장르 작품이 모두 보이므로 더 보기 버튼은 감춥니다.
  var works = document.querySelector("[data-ex-works]");
  if (works) {
    var grid = works.querySelector(".ex-grid");
    var chips = works.querySelectorAll("[data-ex-filter]");
    var items = works.querySelectorAll(".ex-grid__item");
    var more = works.querySelector("[data-ex-more]");
    var syncMore = function () {
      if (!more) return;
      more.hidden = grid.classList.contains("is-expanded") || grid.getAttribute("data-filter") !== "all";
    };
    if (more) {
      more.addEventListener("click", function () {
        grid.classList.add("is-expanded");
        more.setAttribute("aria-expanded", "true");
        syncMore();
      });
    }
    Array.prototype.forEach.call(chips, function (chip) {
      chip.addEventListener("click", function () {
        var f = chip.getAttribute("data-ex-filter");
        Array.prototype.forEach.call(chips, function (c) {
          var on = c === chip;
          c.classList.toggle("is-selected", on);
          c.setAttribute("aria-pressed", on ? "true" : "false");
        });
        grid.setAttribute("data-filter", f);
        Array.prototype.forEach.call(items, function (it) {
          it.hidden = f !== "all" && it.getAttribute("data-genre") !== f;
        });
        syncMore();
      });
    });
  }

  // 탭: 지금 보는 곳 표시
  var tabs = document.querySelectorAll("[data-ex-tab]");
  if (tabs.length && "IntersectionObserver" in window) {
    var setActive = function (id) {
      Array.prototype.forEach.call(tabs, function (t) {
        var on = t.getAttribute("href") === "#" + id;
        t.classList.toggle("is-active", on);
        if (on) t.setAttribute("aria-current", "true"); else t.removeAttribute("aria-current");
      });
    };
    var sections = [];
    Array.prototype.forEach.call(tabs, function (t) {
      var sec = document.getElementById(t.getAttribute("href").slice(1));
      if (sec) sections.push(sec);
      t.addEventListener("click", function () { setActive(t.getAttribute("href").slice(1)); });
    });
    var io = new IntersectionObserver(function () {
      var line = window.innerHeight * 0.35;
      var current = sections[0];
      sections.forEach(function (s) { if (s.getBoundingClientRect().top <= line) current = s; });
      if (current) setActive(current.id);
    }, { rootMargin: "0px 0px -50% 0px", threshold: [0, 0.25, 0.5, 1] });
    sections.forEach(function (s) { io.observe(s); });
  }
})();
