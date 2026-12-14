// 타투드앳 공통 스크립트: 모바일 메뉴, 자주 묻는 질문 탭.
(function () {
  "use strict";

  // 모바일 메뉴 (화면 가득 시트)
  // 열면 시트 안에서만 포커스가 돌고, 뒤 화면은 스크롤되지 않습니다.
  // 닫기 버튼 · 검은 막 · Esc 로 닫히고 포커스는 메뉴 버튼으로 돌아갑니다. 링크를 누르면 닫힙니다.
  var toggle = document.querySelector("[data-menu-toggle]");
  var menu = document.querySelector("[data-menu]");
  var sheet = menu && menu.querySelector("[data-menu-sheet]");
  if (toggle && menu && sheet) {
    var root = document.documentElement;
    var focusableSel = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    var isOpen = function () { return !menu.hidden; };
    var focusables = function () {
      return Array.prototype.filter.call(sheet.querySelectorAll(focusableSel), function (el) {
        return el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0;
      });
    };
    var openMenu = function () {
      if (isOpen()) return;
      menu.hidden = false;
      toggle.setAttribute("aria-expanded", "true");
      root.classList.add("is-menu-open");
      var closeBtn = sheet.querySelector("[data-menu-close]");
      (closeBtn || focusables()[0] || sheet).focus();
    };
    var closeMenu = function (returnFocus) {
      if (!isOpen()) return;
      menu.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
      root.classList.remove("is-menu-open");
      if (returnFocus) toggle.focus();
    };
    toggle.addEventListener("click", function () {
      if (isOpen()) closeMenu(true); else openMenu();
    });
    menu.addEventListener("click", function (e) {
      if (e.target.closest("[data-menu-close]")) { closeMenu(true); return; }
      if (e.target.closest("a")) closeMenu(false);
    });
    document.addEventListener("keydown", function (e) {
      if (!isOpen()) return;
      if (e.key === "Escape" || e.key === "Esc") { e.preventDefault(); closeMenu(true); return; }
      if (e.key !== "Tab") return;
      var items = focusables();
      if (!items.length) { e.preventDefault(); return; }
      var first = items[0];
      var last = items[items.length - 1];
      var active = document.activeElement;
      if (!sheet.contains(active)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
      else if (e.shiftKey && active === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
    });
    // 시트 밖으로 포커스가 나가면 (스크린리더 이동 등) 다시 시트 안으로 데려옵니다.
    document.addEventListener("focusin", function (e) {
      if (isOpen() && !sheet.contains(e.target)) {
        var items = focusables();
        (items[0] || sheet).focus();
      }
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth >= 1024) closeMenu(false);
    });
  }

  // 탭 (자주 묻는 질문: 타투이스트 / 고객)
  document.querySelectorAll('[role="tablist"]').forEach(function (list) {
    var tabs = Array.prototype.slice.call(list.querySelectorAll("[data-tab]"));
    var select = function (tab) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.classList.toggle("is-selected", on);
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute("aria-controls"));
        if (panel) panel.hidden = !on;
      });
    };
    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () { select(tab); });
      tab.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        var next = tabs[(i + d + tabs.length) % tabs.length];
        select(next);
        next.focus();
      });
    });
  });
})();
