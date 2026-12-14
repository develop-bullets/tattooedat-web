// 타투드앳 함께하기 신청서: 칩 선택, 글자 수, 검사, 진행 표시, 보내기.
// 보내는 곳은 _config.yml 의 join_endpoint (구글 앱스 스크립트 웹 앱) 한 곳에서 정합니다.
(function () {
  "use strict";

  var form = document.getElementById("join-form");
  if (!form) return;

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var submitBtn = $("[data-submit]", form);
  var alertBox = $("[data-alert]", form);
  var sendFail = $("[data-sendfail]", form);
  var attempted = false;
  var touched = {};
  var sending = false;
  // 미리보기: ?state=error, ?state=done (보내지 않습니다)
  var previewState = (function () {
    var m = /[?&]state=(error|done)(?:&|$)/.exec(window.location.search || "");
    return m ? m[1] : "";
  })();

  // 도움말의 원래 내용(줄바꿈 포함)을 기억해 둡니다
  $$(".f-help", form).forEach(function (h) { h.setAttribute("data-help-html", h.innerHTML); });

  // 선택 동의가 있어야 보내는 항목
  var OPTIONAL = ["studio_name", "studio_address", "resume_when", "other_links", "languages", "favorite_posts", "awards", "story"];

  var CHIP_ERR = {
    applicant_type: "신청 유형을 골라 주세요.",
    channels: "상담 받는 곳을 하나 이상 골라 주세요.",
    booking_status: "지금 상담을 받으시는지 골라 주세요.",
    styles: "주 장르를 하나 이상 골라 주세요."
  };

  var val = function (name) {
    var el = form.elements[name];
    return el && typeof el.value === "string" ? el.value.trim() : "";
  };
  var checkedValues = function (name) {
    return $$('input[name="' + name + '"]:checked', form).map(function (i) { return i.value.replace(/\s+·\s+/g, " · "); });
  };

  // ── 칩 ───────────────────────────────────────────────
  var syncChips = function (fieldset) {
    var max = parseInt(fieldset.getAttribute("data-max") || "0", 10);
    var inputs = $$("input", fieldset);
    var count = inputs.filter(function (i) { return i.checked; }).length;
    inputs.forEach(function (i) {
      var chip = i.closest(".chip");
      chip.classList.toggle("is-on", i.checked);
      var off = max > 0 && !i.checked && count >= max;
      i.disabled = off;
      chip.classList.toggle("is-disabled", off);
    });
  };
  $$(".field--chips", form).forEach(function (fs) {
    syncChips(fs);
    fs.addEventListener("change", function () { syncChips(fs); });
    $$("input", fs).forEach(function (i) {
      i.addEventListener("focus", function () {
        var visible = true;
        try { visible = i.matches(":focus-visible"); } catch (e) { /* 오래된 브라우저 */ }
        i.closest(".chip").classList.toggle("is-focus", visible);
      });
      i.addEventListener("blur", function () { i.closest(".chip").classList.remove("is-focus"); });
    });
  });

  // ── 글자 수 ──────────────────────────────────────────
  $$("[data-counter-for]", form).forEach(function (c) {
    var input = document.getElementById(c.getAttribute("data-counter-for"));
    var max = input.getAttribute("maxlength");
    var update = function () { c.textContent = input.value.length + " / " + max; };
    input.addEventListener("input", update);
    update();
  });

  // ── 카카오톡을 고르면 오픈채팅 링크가 필수 ───────────
  var kakaoOn = function () { return checkedValues("channels").indexOf("카카오톡") !== -1; };
  var syncKakao = function () {
    var field = $('[data-field="kakao_link"]', form);
    var on = kakaoOn();
    $("[data-cond-star]", field).hidden = !on;
    $("[data-cond-opt]", field).hidden = on;
    form.elements.kakao_link.required = on;
  };
  syncKakao();

  // ── "직접 입력"을 고르면 입력칸이 열리고 필수 (주 장르, 상담 받는 곳, 상담 가능 언어) ─
  var OTHER = "직접 입력";
  var OTHER_FIELD = { styles: "styles_other", channels: "channels_other", languages: "languages_other" };
  var otherOn = function (name) { return checkedValues(name).indexOf(OTHER) !== -1; };
  var syncOther = function (name) {
    var on = otherOn(name);
    var input = form.elements[OTHER_FIELD[name]];
    $('[data-other-for="' + name + '"]', form).hidden = !on;
    input.required = on;
    input.disabled = !on;
  };
  // 적어 주신 값을 쉼표 따위로 나눠 목록으로 만듭니다 (한 개당 30자까지)
  var otherList = function (name) {
    var out = [];
    val(OTHER_FIELD[name]).split(/[,，、·]/).forEach(function (v) {
      v = v.replace(/\s+/g, " ").trim().slice(0, 30);
      if (v && out.indexOf(v) === -1) out.push(v);
    });
    return out;
  };
  // 고른 칩에서 "직접 입력"을 빼고 적어 주신 값을 더합니다
  var withOther = function (name) {
    var list = checkedValues(name).filter(function (v) { return v !== OTHER; });
    if (otherOn(name)) otherList(name).forEach(function (v) { if (list.indexOf(v) === -1) list.push(v); });
    return list;
  };
  Object.keys(OTHER_FIELD).forEach(function (name) {
    syncOther(name);
    $('[data-field="' + name + '"]', form).addEventListener("change", function (ev) {
      syncOther(name);
      if (ev.target.value === OTHER && ev.target.checked) form.elements[OTHER_FIELD[name]].focus();
    });
  });

  // ── "잠시 쉬는 중"을 고르면 다시 상담 받는 시기 칸이 열립니다 (선택) ─
  var PAUSE = "잠시 쉬는 중";
  var syncPause = function () {
    var on = checkedValues("booking_status")[0] === PAUSE;
    var input = form.elements.resume_when;
    $('[data-pause-for="booking_status"]', form).hidden = !on;
    input.disabled = !on;
    if (!on) input.value = "";
  };
  syncPause();
  $('[data-field="booking_status"]', form).addEventListener("change", syncPause);

  // ── 국가 "직접 입력"을 고르면 입력칸이 열리고 필수 ─────
  var countryOn = function () { return form.elements.country.value === OTHER; };
  var syncCountry = function () {
    var on = countryOn();
    var input = form.elements.country_other;
    $("[data-country-other]", form).hidden = !on;
    input.required = on;
    input.disabled = !on;
  };
  syncCountry();
  form.elements.country.addEventListener("change", function () {
    syncCountry();
    if (countryOn()) form.elements.country_other.focus();
  });

  // ── 동의 "내용 보기" ─────────────────────────────────
  $$("button.consent__more", form).forEach(function (b) {
    b.addEventListener("click", function () {
      var panel = document.getElementById(b.getAttribute("aria-controls"));
      var open = b.getAttribute("aria-expanded") !== "true";
      b.setAttribute("aria-expanded", open ? "true" : "false");
      b.textContent = open ? "접기" : "내용 보기";
      panel.hidden = !open;
    });
  });

  // ── 검사 ─────────────────────────────────────────────
  // 결과: { name: "empty" | "format" } 형태
  var check = function () {
    var e = {};
    if (!checkedValues("applicant_type").length) e.applicant_type = "empty";
    if (!val("artist_name")) e.artist_name = "empty";
    if (!val("intro")) e.intro = "empty";
    if (!val("country")) e.country = "empty";
    else if (countryOn() && !val("country_other").replace(/\s+/g, " ").trim()) e.country_other = "empty";
    if (!val("city")) e.city = "empty";
    var ig = val("instagram").replace(/^@/, "");
    if (!ig) e.instagram = "empty";
    else if (!/^[A-Za-z0-9._]{1,30}$/.test(ig)) e.instagram = "format";
    if (!checkedValues("channels").length) e.channels = "empty";
    if (!checkedValues("booking_status").length) e.booking_status = "empty";
    if (kakaoOn()) {
      var k = val("kakao_link");
      if (!k) e.kakao_link = "empty";
      else if (!/kakao/i.test(k)) e.kakao_link = "format";
    }
    var styles = checkedValues("styles").length;
    if (!styles) e.styles = "empty";
    if (!val("hours")) e.hours = "empty";
    Object.keys(OTHER_FIELD).forEach(function (name) {
      if (otherOn(name) && !otherList(name).length) e[OTHER_FIELD[name]] = "empty";
    });
    var y = val("since_year");
    var now = new Date().getFullYear();
    if (!y) e.since_year = "empty";
    else if (!/^\d{4}$/.test(y) || +y < 1950 || +y > now) e.since_year = "format";
    if (!val("contact_name")) e.contact_name = "empty";
    var em = val("email");
    if (!em) e.email = "empty";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) e.email = "format";
    var ph = val("phone");
    var digits = ph.replace(/\D/g, "");
    if (!ph) e.phone = "empty";
    else if (!/^[0-9+\-()\s.]+$/.test(ph) || digits.length < 8 || digits.length > 15) e.phone = "format";
    ["agree_privacy", "agree_photos", "agree_terms", "agree_age"].forEach(function (n) {
      if (!form.elements[n].checked) e[n] = "consent";
    });
    return e;
  };

  var showField = function (name, bad) {
    var field = $('[data-field="' + name + '"]', form);
    if (!field) return;
    var help = $(".f-help", field);
    field.classList.toggle("is-error", !!bad);
    var input = $("input, select, textarea", field);
    if (input && !field.classList.contains("field--chips")) input.setAttribute("aria-invalid", bad ? "true" : "false");
    if (help) {
      if (bad) help.textContent = (input && input.getAttribute("data-err")) || CHIP_ERR[name] || "이 칸을 확인해 주세요.";
      else help.innerHTML = help.getAttribute("data-help-html") || "";
    }
  };

  var render = function () {
    var e = check();
    var names = ["applicant_type", "artist_name", "intro", "country", "country_other", "city", "instagram", "channels", "channels_other", "booking_status", "kakao_link", "styles", "styles_other", "hours", "languages_other", "since_year", "contact_name", "email", "phone"];
    names.forEach(function (n) { showField(n, (attempted || touched[n]) && e[n]); });
    var consentBad = false;
    ["privacy", "photos", "terms", "age"].forEach(function (c) {
      var bad = attempted && e["agree_" + c];
      if (bad) consentBad = true;
      $('[data-consent="' + c + '"]', form).classList.toggle("is-error", !!bad);
    });
    $("[data-consent-error]", form).hidden = !consentBad;

    var ok = Object.keys(e).length === 0;
    submitBtn.classList.toggle("is-disabled", !ok || sending);
    submitBtn.setAttribute("aria-disabled", ok && !sending ? "false" : "true");

    // 선택 항목을 적었는데 선택 동의가 없을 때 안내
    var anyOptional = OPTIONAL.some(function (n) {
      return n === "languages" ? false : !!val(n);
    });
    $("[data-optional-hint]", form).hidden = !(anyOptional && !form.elements.agree_optional.checked);

    if (attempted) {
      if (ok) alertBox.hidden = true;
      else updateAlert(e);
    }
    return e;
  };

  var updateAlert = function (e) {
    var keys = Object.keys(e);
    var fields = keys.filter(function (k) { return e[k] !== "consent"; });
    var empties = fields.filter(function (k) { return e[k] === "empty"; });
    var title, text;
    if (!fields.length) {
      title = "필수 동의에 체크해 주세요";
      text = "표시된 동의에 체크하시면 바로 신청하실 수 있습니다.";
    } else if (empties.length === fields.length) {
      title = "빈 칸 " + fields.length + "곳을 채워 주세요";
      text = fields.length === 2 ? "표시된 두 칸을 채우시면 바로 신청하실 수 있습니다." : "표시된 칸을 채우시면 바로 신청하실 수 있습니다.";
    } else {
      title = "다시 확인할 칸이 " + fields.length + "곳 있습니다";
      text = "표시된 칸을 고치시면 바로 신청하실 수 있습니다.";
    }
    $("[data-alert-title]", alertBox).textContent = title;
    $("[data-alert-text]", alertBox).textContent = text;
    alertBox.hidden = false;
  };

  form.addEventListener("input", function (ev) {
    if (ev.target.name) touched[ev.target.name] = touched[ev.target.name] || false;
    render();
  });
  form.addEventListener("change", function (ev) {
    if (ev.target.name === "channels") syncKakao();
    if (ev.target.type === "checkbox" || ev.target.type === "radio") touched[ev.target.name] = true;
    render();
  });
  form.addEventListener("focusout", function (ev) {
    var n = ev.target.name;
    if (n && ev.target.type !== "checkbox" && ev.target.type !== "radio" && ev.target.value) { touched[n] = true; render(); }
  });
  render();

  // ── 모바일 진행 표시 ─────────────────────────────────
  var progress = $("[data-progress]");
  var groups = $$(".f-group", form);
  if (progress && "IntersectionObserver" in window) {
    var now = $("[data-progress-now]", progress);
    var next = $("[data-progress-next]", progress);
    var bars = $$(".join-progress__bars i", progress);
    var setStep = function (i) {
      now.textContent = (i + 1) + " / 5  ·  " + groups[i].getAttribute("data-step-name");
      next.textContent = i < 4 ? "다음: " + groups[i + 1].getAttribute("data-step-name") : "마지막 단계";
      bars.forEach(function (b, j) { b.classList.toggle("is-on", j <= i); });
    };
    var io = new IntersectionObserver(function () {
      var line = window.innerHeight * 0.35;
      var current = 0;
      groups.forEach(function (g, i) { if (g.getBoundingClientRect().top < line) current = i; });
      setStep(current);
    }, { rootMargin: "-30% 0px -60% 0px", threshold: [0, 0.01, 0.5, 1] });
    groups.forEach(function (g) { io.observe(g); });
    window.addEventListener("scroll", function () {
      var line = window.innerHeight * 0.35;
      var current = 0;
      groups.forEach(function (g, i) { if (g.getBoundingClientRect().top < line) current = i; });
      setStep(current);
    }, { passive: true });
  }

  // ── 보내기 ───────────────────────────────────────────
  var setSending = function (on) {
    sending = on;
    submitBtn.setAttribute("aria-busy", on ? "true" : "false");
    $("[data-submit-label]", submitBtn).textContent = on ? "보내는 중…" : "신청서 보내기";
    render();
  };

  var payload = function () {
    var data = new URLSearchParams();
    var optionalOk = form.elements.agree_optional.checked;
    var multi = { channels: 1, languages: 1, styles: 1 };
    var done = {};
    $$("input, select, textarea", form).forEach(function (el) {
      var n = el.name;
      if (!n || done[n]) return;
      if (!optionalOk && OPTIONAL.indexOf(n) !== -1) { done[n] = 1; return; }
      if (/_other$/.test(n)) { done[n] = 1; return; }
      if (n === "country") {
        data.append(n, countryOn() ? val("country_other").replace(/\s+/g, " ").slice(0, 40) : val("country"));
        done[n] = 1; return;
      }
      if (OTHER_FIELD[n]) { data.append(n, withOther(n).join(" · ")); done[n] = 1; return; }
      if (multi[n]) { data.append(n, checkedValues(n).join(" · ")); done[n] = 1; return; }
      if (el.type === "radio") { data.append(n, checkedValues(n)[0] || ""); done[n] = 1; return; }
      if (el.type === "checkbox") { data.append(n, el.checked ? "yes" : "no"); done[n] = 1; return; }
      var v = el.value.trim();
      if (n === "instagram") v = v.replace(/^@/, "");
      data.append(n, v);
      done[n] = 1;
    });
    data.append("consent_version", "2026-12-14");
    return data;
  };

  var showDone = function (data) {
    var sum = $("[data-summary]");
    $$("[data-sum]", sum).forEach(function (dd) {
      var n = dd.getAttribute("data-sum");
      var v = data.get(n) || "";
      dd.textContent = n === "instagram" && v ? "@" + v : v;
    });
    $$('[data-join-view="form"]').forEach(function (v) { v.hidden = true; });
    $('[data-join-view="done"]').hidden = false;
    window.scrollTo(0, 0);
    var t = document.getElementById("done-title");
    if (t) t.focus({ preventScroll: true });
  };

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (sending) return;
    sendFail.hidden = true;
    attempted = true;
    var e = render();
    var bad = Object.keys(e);
    if (bad.length) {
      var first = bad[0];
      var target = first.indexOf("agree_") === 0 ? $('[data-consent="' + first.slice(6) + '"]', form) : $('[data-field="' + first + '"]', form);
      alertBox.scrollIntoView({ behavior: "smooth", block: "center" });
      alertBox.focus({ preventScroll: true });
      if (target) {
        var focusEl = $("input, select, textarea", target);
        setTimeout(function () {
          target.scrollIntoView({ behavior: "smooth", block: "center" });
          if (focusEl) focusEl.focus({ preventScroll: true });
        }, 700);
      }
      return;
    }

    // 스팸 방지 칸이 채워져 있으면 보내지 않고 끝낸 것처럼 보여 줍니다.
    var data = payload();
    // 미리보기 화면에서는 보내지 않고 완료 화면만 보여 줍니다.
    if (val("website") || previewState) { showDone(data); return; }

    var endpoint = form.getAttribute("data-endpoint");
    if (!endpoint) {
      sendFail.textContent = "아직 신청서를 받을 곳이 연결되지 않았습니다. 사이트 연결을 마친 뒤 다시 보내 주세요.";
      sendFail.hidden = false;
      return;
    }

    setSending(true);
    fetch(endpoint, { method: "POST", body: data, redirect: "follow" })
      .then(function (res) { return res.json(); })
      .then(function (json) {
        if (json && json.ok) { showDone(data); return; }
        var msg = (json && json.message) || "신청서를 보내지 못했습니다. 잠시 뒤 다시 보내 주세요.";
        throw new Error(msg);
      })
      .catch(function (err) {
        sendFail.textContent = err && err.message && /[가-힣]/.test(err.message) ? err.message : "신청서를 보내지 못했습니다. 인터넷 연결을 확인하고 잠시 뒤 다시 보내 주세요.";
        sendFail.hidden = false;
      })
      .then(function () { setSending(false); });
  });

  // ── 미리보기 ─────────────────────────────────────────
  // ?state=error: 빈 칸 두 곳(활동명, 한 줄 소개)이 표시된 화면
  // ?state=done: 예시로 채운 완료 화면
  var setVal = function (name, v) { if (form.elements[name]) form.elements[name].value = v; };
  var tick = function (name, v) {
    $$('input[name="' + name + '"]', form).forEach(function (i) { if (i.value === v) i.checked = true; });
  };
  if (previewState === "error") {
    setVal("city", "서울 마포구");
    setVal("instagram", "tattooedat.example");
    tick("styles", "블랙워크");
    setVal("since_year", "2016");
    setVal("contact_name", "예시");
    setVal("email", "hello@tattooedat.example");
    setVal("phone", "+82 10-0000-0000");
    ["agree_privacy", "agree_photos", "agree_terms", "agree_age"].forEach(function (n) { form.elements[n].checked = true; });
    $$(".field--chips", form).forEach(syncChips);
    attempted = true;
    render();
  } else if (previewState === "done") {
    var sumTitle = $("[data-summary-title]");
    if (sumTitle) sumTitle.textContent = "보내주신 내용  ·  예시";
    var demo = new URLSearchParams();
    demo.append("artist_name", "타투드앳 스튜디오");
    demo.append("instagram", "tattooedat.example");
    demo.append("channels", "인스타그램 DM · 카카오톡");
    demo.append("email", "name@example.com");
    showDone(demo);
  }
})();
