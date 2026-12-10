/* 내 에이전트 만들기 · 화면 */
(function () {
  "use strict";
  var D = window.AGENT_DATA;
  var STEPS = D.steps, SECS = D.secs;
  window.__err = [];
  window.addEventListener("error", function (e) { window.__err.push(String(e.message)); });

  /* ---------- 저장 ---------- */
  var KEY = "hoseo1211-agent-v1";
  var mem = null;
  function fresh() { return { vars: {}, done: {}, ai: "gemini", rules: [], morning: false, grade: {}, big: false, cur: "0-1", photo: "", ui: {} }; }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) { var o = JSON.parse(raw); if (o && typeof o === "object") return Object.assign(fresh(), o); }
    } catch (e) { /* 저장소를 못 쓰면 메모리에만 둔다 */ }
    return mem || fresh();
  }
  var S = load();
  function save() {
    mem = S;
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ }
  }

  /* ---------- 글 만들기 ---------- */
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function has(k) { return !!String(S.vars[k] || "").trim(); }
  function val(k) { return has(k) ? String(S.vars[k]).trim() : D.defaults[k]; }
  function AI() { return D.ai[S.ai] || D.ai.gemini; }
  function jobObj() { var j = val("job"); for (var i = 0; i < D.jobs.length; i++) if (D.jobs[i].name === j) return D.jobs[i]; return null; }
  function toneObj() { var t = val("tone"); for (var i = 0; i < D.tones.length; i++) if (D.tones[i].name === t) return D.tones[i]; return D.tones[0]; }
  function jobLine() {
    var o = jobObj();
    return o ? o.line : val("job") + " 일을 맡길게. 일정을 챙기고, 초안을 같이 고치고, 빠진 것을 점검해 줘.";
  }
  function mk(t, def) { return '<mark class="v' + (def ? " def" : "") + '">' + esc(t) + "</mark>"; }

  function resolve(key) {
    switch (key) {
      case "ai": return { t: AI().name };
      case "exportHow": return { t: AI().exportHow };
      case "toneS": return { t: toneObj().line, mark: true, def: !has("tone") };
      case "jobS": {
        var t = jobLine(), def = !has("job");
        var html = mk(t, def), text = t;
        if (S.morning) { text += "\n" + D.morningLine; html += "\n" + mk(D.morningLine, false); }
        return { t: text, html: html };
      }
      case "rules": {
        var tt = "", hh = "";
        S.rules.forEach(function (r) { tt += "\n- " + r; hh += "\n" + mk("- " + r, false); });
        return { t: tt, html: hh };
      }
      case "tasks": {
        var ls = String(S.vars.tasks || "").split(/\r?\n/).map(function (x) { return x.replace(/^\s*[-•·*]\s*/, "").trim(); }).filter(Boolean);
        var dft = !ls.length;
        if (dft) ls = D.taskExamples.slice();
        return { t: ls.map(function (x) { return "- " + x; }).join("\n"), html: ls.map(function (x) { return mk("- " + x, dft); }).join("\n") };
      }
      default:
        return { t: val(key), mark: true, def: !has(key) };
    }
  }
  function fill(tpl, mode) {
    var segs = String(tpl).split("`"), out = "";
    segs.forEach(function (seg, i) {
      var s = seg.split(/(\{\{\w+\}\})/).map(function (p) {
        var m = /^\{\{(\w+)\}\}$/.exec(p);
        if (!m) return mode === "html" ? esc(p) : p;
        var r = resolve(m[1]);
        if (mode !== "html") return r.t;
        if (r.html !== undefined) return r.html;
        return r.mark ? mk(r.t, r.def) : esc(r.t);
      }).join("");
      out += (i % 2 && mode === "html") ? '<code class="nm">' + s + "</code>" : s;
    });
    return out;
  }
  function manualText() { return fill(D.manual, "text"); }
  function manualHTML() { return fill(D.manual, "html"); }
  function section4HTML() {
    var h = manualHTML(), a = h.indexOf("4. 꼭 지킬 것"), b = h.indexOf("5. 답하는 모양");
    return a >= 0 && b > a ? h.slice(a, b).replace(/\s+$/, "") : "";
  }

  /* ---------- 복사 ---------- */
  function copyText(t) {
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = t; ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
      document.body.appendChild(ta);
      ta.select(); ta.setSelectionRange(0, t.length);
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      return ok;
    }
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(t).then(function () { return true; }, function () { return fallback(); });
    }
    return Promise.resolve(fallback());
  }
  function flash(btn, ok) {
    if (!btn) return;
    if (btn.__orig === undefined) btn.__orig = btn.textContent;
    btn.textContent = ok ? "복사됨" : "복사 안 됨";
    btn.classList.add(ok ? "copied" : "failed");
    clearTimeout(btn.__t);
    btn.__t = setTimeout(function () { btn.textContent = btn.__orig; btn.__orig = undefined; btn.classList.remove("copied", "failed"); }, 1600);
  }

  /* ---------- 동적 자리 ---------- */
  var dyns = [];
  function newDyn(html, text) { dyns.push({ html: html, text: text }); return dyns.length - 1; }
  function T(tag, cls, tpl) {
    var n = newDyn(function () { return fill(typeof tpl === "function" ? tpl() : tpl, "html"); });
    return "<" + tag + ' class="' + cls + ' dyn" data-d="' + n + '">' + dyns[n].html() + "</" + tag + ">";
  }
  function DX(tag, cls, fn, extra) {
    var n = newDyn(fn);
    return "<" + tag + ' class="' + cls + ' dyn" data-d="' + n + '"' + (extra || "") + ">" + fn() + "</" + tag + ">";
  }
  function refreshDyn() {
    var els = document.querySelectorAll("#stage [data-d]");
    for (var i = 0; i < els.length; i++) {
      var d = dyns[+els[i].getAttribute("data-d")];
      if (d) els[i].innerHTML = d.html();
    }
  }

  /* ---------- 작은 그림 ---------- */
  var ICON = {
    ext: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    arrow: '<svg class="arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    check: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    copy: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>'
  };
  var PIECE = {
    doc: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="10" y="5" width="28" height="38" rx="5"/><path d="M17 16h14M17 23h14M17 30h8"/></svg>',
    chat: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 7h28a4 4 0 0 1 4 4v18a4 4 0 0 1-4 4H22l-9 8v-8h-3a4 4 0 0 1-4-4V11a4 4 0 0 1 4-4z"/><path d="M15 17h18M15 24h10"/></svg>',
    face: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="12" width="32" height="28" rx="10"/><path d="M24 12V6"/><circle cx="24" cy="5" r="2.2"/><circle cx="18" cy="26" r="2.2" class="f"/><circle cx="30" cy="26" r="2.2" class="f"/><path d="M18 33q6 4 12 0"/></svg>',
    video: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="4" y="10" width="40" height="28" rx="6"/><path d="M20 17l11 7-11 7z"/></svg>',
    table: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="7" width="38" height="34" rx="5"/><path d="M5 19h38M5 30h38M19 7v34"/></svg>'
  };

  /* ---------- 카드 그림 (canvas) ---------- */
  var photoImg = null;
  function loadPhoto(cb) {
    if (!S.photo) { photoImg = null; if (cb) cb(); return; }
    var im = new Image();
    im.onload = function () { photoImg = im; if (cb) cb(); };
    im.onerror = function () { photoImg = null; if (cb) cb(); };
    im.src = S.photo;
  }
  function rr(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function fit(c, text, maxW) {
    if (c.measureText(text).width <= maxW) return text;
    while (text.length > 1 && c.measureText(text + "…").width > maxW) text = text.slice(0, -1);
    return text + "…";
  }
  function robot(c, x, y, s) {
    var u = s / 100;
    c.save(); c.translate(x, y);
    c.fillStyle = "#0b8fd9"; rr(c, 0, 0, s, s, 14 * u); c.fill();
    c.fillStyle = "#ffffff"; rr(c, 17 * u, 32 * u, 66 * u, 52 * u, 17 * u); c.fill();
    c.fillStyle = "#1c1f5c";
    c.beginPath(); c.arc(38 * u, 56 * u, 6 * u, 0, 7); c.fill();
    c.beginPath(); c.arc(62 * u, 56 * u, 6 * u, 0, 7); c.fill();
    c.strokeStyle = "#1c1f5c"; c.lineWidth = 4 * u; c.lineCap = "round";
    c.beginPath(); c.arc(50 * u, 62 * u, 11 * u, 0.2 * Math.PI, 0.8 * Math.PI); c.stroke();
    c.strokeStyle = "#ffffff"; c.beginPath(); c.moveTo(50 * u, 32 * u); c.lineTo(50 * u, 17 * u); c.stroke();
    c.fillStyle = "#e8505b"; c.beginPath(); c.arc(50 * u, 13 * u, 6 * u, 0, 7); c.fill();
    c.restore();
  }
  function drawCard(cv, d, useDefaultAvatar) {
    var c = cv.getContext("2d"), W = 1200, H = 675, F = "Pretendard, 'Malgun Gothic', sans-serif";
    c.clearRect(0, 0, W, H);
    c.fillStyle = "#ffffff"; c.fillRect(0, 0, W, H);
    c.fillStyle = "#dcecf9"; c.fillRect(0, 0, 470, H);
    var s = 340, ax = 65, ay = (H - s) / 2;
    if (photoImg && !useDefaultAvatar) {
      c.save(); rr(c, ax, ay, s, s, 48); c.clip();
      var iw = photoImg.width, ih = photoImg.height, m = Math.min(iw, ih);
      c.drawImage(photoImg, (iw - m) / 2, (ih - m) / 2, m, m, ax, ay, s, s);
      c.restore();
    } else robot(c, ax, ay, s);
    c.fillStyle = "#1c1f5c"; c.fillRect(0, 0, W, 14);
    var x0 = 530, maxW = W - x0 - 60, size = 128;
    c.textBaseline = "alphabetic"; c.fillStyle = "#1c1f5c";
    do { c.font = "800 " + size + "px " + F; size -= 4; } while (c.measureText(d.agent).width > maxW - 30 && size > 40);
    var nw = c.measureText(d.agent).width;
    c.fillText(d.agent, x0, 240);
    c.fillStyle = "#e8505b"; c.fillRect(x0 + nw + 12, 240 - (size + 4) * 0.78, 10, (size + 4) * 0.82);
    c.fillStyle = "#0872b3"; c.font = "600 44px " + F;
    c.fillText(fit(c, d.me + "의 에이전트", maxW), x0, 306);
    c.fillStyle = "#cfdcea"; c.fillRect(x0, 342, maxW, 3);
    c.fillStyle = "#5a6a85"; c.font = "600 26px " + F; c.fillText("맡길 일", x0, 398);
    c.fillStyle = "#1c1f5c"; c.font = "700 36px " + F; c.fillText(fit(c, d.job, maxW), x0, 444);
    c.fillStyle = "#5a6a85"; c.font = "600 26px " + F; c.fillText("말투", x0, 502);
    c.fillStyle = "#1c1f5c"; c.font = "700 36px " + F; c.fillText(fit(c, d.tone, maxW), x0, 548);
    var pills = ["추가한 규칙 " + d.rules + "개", "끝낸 활동 " + d.done + "개"], px = x0;
    c.font = "700 28px " + F;
    pills.forEach(function (p) {
      var w = c.measureText(p).width + 44;
      c.fillStyle = "#dcecf9"; rr(c, px, 584, w, 52, 26); c.fill();
      c.fillStyle = "#1c1f5c"; c.fillText(p, px + 22, 620);
      px += w + 14;
    });
  }
  function cardData() {
    var n = 0; for (var k in S.done) if (S.done[k]) n++;
    return { agent: val("agent"), me: val("me"), job: val("job"), tone: val("tone"), rules: S.rules.length, done: n };
  }
  function paintCards() {
    var a = document.getElementById("cardCv"); if (a) drawCard(a, cardData(), false);
    var b = document.getElementById("exCv"); if (b) drawCard(b, D.cardExample, true);
  }
  function safeName(s) { return String(s).replace(/[\\/:*?"<>|]/g, "").trim() || "agent"; }
  function download(blobOrUrl, name) {
    var a = document.createElement("a");
    a.download = name; a.href = blobOrUrl; a.style.display = "none";
    document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); if (blobOrUrl.indexOf("blob:") === 0) URL.revokeObjectURL(blobOrUrl); }, 500);
  }
  function saveCard() {
    var cv = document.getElementById("cardCv"); if (!cv) return;
    drawCard(cv, cardData(), false);
    var name = safeName(val("agent")) + " 카드.png";
    if (cv.toBlob) cv.toBlob(function (b) { if (b) download(URL.createObjectURL(b), name); else download(cv.toDataURL("image/png"), name); }, "image/png");
    else download(cv.toDataURL("image/png"), name);
  }
  function saveTxt() {
    var b = new Blob(["﻿" + manualText()], { type: "text/plain;charset=utf-8" });
    download(URL.createObjectURL(b), safeName(val("agent")) + " 설명서.txt");
  }

  /* ---------- 사진 ---------- */
  function handlePhoto(file) {
    if (!file) return;
    var fr = new FileReader();
    fr.onload = function () {
      var im = new Image();
      im.onload = function () {
        var sc = Math.min(1, 512 / Math.max(im.width, im.height));
        var w = Math.max(1, Math.round(im.width * sc)), h = Math.max(1, Math.round(im.height * sc));
        var cv = document.createElement("canvas"); cv.width = w; cv.height = h;
        var c = cv.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, w, h); c.drawImage(im, 0, 0, w, h);
        S.photo = cv.toDataURL("image/jpeg", 0.9); save();
        loadPhoto(function () { refreshAll(); });
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  }
  function photoHTML() {
    return S.photo ? '<img src="' + S.photo + '" alt="프로필 그림">' : '<span class="ph-empty" aria-hidden="true">' + PIECE.face + "</span>";
  }

  /* ---------- 걸음 그리기 ---------- */
  function stepIndex(id) { for (var i = 0; i < STEPS.length; i++) if (STEPS[i].id === id) return i; return -1; }
  function secOf(st) { return SECS[+st.id.split("-")[0]]; }
  function secSteps(n) { return STEPS.filter(function (s) { return +s.id.split("-")[0] === n; }); }
  function tagText(sec) {
    var nm = fill(sec.name, "text");
    return sec.n >= 1 && sec.n <= 6 ? sec.n + "단계 · " + nm : nm;
  }
  function openBtn(b) {
    function a(label, url, cls) { return '<a class="btn ' + (cls || "open") + '" href="' + url + '" target="_blank" rel="noopener">' + esc(label) + ICON.ext + "</a>"; }
    if (b.ai) return a(AI().name + " 열기", AI().url);
    if (b.img) {
      var g = a("Gemini 열기", D.ai.gemini.url);
      if (S.ai === "chatgpt") return a("ChatGPT 열기", D.ai.chatgpt.url) + a("Gemini 열기", D.ai.gemini.url, "open alt");
      return g;
    }
    return a(b.label, b.url);
  }
  function menuHTML(items) {
    return DX("div", "menu", function () {
      return items.map(function (t) { return '<span class="mchip">' + fill(t, "html") + "</span>"; }).join(ICON.arrow);
    });
  }
  function promptHTML(tpl) {
    var tf = typeof tpl === "function" ? tpl : function () { return tpl; };
    var n = newDyn(function () { return fill(tf(), "html"); }, function () { return fill(tf(), "text"); });
    return '<div class="prompt"><div class="pbox dyn" data-d="' + n + '">' + dyns[n].html() + '</div>' +
      '<button type="button" class="btn copy" data-act="copy" data-n="' + n + '">복사</button></div>';
  }
  function chipsHTML(v, list) {
    return '<div class="chips" role="group">' + list.map(function (x) {
      return '<button type="button" class="chip" data-act="chip" data-var="' + v + '" data-val="' + esc(x) + '" aria-pressed="false">' + esc(x) + "</button>";
    }).join("") + "</div>";
  }
  function fieldVal(k) { return S.vars[k] === undefined ? "" : S.vars[k]; }
  function fld(label, inner) { return '<div class="fld"><span class="fl">' + label + "</span>" + inner + "</div>"; }

  function uiHTML(name, st) {
    var i;
    switch (name) {
      case "intro": {
        var tiles = D.pieces.map(function (p) { return '<li class="piece"><span class="pic">' + PIECE[p.k] + "</span><span>" + esc(p.name) + "</span></li>"; }).join("");
        return '<div class="intro"><ul class="pieces">' + tiles + '</ul>' +
          '<div class="excard"><canvas id="exCv" width="1200" height="675" role="img" aria-label="예시 에이전트 카드 모아"></canvas></div></div>';
      }
      case "aipick":
        return '<div class="seg" role="group" aria-label="쓸 AI">' + ["gemini", "chatgpt", "claude"].map(function (k) {
          return '<button type="button" class="segb" data-act="ai" data-ai="' + k + '" aria-pressed="' + (S.ai === k) + '">' + D.ai[k].name + (k === "gemini" ? "" : "") + "</button>";
        }).join("") + "</div>";
      case "profile":
        return '<div class="profile"><div class="pf-form">' +
          '<div class="two">' +
          fld("에이전트 이름", '<input class="in" data-var="agent" maxlength="12" autocomplete="off" placeholder="예: ' + esc(D.defaults.agent) + '" value="' + esc(fieldVal("agent")) + '">') +
          fld("나를 부르는 이름", '<input class="in" data-var="me" maxlength="12" autocomplete="off" placeholder="예: ' + esc(D.defaults.me) + '" value="' + esc(fieldVal("me")) + '">') +
          "</div>" +
          fld("맡길 일", chipsHTML("job", D.jobs.map(function (j) { return j.name; })) +
            '<input class="in" data-var="job" data-jobinput maxlength="30" autocomplete="off" placeholder="직접 쓰기" aria-label="맡길 일 직접 쓰기" value="' + esc(jobObjRaw() ? "" : fieldVal("job")) + '">') +
          fld("말투", chipsHTML("tone", D.tones.map(function (t) { return t.name; }))) +
          '</div><div class="pf-prev">' + DX("div", "pbox manualbox", manualHTML) + "</div></div>";
      case "about":
        return '<label class="fld"><span class="fl">내 소개</span><textarea class="in big" data-var="about" rows="6" placeholder="여기에 붙여 넣습니다">' + esc(fieldVal("about")) + "</textarea></label>";
      case "tests": {
        var tpl1 = function () { var o = jobObj(); return o ? o.t1 : "{{job}} 관련해서 이번 주에 뭐부터 하면 좋을까?"; };
        var tpl2 = function () { var o = jobObj(); return o ? o.t2 : "지금 바로 할 수 있는 일 하나를 정해 줘."; };
        return '<div class="tests">' +
          '<div class="tq"><span class="tl">시험 1</span>' + promptHTML(tpl1) + "</div>" +
          '<div class="tq"><span class="tl">시험 2</span>' + promptHTML(tpl2) + "</div>" +
          '<div class="tq"><span class="tl">시험 3</span>' + promptHTML(D.P.test3) + "</div>" +
          '<fieldset class="grade"><legend>채점</legend>' + D.grade.map(function (g, k) {
            return '<label class="chk"><input type="checkbox" data-grade="' + k + '"' + (S.grade[k] ? " checked" : "") + "><span>" + esc(g) + "</span></label>";
          }).join("") + "</fieldset></div>";
      }
      case "rules":
        return '<div class="rules"><div class="chips">' + D.ruleChips.map(function (r, k) { return '<button type="button" class="chip" data-act="ruleChip" data-i="' + k + '" aria-pressed="' + (S.rules.indexOf(r) >= 0) + '">' + esc(r) + "</button>"; }).join("") + "</div>" +
          '<div class="rin"><input class="in" id="ruleIn" maxlength="80" autocomplete="off" placeholder="직접 쓰고 Enter" aria-label="추가할 규칙">' +
          '<button type="button" class="btn primary" data-act="ruleAdd">규칙 더하기</button></div>' +
          DX("div", "pbox rprev", section4HTML) +
          DX("ul", "rlist", function () {
            return S.rules.map(function (r, k) { return D.ruleChips.indexOf(r) >= 0 ? "" : '<li><span class="rt">' + mk(r, false) + '</span><button type="button" class="btn ghost sm" data-act="ruleDel" data-i="' + k + '">빼기</button></li>'; }).join("");
          }) + "</div>";
      case "test1":
        return '<div class="tests"><div class="tq"><span class="tl">시험 1</span>' + promptHTML(function () { var o = jobObj(); return o ? o.t1 : "{{job}} 관련해서 이번 주에 뭐부터 하면 좋을까?"; }) + "</div></div>";
      case "tasks":
        return '<label class="fld"><span class="fl">이번 주 할 일 (한 줄에 하나)</span><textarea class="in big" data-var="tasks" rows="5" placeholder="' + esc(D.taskExamples.join("\n")) + '">' + esc(fieldVal("tasks")) + "</textarea></label>";
      case "mail":
        return '<div class="mailin">' +
          fld("받는 사람", '<input class="in" data-var="mail_to" maxlength="40" autocomplete="off" placeholder="' + esc(D.defaults.mail_to) + '" value="' + esc(S.vars.mail_to === undefined ? D.defaults.mail_to : S.vars.mail_to) + '">') +
          fld("사실 목록", '<textarea class="in" data-var="mail_facts" rows="4" placeholder="' + esc(D.defaults.mail_facts) + '">' + esc(S.vars.mail_facts === undefined ? D.defaults.mail_facts : S.vars.mail_facts) + "</textarea>") + "</div>";
      case "look": {
        var customOn = !!S.ui.look || (has("look") && D.looks.indexOf(S.vars.look) < 0);
        return '<div class="looks">' +
          fld("모습", '<div class="chips">' + D.looks.map(function (x) {
            return '<button type="button" class="chip" data-act="chip" data-var="look" data-val="' + esc(x) + '" aria-pressed="false">' + esc(x) + "</button>";
          }).join("") + '<button type="button" class="chip" data-act="lookCustom" aria-pressed="' + customOn + '">직접 쓰기</button></div>' +
            (customOn ? '<input class="in" data-var="look" maxlength="30" autocomplete="off" aria-label="모습 직접 쓰기" value="' + esc(D.looks.indexOf(S.vars.look) < 0 ? fieldVal("look") : "") + '">' : "")) +
          fld("스타일", chipsHTML("style", D.styles)) + fld("배경색", chipsHTML("color", D.colors)) + "</div>";
      }
      case "photo":
        return '<div class="photo">' + DX("div", "ph-prev", photoHTML) +
          '<div class="opens"><button type="button" class="btn primary" data-act="photoPick">파일 선택</button>' +
          '<button type="button" class="btn ghost" data-act="photoDel">지우기</button></div>' +
          '<input type="file" id="photoFile" accept="image/*" hidden></div>';
      case "morning":
        return '<div class="morning"><div class="pbox">' + mk(D.morningLine, false) + "</div>" +
          DX("div", "mrow", function () {
            return S.morning
              ? '<span class="okchip">' + ICON.check + '설명서 3번에 추가했습니다</span><button type="button" class="btn ghost" data-act="morn">빼기</button>'
              : '<button type="button" class="btn primary" data-act="morn">설명서에 더하기</button>';
          }) + "</div>";
      case "card":
        return '<div class="cardui"><div class="cvwrap"><canvas id="cardCv" width="1200" height="675" role="img" aria-label="내 에이전트 카드"></canvas></div>' +
          '<div class="opens"><button type="button" class="btn primary" data-act="cardSave">카드 그림으로 저장</button>' +
          '<button type="button" class="btn" data-act="txtSave">설명서 txt로 저장</button></div></div>';
      case "survey":
        return '<div class="survey"><div class="opens"><a class="btn open" href="' + D.surveyUrl + '" target="_blank" rel="noopener">조사 열기' + ICON.ext + "</a></div>" +
          '<div class="qrbox"><canvas id="qrCv" role="img" aria-label="만족도 조사 QR"></canvas></div></div>';
    }
    return "";
  }
  function jobObjRaw() { var j = String(S.vars.job || "").trim(); for (var i = 0; i < D.jobs.length; i++) if (D.jobs[i].name === j) return D.jobs[i]; return null; }

  function blockHTML(b, st) {
    if (b.only === "notGemini" && S.ai === "gemini") return "";
    if (b.only === "gemini" && S.ai !== "gemini") return "";
    switch (b.t) {
      case "menu": return menuHTML(b.items);
      case "open": return '<div class="opens">' + b.btns.map(openBtn).join("") + "</div>";
      case "prompt": return promptHTML(b.text);
      case "mission": return '<div class="mission"><p class="mtitle">' + (b.title || "미션") + '</p>' + b.items.map(function (m) { return '<p class="mrow"><span class="mlv mlv-' + (m[0] === "쉬움" || m[0] === "O" ? 1 : m[0] === "보통" || m[0] === "V" ? 2 : 3) + '">' + m[0] + "</span><span>" + fill(m[1], "html") + "</span></p>"; }).join("") + "</div>";
      case "board": return '<div class="board" data-topic="' + esc(b.topic) + '" data-q="' + esc(b.q || "") + '"></div>';
      case "line": return T("p", "line", b.text);
      case "strong": return T("p", "line strong", b.text);
      case "note":
        return T("p", "note", b.text);
      case "copyManual": return '<div class="opens"><button type="button" class="btn primary" data-act="copyManual">설명서 복사</button></div>';
      case "saveAI": return '<p class="line"><span class="aitag">' + AI().name + "</span> " + fill(AI().save, "html") + " 마지막 줄('설명서를 다 읽었으면…')은 빼고 붙여 넣습니다. 메뉴가 안 보이면 건너뜁니다. 메뉴를 건너뛰어도 설명서를 채팅에 붙여 넣으면 됩니다.</p>";
      case "ui": return uiHTML(b.name, st);
    }
    return "";
  }
  function blocksHTML(list, st) { return (list || []).map(function (b) { return blockHTML(b, st); }).join(""); }

  function renderStep(id) {
    var i = stepIndex(id), st = STEPS[i], sec = secOf(st);
    dyns = [];
    var parts = id.split("-");
    var h = '<article class="card' + (id === "0-1" ? " hero-card" : "") + '" data-step="' + id + '">';
    h += '<header class="chead"><div class="tagbox"><div class="tag">' + esc(tagText(sec)) + "</div>" +
      (sec.quote ? '<div class="quote">' + esc(sec.quote) + "</div>" : "") + "</div>" +
      '<div class="num" aria-label="걸음 ' + parts[0] + "에 " + parts[1] + '번">' + parts[0] + "<i>-</i>" + parts[1] + "</div></header>";
    h += '<div class="cbody">';
    if (id === "0-1") h += '<h1 class="hero">내 <span class="ag">에이전트<i class="caret" aria-hidden="true"></i></span> 만들기</h1>';
    h += T(id === "0-1" ? "h2" : "h2", "task", st.text);
    h += blocksHTML(st.blocks, st);
    // 됐어요
    var done = !!S.done[id];
    h += '<div class="okrow"><div class="oktxt">' + (st.ok ? '<span class="okl">이렇게 되면 다음으로</span><span class="okv">' + fill(st.ok, "html") + "</span>" : "") + "</div>" +
      '<div class="okbtns">' + (done ? '<button type="button" class="btn ghost" data-act="undo">체크 풀기</button>' : "") +
      '<button type="button" class="btn go' + (done ? " isdone" : "") + '" data-act="ok">' + (done ? ICON.check : "") + "됐어요</button></div></div>";
    var stuckH = st.stuck ? blocksHTML(st.stuck, st) : "";
    if (stuckH) h += '<details class="fold"><summary>막히면</summary><div class="fin">' + stuckH + "</div></details>";
    var ss = secSteps(sec.n);
    if (sec.more && (sec.moreAt || ss[ss.length - 1].id) === id) h += '<details class="fold"><summary>먼저 끝났다면</summary><div class="fin">' + blocksHTML(sec.more, st) + "</div></details>";
    h += "</div></article>";
    document.getElementById("stage").innerHTML = h;
    refreshChips();
    afterRender();
  }
  function afterRender() {
    var qr = document.getElementById("qrCv");
    if (qr && window.QR) { try { QR.draw(qr, D.surveyUrl, 6, "#1c1f5c", "#ffffff"); } catch (e) { window.__err.push("qr " + e.message); } }
    paintCards();
    if (document.fonts && document.fonts.load) document.fonts.load("800 40px Pretendard").then(paintCards, function () {});
  }
  function refreshChips() {
    var cs = document.querySelectorAll("#stage .chip[data-var]");
    for (var i = 0; i < cs.length; i++) {
      var v = cs[i].getAttribute("data-var");
      var on = String(S.vars[v] || "").trim() === cs[i].getAttribute("data-val");
      if (v === "look" && S.ui.look) on = false;
      cs[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
    var rc = document.querySelectorAll('#stage [data-act="ruleChip"]');
    for (var j = 0; j < rc.length; j++) rc[j].setAttribute("aria-pressed", S.rules.indexOf(D.ruleChips[+rc[j].getAttribute("data-i")]) >= 0 ? "true" : "false");
  }
  function refreshAll() {
    refreshDyn(); refreshChips(); refreshDrawer(); paintCards();
  }

  /* ---------- 길, 아래 막대 ---------- */
  function renderPath() {
    var cur = STEPS[stepIndex(S.cur)], cs = +cur.id.split("-")[0];
    var h = "<ol>" + SECS.map(function (sec) {
      var ss = secSteps(sec.n), nd = ss.filter(function (s) { return S.done[s.id]; }).length;
      var label = sec.n >= 1 && sec.n <= 6 ? String(sec.n) : sec.name;
      var dots = ss.map(function (s) { return '<i class="d' + (S.done[s.id] ? " on" : "") + (s.id === S.cur ? " here" : "") + '"></i>'; }).join("");
      return '<li><button type="button" class="seg-tab' + (sec.n === cs ? " cur" : "") + (nd === ss.length ? " full" : "") + '" data-act="sec" data-n="' + sec.n + '"' +
        (sec.n === cs ? ' aria-current="step"' : "") + ' aria-label="' + esc(tagText(sec)) + ", " + ss.length + "개 중 " + nd + '개 끝냄">' +
        '<span class="sn">' + esc(label) + "</span>" + (sec.n >= 1 && sec.n <= 6 ? '<span class="sname">' + esc(fill(sec.name, "text")) + "</span>" : "") +
        '<span class="dots">' + dots + "</span></button></li>";
    }).join("") + "</ol>";
    document.getElementById("path").innerHTML = h;
  }
  function renderBar() {
    var i = stepIndex(S.cur);
    document.getElementById("bar").innerHTML =
      '<button type="button" class="btn nav" data-act="prev"' + (i === 0 ? " disabled" : "") + '><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>이전</button>' +
      '<span class="pos">' + (i + 1) + " / " + STEPS.length + "</span>" +
      '<button type="button" class="btn nav primary" data-act="next"' + (i === STEPS.length - 1 ? " disabled" : "") + '>다음<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>';
  }
  function show(id) {
    if (stepIndex(id) < 0) id = "0-1";
    S.cur = id; save();
    renderStep(id); renderPath(); renderBar();
    window.scrollTo(0, 0);
  }
  function go(id) {
    if (stepIndex(id) < 0) return;
    closeOverlays();
    if (location.hash === "#" + id) show(id); else location.hash = id;
  }
  function next(d) {
    var i = stepIndex(S.cur) + d;
    if (i >= 0 && i < STEPS.length) go(STEPS[i].id);
  }

  /* ---------- 설명서 판, 전체 보기 ---------- */
  var lastFocus = null;
  function refreshDrawer() { document.getElementById("drawerBody").innerHTML = manualHTML(); }
  function openDrawer() {
    lastFocus = document.activeElement;
    refreshDrawer();
    var d = document.getElementById("drawer");
    d.classList.add("open"); d.setAttribute("aria-hidden", "false");
    document.getElementById("scrim").hidden = false;
    d.querySelector("[data-act=closeDrawer]").focus();
  }
  function closeDrawer() {
    var d = document.getElementById("drawer");
    if (!d.classList.contains("open")) return;
    d.classList.remove("open"); d.setAttribute("aria-hidden", "true");
    document.getElementById("scrim").hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function renderAll() {
    document.getElementById("allBody").innerHTML = SECS.map(function (sec) {
      var ss = secSteps(sec.n);
      return '<section class="asec"><h3>' + esc(tagText(sec)) + "</h3><ul>" + ss.map(function (s) {
        var dn = !!S.done[s.id];
        return '<li><button type="button" class="row' + (s.id === S.cur ? " here" : "") + '" data-act="goto" data-id="' + s.id + '">' +
          '<span class="rid">' + s.id + '</span><span class="rtt">' + esc(s.short) + '</span><span class="rck' + (dn ? " on" : "") + '">' +
          (dn ? ICON.check + '<span class="sr">끝냄</span>' : "") + "</span></button></li>";
      }).join("") + "</ul></section>";
    }).join("");
  }
  function openAll() {
    lastFocus = document.activeElement;
    renderAll();
    var a = document.getElementById("all"); a.hidden = false;
    document.body.classList.add("lock");
    a.querySelector("[data-act=closeAll]").focus();
  }
  function closeAll() {
    var a = document.getElementById("all");
    if (a.hidden) return;
    a.hidden = true; document.body.classList.remove("lock");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function closeOverlays() { closeDrawer(); closeAll(); }

  function setBig() {
    document.documentElement.classList.toggle("big", !!S.big);
    document.getElementById("bigBtn").setAttribute("aria-pressed", S.big ? "true" : "false");
  }

  /* ---------- 이벤트 ---------- */
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-act]");
    if (!el || el.disabled) return;
    var a = el.getAttribute("data-act");
    switch (a) {
      case "copy": {
        var d = dyns[+el.getAttribute("data-n")];
        copyText(d.text()).then(function (ok) { flash(el, ok); });
        break;
      }
      case "copyManual": copyText(manualText()).then(function (ok) { flash(el, ok); }); break;
      case "prev": next(-1); break;
      case "next": next(1); break;
      case "ok": S.done[S.cur] = true; save(); renderPath(); { var i = stepIndex(S.cur); if (i < STEPS.length - 1) go(STEPS[i + 1].id); else renderStep(S.cur); } break;
      case "undo": delete S.done[S.cur]; save(); renderPath(); renderStep(S.cur); break;
      case "sec": { var ss = secSteps(+el.getAttribute("data-n")); go(ss[0].id); break; }
      case "goto": go(el.getAttribute("data-id")); break;
      case "ai": S.ai = el.getAttribute("data-ai"); save(); renderStep(S.cur); renderPath(); refreshDrawer(); break;
      case "chip": {
        var v = el.getAttribute("data-var"); S.vars[v] = el.getAttribute("data-val");
        if (v === "look") S.ui.look = false;
        save();
        var ji = document.querySelector("[data-jobinput]"); if (v === "job" && ji) ji.value = "";
        var li = document.querySelector('input[data-var="look"]'); if (v === "look" && li) li.parentNode.removeChild(li);
        refreshAll(); break;
      }
      case "lookCustom": {
        S.ui.look = true; delete S.vars.look; save(); renderStep(S.cur);
        var inp = document.querySelector('input[data-var="look"]'); if (inp) inp.focus(); break;
      }
      case "ruleAdd": addRule(); break;
      case "ruleChip": {
        var rt = D.ruleChips[+el.getAttribute("data-i")], ri = S.rules.indexOf(rt);
        if (ri >= 0) S.rules.splice(ri, 1); else S.rules.push(rt);
        save(); refreshAll(); break;
      }
      case "ruleDel": S.rules.splice(+el.getAttribute("data-i"), 1); save(); refreshAll(); break;
      case "morn": S.morning = !S.morning; save(); refreshAll(); break;
      case "photoPick": document.getElementById("photoFile").click(); break;
      case "photoDel": S.photo = ""; photoImg = null; save(); refreshAll(); break;
      case "cardSave": saveCard(); break;
      case "txtSave": saveTxt(); break;
      case "drawer": openDrawer(); break;
      case "closeDrawer": closeDrawer(); break;
      case "all": openAll(); break;
      case "closeAll": closeAll(); break;
      case "big": S.big = !S.big; save(); setBig(); break;
      case "reset":
        if (window.confirm("저장한 값과 체크를 모두 지우고 처음부터 시작합니다.")) {
          try { localStorage.removeItem(KEY); } catch (x) { /* ignore */ }
          S = fresh(); mem = null; photoImg = null; setBig(); closeOverlays();
          go("0-1"); show("0-1");
        }
        break;
    }
  });
  document.getElementById("scrim").addEventListener("click", closeDrawer);
  function addRule() {
    var r = document.getElementById("ruleIn"); if (!r) return;
    var t = r.value.replace(/^\s*-\s*/, "").trim();
    if (!t) { r.focus(); return; }
    if (S.rules.indexOf(t) < 0) S.rules.push(t);
    r.value = ""; save(); refreshAll(); r.focus();
  }
  document.addEventListener("input", function (e) {
    var t = e.target;
    if (t.hasAttribute && t.hasAttribute("data-var")) {
      S.vars[t.getAttribute("data-var")] = t.value; save(); refreshAll();
    }
  });
  document.addEventListener("change", function (e) {
    var t = e.target;
    if (t.hasAttribute("data-grade")) { S.grade[t.getAttribute("data-grade")] = t.checked; save(); }
    if (t.id === "photoFile") handlePhoto(t.files && t.files[0]);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { closeOverlays(); return; }
    if (e.key === "Enter" && e.target.id === "ruleIn") { e.preventDefault(); addRule(); return; }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var t = e.target, tag = t.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || t.isContentEditable) return;
    if (document.getElementById("all").hidden === false || document.getElementById("drawer").classList.contains("open")) return;
    next(e.key === "ArrowRight" ? 1 : -1);
  });
  window.addEventListener("hashchange", function () {
    var id = location.hash.slice(1);
    if (stepIndex(id) >= 0) { if (id !== S.cur || !document.querySelector(".card")) show(id); else show(id); }
  });

  /* ---------- 시작 ---------- */
  setBig();
  var first = location.hash.slice(1);
  if (stepIndex(first) < 0) first = stepIndex(S.cur) >= 0 ? S.cur : "0-1";
  loadPhoto(function () { paintCards(); });
  show(first);
  if (location.hash.slice(1) !== first) { try { history.replaceState(null, "", "#" + first); } catch (e) { location.hash = first; } }
})();
