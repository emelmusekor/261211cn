/* 의견 나누기 · 스프레드시트 연결 */
(function () {
  var URL = window.BOARD_URL || "";
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k) || ""; localStorage.setItem(k, v); } catch (e) {} return ""; }
  var m = /[?&]t=([0-9a-f]{6,})/.exec(location.search);
  if (m) ls("board_admin", m[1]);
  var ADMIN = ls("board_admin");
  var KEY = ls("board_key");
  if (!KEY) { KEY = Math.random().toString(36).slice(2) + Date.now().toString(36); ls("board_key", KEY); }
  function mine() { try { return JSON.parse(ls("board_mine") || "[]"); } catch (e) { return []; } }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function timeText(ms) { var d = new Date(ms); function p(n) { return (n < 10 ? "0" : "") + n; } return p(d.getHours()) + ":" + p(d.getMinutes()); }
  function send(body) { return fetch(URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) }).then(function (r) { return r.json(); }); }
  function load(box, force) {
    var list = box.querySelector(".blist"), topic = "s" + box.getAttribute("data-topic");
    fetch(URL + "?topic=" + encodeURIComponent(topic)).then(function (r) { return r.json(); }).then(function (j) {
      if ("s" + box.getAttribute("data-topic") !== topic) return;
      var items = ((j && j.items) || []).filter(function (it) { return it.at >= (window.BOARD_SINCE || 0); });
      var sig = items.map(function (it) { return it.id || it.at; }).join(",");
      if (!force && box.getAttribute("data-sig") === sig) return;
      box.setAttribute("data-sig", sig);
      list.textContent = "";
      box.querySelector(".bcount").textContent = items.length ? items.length + "개" : "아직 글이 없습니다";
      var own = mine();
      items.forEach(function (it) {
        var li = el("li", "bitem");
        var h = el("div", "bhead"); h.appendChild(el("b", null, it.name)); h.appendChild(el("span", null, timeText(it.at)));
        if (it.id && (ADMIN || own.indexOf(it.id) >= 0)) {
          var del = el("button", "bdel", "지우기"); del.type = "button";
          del.addEventListener("click", function () {
            if (!window.confirm("이 글을 지울까요?")) return;
            del.disabled = true;
            send({ act: "del", id: it.id, key: ADMIN || KEY }).then(function () { load(box, true); }).catch(function () { del.disabled = false; });
          });
          h.appendChild(del);
        }
        li.appendChild(h); li.appendChild(el("p", "btext", it.text)); list.appendChild(li);
      });
    }).catch(function () { box.querySelector(".bcount").textContent = "글을 불러오지 못했습니다."; });
  }
  function build(box) {
    if (box.getAttribute("data-on")) return;
    box.setAttribute("data-on", "1");
    if (!URL) { box.style.display = "none"; return; }
    var name = el("input", "in bname"); name.maxLength = 20; name.placeholder = "별명"; name.setAttribute("aria-label", "별명");
    name.value = ls("board_name");
    var ta = el("textarea", "in btx"); ta.rows = 2; ta.maxLength = 3000; ta.placeholder = "여기에 씁니다"; ta.setAttribute("aria-label", "글");
    var row = el("div", "brow"), btn = el("button", "btn primary", "올리기"), cnt = el("span", "bcount", "");
    btn.type = "button";
    row.appendChild(name); row.appendChild(btn); row.appendChild(cnt);
    box.appendChild(ta); box.appendChild(row); box.appendChild(el("ul", "blist"));
    btn.addEventListener("click", function () {
      var n = name.value.trim(), t = ta.value.trim();
      if (!n) { name.focus(); return; }
      if (!t) { ta.focus(); return; }
      ls("board_name", n);
      btn.disabled = true; btn.textContent = "올리는 중";
      send({ topic: "s" + box.getAttribute("data-topic"), name: n, text: t, key: KEY })
        .then(function (j) {
          if (j && j.ok) { var o = mine(); o.push(j.id); ls("board_mine", JSON.stringify(o.slice(-200))); ta.value = ""; load(box, true); }
          else { cnt.textContent = "올리지 못했습니다. 다시 누릅니다."; }
        })
        .catch(function () { cnt.textContent = "올리지 못했습니다. 다시 누릅니다."; })
        .then(function () { btn.disabled = false; btn.textContent = "올리기"; });
    });
    load(box);
  }
  setInterval(function () {
    if (!URL || document.hidden) return;
    var bs = document.querySelectorAll(".board[data-on]");
    for (var i = 0; i < bs.length; i++) {
      var r = bs[i].getBoundingClientRect();
      if (r.bottom > 0 && r.top < window.innerHeight) load(bs[i]);
    }
  }, 6000);
  function scan() { var bs = document.querySelectorAll(".board"); for (var i = 0; i < bs.length; i++) build(bs[i]); }
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener("DOMContentLoaded", scan); scan();
})();
