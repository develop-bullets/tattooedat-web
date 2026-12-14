// 법적 고지 (이용약관 · 개인정보처리방침) 동작
// - HTML은 모든 조항을 펼친 채로 보냅니다. 스크립트가 없어도 모든 글을 읽을 수 있고, 모바일에서는 그대로 접고 펼칠 수 있습니다.
// - 1024 미만: Figma처럼 처음 두 조항만 펼칩니다. 주소에 #art-N 이 있으면 그 조항도 펼치고 그 자리로 갑니다.
// - 1024 이상: 모든 조항을 펼치고 접기를 막습니다. 왼쪽 목차에서 지금 읽는 조항을 표시합니다.
(function () {
  "use strict";

  var root = document.querySelector("[data-legal]");
  if (!root) return;

  var mq = window.matchMedia("(min-width: 1024px)");
  var arts = Array.prototype.slice.call(root.querySelectorAll("details.legal-art"));
  var tocLinks = Array.prototype.slice.call(root.querySelectorAll("[data-legal-toc] a[href^='#']"));
  var OPEN_ON_MOBILE = 2;
  var desktop = null;
  var saved = null; // 모바일에서 펼쳐 둔 상태

  var artFromHash = function () {
    var id = window.location.hash.slice(1);
    if (!id) return null;
    try { id = decodeURIComponent(id); } catch (e) { /* 그대로 씁니다 */ }
    var el = document.getElementById(id);
    if (!el) return null;
    return el.closest ? el.closest("details.legal-art") : null;
  };

  var apply = function () {
    var d = mq.matches;
    if (d === desktop) return;
    var first = desktop === null;
    desktop = d;

    if (d) {
      if (!first) saved = arts.map(function (el) { return el.open; });
      arts.forEach(function (el) {
        el.open = true;
        var s = el.querySelector("summary");
        if (s) { s.setAttribute("tabindex", "-1"); s.setAttribute("aria-disabled", "true"); }
      });
    } else {
      arts.forEach(function (el, i) {
        el.open = saved ? saved[i] : i < OPEN_ON_MOBILE;
        var s = el.querySelector("summary");
        if (s) { s.removeAttribute("tabindex"); s.removeAttribute("aria-disabled"); }
      });
      var target = artFromHash();
      if (target) target.open = true;
    }
    updateToc();
  };

  // 데스크톱에서는 접기·펼치기를 막습니다 (클릭, Enter, Space 모두 click으로 들어옵니다).
  root.addEventListener("click", function (e) {
    if (!desktop) return;
    if (e.target.closest && e.target.closest("summary")) e.preventDefault();
  });

  // 주소의 #art-N 이 접힌 조항이면 펼칩니다 (함께하기 신청서의 /privacy/#art-7 등).
  var openTarget = function (scroll) {
    var target = artFromHash();
    if (!target) return;
    target.open = true;
    if (scroll) target.scrollIntoView();
  };
  window.addEventListener("hashchange", function () { openTarget(false); });

  // 목차: 지금 읽는 조항 표시 (데스크톱)
  var current = null;
  var setActive = function (link) {
    if (link === current) return;
    if (current) { current.classList.remove("is-active"); current.removeAttribute("aria-current"); }
    current = link;
    if (link) { link.classList.add("is-active"); link.setAttribute("aria-current", "location"); }
  };
  var updateToc = function () {
    if (!tocLinks.length) return;
    var line = (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) + 8;
    var active = tocLinks[0];
    for (var i = 0; i < tocLinks.length; i++) {
      var el = document.getElementById(tocLinks[i].getAttribute("href").slice(1));
      if (el && el.getBoundingClientRect().top <= line) active = tocLinks[i];
      else if (el) break;
    }
    // 맨 아래에 닿으면 마지막 조항을 표시합니다.
    if (window.innerHeight + window.pageYOffset >= document.documentElement.scrollHeight - 2) {
      active = tocLinks[tocLinks.length - 1];
    }
    setActive(active);
  };
  current = root.querySelector("[data-legal-toc] a.is-active");
  var ticking = false;
  window.addEventListener("scroll", function () {
    if (ticking || !desktop) return;
    ticking = true;
    window.requestAnimationFrame(function () { ticking = false; updateToc(); });
  }, { passive: true });

  apply();
  // 첫 화면: 위 조항을 접으면 #art-N 자리가 바뀌므로 다시 그 자리로 갑니다.
  if (!desktop && artFromHash()) {
    window.requestAnimationFrame(function () { openTarget(true); });
  }
  if (mq.addEventListener) mq.addEventListener("change", apply);
  else if (mq.addListener) mq.addListener(apply);
})();
