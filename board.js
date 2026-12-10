/* 의견 나누기 · 스프레드시트 연결 */
(function () {
  var URL = window.BOARD_URL || "";
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function timeText(ms) { var d = new Date(ms); function p(n) { return (n < 10 ? "0" : "") + n; } return p(d.getHours()) + ":" + p(d.getMinutes()); }
  function load(box) {
    var list = box.querySelector(".blist"), topic = "s" + box.getAttribute("data-topic");
    fetch(URL + "?topic=" + encodeURIComponent(topic)).then(function (r) { return r.json(); }).then(function (j) {
      if ("s" + box.getAttribute("data-topic") !== topic) return;
      var items = ((j && j.items) || []).filter(function (it) { return it.at >= (window.BOARD_SINCE || 0); });
      var sig = items.length + ":" + (items[0] ? items[0].at : 0);
      if (box.getAttribute("data-sig") === sig) return;
      box.setAttribute("data-sig", sig);
      list.textContent = "";
      box.querySelector(".bcount").textContent = items.length ? items.length + "개" : "아직 글이 없습니다";
      items.forEach(function (it) {
        var li = el("li", "bitem");
        var h = el("div", "bhead"); h.appendChild(el("b", null, it.name)); h.appendChild(el("span", null, timeText(it.at)));
        li.appendChild(h); li.appendChild(el("p", "btext", it.text)); list.appendChild(li);
      });
    }).catch(function () { box.querySelector(".bcount").textContent = "글을 불러오지 못했습니다. '새로 보기'를 누릅니다."; });
  }
  function build(box) {
    if (box.getAttribute("data-on")) return;
    box.setAttribute("data-on", "1");
    if (!URL) { box.style.display = "none"; return; }
    var q = box.getAttribute("data-q") || "";
    box.appendChild(el("p", "btitle", "같이 보기"));
    if (q) box.appendChild(el("p", "bq", q));
    var name = el("input", "in bname"); name.maxLength = 20; name.placeholder = "별명"; name.setAttribute("aria-label", "별명");
    try { name.value = localStorage.getItem("board_name") || ""; } catch (e) {}
    var ta = el("textarea", "in btx"); ta.rows = 3; ta.maxLength = 3000; ta.placeholder = "여기에 씁니다. 길게 써도 됩니다."; ta.setAttribute("aria-label", "글");
    var row = el("div", "brow"), send = el("button", "btn primary", "올리기"), re = el("button", "btn", "새로 보기"), all = el("a", "btn", "전체 보드"), cnt = el("span", "bcount", "");
    send.type = "button"; re.type = "button";
    row.appendChild(name); row.appendChild(send); row.appendChild(re); all.href = "board.html"; all.target = "_blank"; all.rel = "noopener"; row.appendChild(all); row.appendChild(cnt);
    box.appendChild(ta); box.appendChild(row); box.appendChild(el("ul", "blist"));
    re.addEventListener("click", function () { load(box); });
    send.addEventListener("click", function () {
      var n = name.value.trim(), t = ta.value.trim();
      if (!n) { name.focus(); return; }
      if (!t) { ta.focus(); return; }
      try { localStorage.setItem("board_name", n); } catch (e) {}
      send.disabled = true; send.textContent = "올리는 중";
      fetch(URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ topic: "s" + box.getAttribute("data-topic"), name: n, text: t }) })
        .then(function (r) { return r.json(); })
        .then(function (j) { if (j && j.ok) { ta.value = ""; load(box); } else { cnt.textContent = "올리지 못했습니다. 다시 누릅니다."; } })
        .catch(function () { cnt.textContent = "올리지 못했습니다. 다시 누릅니다."; })
        .then(function () { send.disabled = false; send.textContent = "올리기"; });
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
  }, 8000);
  function scan() { var bs = document.querySelectorAll(".board"); for (var i = 0; i < bs.length; i++) build(bs[i]); }
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener("DOMContentLoaded", scan); scan();
})();
