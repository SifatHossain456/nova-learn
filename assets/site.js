/* ═══════════════════════════════════════════════════════════
   nova-learn — shared site behaviour
   Starfield · nav · syntax-highlighted code viewer (line
   numbers + copy) · scroll reveal + count-up · per-lesson
   quizzes · localStorage course progress.
   Works on index.html and every /lesson/* page.
   ═══════════════════════════════════════════════════════════ */
(function () {
"use strict";

var $  = function (s, c) { return (c || document).querySelector(s); };
var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
/* inline code markers: `code` → <code>…</code> */
function fmtRich(s) {
  var parts = String(s).split("`");
  var out = "";
  for (var i = 0; i < parts.length; i++) {
    out += (i % 2 === 1) ? '<code>' + esc(parts[i]) + '</code>' : esc(parts[i]);
  }
  return out;
}
function toast(msg, ok) {
  var el = document.querySelector(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.style.borderColor = ok ? "rgba(52,211,153,.4)" : "rgba(56,189,248,.4)";
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(function () { el.classList.remove("show"); }, 1800);
}

/* ───────── progress store ───────── */
var LS_KEY = "nova-learn:progress:v1";
function loadP() {
  try { return JSON.parse(localStorage.getItem(LS_KEY)) || { done: {}, best: {} }; }
  catch (e) { return { done: {}, best: {} }; }
}
function saveP(p) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(p)); } catch (e) { /* private mode */ }
}
var TOTAL_LESSONS = 3;

/* ───────── starfield ───────── */
var cv = $("#stars");
if (cv) {
  var ctx = cv.getContext("2d"), W = 0, H = 0, pts = [];
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function resizeStars() {
    W = cv.width = window.innerWidth; H = cv.height = window.innerHeight;
    var n = Math.min(150, Math.floor(W * H / 16000));
    pts = [];
    for (var i = 0; i < n; i++) {
      pts.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.3 + .3, a: Math.random(), s: .004 + Math.random() * .012 });
    }
  }
  function frame(t) {
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      var o = .25 + .55 * (0.5 + 0.5 * Math.sin(t * p.s + p.a));
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832);
      ctx.fillStyle = "rgba(190,200,235," + o.toFixed(3) + ")"; ctx.fill();
    }
    if (!reduced) requestAnimationFrame(frame);
  }
  resizeStars();
  if (!reduced) requestAnimationFrame(frame);
  window.addEventListener("resize", resizeStars);
}

/* ───────── nav ───────── */
var nav = $("#nav"), burger = $("#burger"), links = $("#navLinks");
if (nav) window.addEventListener("scroll", function () { nav.classList.toggle("scrolled", window.scrollY > 10); }, { passive: true });
if (burger && links) {
  burger.addEventListener("click", function () {
    var open = links.classList.toggle("open");
    burger.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", open ? "true" : "false");
  });
  $$("#navLinks a").forEach(function (a) {
    a.addEventListener("click", function () {
      links.classList.remove("open"); burger.classList.remove("open");
      if (burger) burger.setAttribute("aria-expanded", "false");
    });
  });
}

/* ───────── Solidity syntax highlighter ───────── */
var TYPES = ["address","bool","uint","uint8","uint16","uint32","uint64","uint128","uint256","int","int256","string","bytes","bytes1","bytes32","mapping"];
var KWS = ["contract","interface","function","returns","return","public","private","internal","external","view","pure","payable","constant","immutable","require","revert","emit","event","modifier","constructor","new","memory","calldata","storage","indexed","true","false","if","else","msg","block","pragma","solidity","struct","enum","is","override","virtual","abstract","receive","unchecked","assembly","try","catch","delete"];
var TOK = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:[^"\\\n]|\\.)*"|0x[0-9a-fA-F]+|\d+(?:\.\d+)?|\b[A-Z][A-Z0-9_]{2,}\b|\b[a-zA-Z_$][\w$]*\b/g;
function tokenizeLine(line) {
  var out = "", last = 0, m, cls;
  TOK.lastIndex = 0;
  while ((m = TOK.exec(line)) !== null) {
    var t = m[0];
    if (m.index > last) out += esc(line.slice(last, m.index));
    if (t.slice(0, 2) === "//" || t.slice(0, 2) === "/*") cls = "tk-c";
    else if (t[0] === "\"") cls = "tk-s";
    else if (/^\d/.test(t) || /^0x/i.test(t)) cls = "tk-n";
    else if (TYPES.indexOf(t) > -1) cls = "tk-t";
    else if (KWS.indexOf(t) > -1) cls = "tk-k";
    else if (t === t.toUpperCase() && t.length > 2) cls = "tk-u";
    else cls = "";
    out += cls ? '<span class="' + cls + '">' + esc(t) + "</span>" : esc(t);
    last = m.index + t.length;
  }
  if (last < line.length) out += esc(line.slice(last));
  return out;
}
function renderCode(el) {
  var srcEl = document.getElementById(el.getAttribute("data-src"));
  if (!srcEl) return;
  var raw = srcEl.textContent.replace(/^\r?\n/, "").replace(/\r?\n?$/, "");
  var lines = raw.split("\n");
  var html = lines.map(function (line, i) {
    return '<span class="cl"><span class="ln">' + (i + 1) + '</span><span class="tx">' +
           (tokenizeLine(line) || " ") + "</span></span>";
  }).join("");
  el.innerHTML = html;
  el.setAttribute("data-raw", raw);
  if (el.parentNode && el.parentNode.parentNode) {
    var tag = el.parentNode.parentNode.querySelector(".code-tag");
    if (tag && tag.getAttribute("data-lines") === null) {
      tag.textContent = "Solidity · " + lines.length + " lines";
      tag.setAttribute("data-lines", "1");
    }
  }
}
$$(".code-body code[data-src]").forEach(renderCode);

/* ───────── copy to clipboard ───────── */
document.addEventListener("click", function (e) {
  var btn = e.target.closest ? e.target.closest(".copy-btn") : null;
  if (!btn) return;
  var src = document.getElementById(btn.getAttribute("data-copy"));
  if (!src) return;
  var text = src.textContent.replace(/^\r?\n/, "").replace(/\r?\n?$/, "");
  function done() {
    var old = btn.innerHTML;
    btn.classList.add("done");
    btn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>Copied';
    setTimeout(function () { btn.classList.remove("done"); btn.innerHTML = old; }, 1700);
    toast("Copied to clipboard", true);
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
  } else fallbackCopy(text, done);
});
function fallbackCopy(text, done) {
  var ta = document.createElement("textarea");
  ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
  document.body.appendChild(ta); ta.select();
  try { document.execCommand("copy"); done(); }
  catch (err) { toast("Copy failed — select the code manually", false); }
  document.body.removeChild(ta);
}

/* ───────── reveal + count-up ───────── */
function countUp(el) {
  var target = parseInt(el.getAttribute("data-count"), 10), t0 = null, dur = 950;
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) { el.textContent = target.toLocaleString("en-US"); return; }
  function step(ts) {
    if (!t0) t0 = ts;
    var p = Math.min((ts - t0) / dur, 1), e = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(target * e).toLocaleString("en-US");
    if (p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}
if ("IntersectionObserver" in window) {
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      en.target.classList.add("vis");
      $$(".count-up", en.target).forEach(countUp);
      io.unobserve(en.target);
    });
  }, { threshold: .15 });
  $$(".rv").forEach(function (el) { io.observe(el); });
} else {
  $$(".rv").forEach(function (el) { el.classList.add("vis"); });
}

/* ───────── course progress UI (landing) ───────── */
var C = 2 * Math.PI * 33.5; /* ring circumference (r=33.5) */
function refreshLanding() {
  var p = loadP();
  var n = 0;
  for (var i = 1; i <= TOTAL_LESSONS; i++) if (p.done[i]) n++;

  var fg = $("#ringFg");
  if (fg) {
    fg.style.strokeDashoffset = String(C * (1 - (TOTAL_LESSONS ? n / TOTAL_LESSONS : 0)));
    var num = $("#ringNum");
    if (num) num.textContent = String(n);
    var pct = $("#ringPct");
    if (pct) pct.textContent = Math.round((TOTAL_LESSONS ? n / TOTAL_LESSONS : 0) * 100) + "%";
    var lbl = $("#ringLabel");
    if (lbl) lbl.textContent = n + " / " + TOTAL_LESSONS + " done";
  }
  $$(".lcard").forEach(function (card) {
    var id = card.getAttribute("data-lesson");
    if (!id) return;
    var st = card.querySelector("[data-status]");
    if (!st) return;
    var done = !!p.done[id], best = p.best[id];
    st.className = "lstat";
    if (done) { st.classList.add("done"); st.textContent = "Completed"; }
    else if (best) { st.classList.add("prog"); st.textContent = "Quiz " + best + "/5"; }
    else { st.classList.add("todo"); st.textContent = "Not started"; }
    card.classList.toggle("done", done);
  });
}
if ($(".lcard") || $("#ringFg")) refreshLanding();
document.addEventListener("nova:progress", refreshLanding);

/* ───────── per-lesson quiz + mark complete ───────── */
var quizDataEl = $("#quiz-data");
var quizRoot = $("#quiz");
if (quizRoot && quizDataEl) {
  var lessonId = quizRoot.getAttribute("data-lesson");
  var quizData = null;
  try { quizData = JSON.parse(quizDataEl.textContent); } catch (e) { quizData = null; }
  if (quizData && lessonId) initQuiz(lessonId, quizData);
}
function initQuiz(id, data) {
  var prog = loadP();
  var answered = {};   /* question index → chosen option index */
  var listEl = $("#qz-items");
  var scoreEl = $("#qz-score");
  var bestEl = $("#qz-best");
  var markBtn = $("#markComplete");
  var resetLink = $("#resetLesson");
  var heroStatus = $("[data-hero-status]");

  function curScore() {
    var s = 0;
    for (var k in answered) if (answered[k] === data[Number(k)].a) s++;
    return s;
  }
  function renderScore() {
    var s = curScore();
    if (scoreEl) scoreEl.innerHTML = "Score <b>" + s + "</b>/" + data.length;
    if (bestEl && prog.best[id]) bestEl.innerHTML = "best <b style='color:#6ee7b7'>" + prog.best[id] + "</b>/" + data.length;
  }
  function allDone() { return Object.keys(answered).length === data.length; }
  function syncMarkBtn() {
    var enabled = allDone() && !prog.done[id];
    if (markBtn) {
      markBtn.disabled = !enabled;
      markBtn.classList.toggle("qz-done", !!prog.done[id]);
      markBtn.innerHTML = prog.done[id]
        ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>Completed'
        : '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>Mark lesson complete';
    }
    if (heroStatus) heroStatus.style.display = prog.done[id] ? "inline-flex" : "none";
    if (resetLink) resetLink.hidden = !prog.done[id];
  }

  /* build question DOM */
  data.forEach(function (q, qi) {
    var item = document.createElement("div");
    item.className = "qz-item";
    item.setAttribute("data-i", String(qi));
    var qEl = document.createElement("p");
    qEl.className = "qz-q";
    qEl.innerHTML = '<span class="no">' + (qi + 1) + "</span><span>" + fmtRich(q.q) + "</span>";
    item.appendChild(qEl);
    var opts = document.createElement("div");
    opts.className = "qz-opts";
    q.opts.forEach(function (opt, oi) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "qz-opt";
      b.setAttribute("data-oi", String(oi));
      b.innerHTML = '<span class="k">' + String.fromCharCode(65 + oi) + "</span><span>" + fmtRich(opt) + "</span>";
      b.addEventListener("click", function () { choose(qi, oi, item, opts); });
      opts.appendChild(b);
    });
    item.appendChild(opts);
    var exp = document.createElement("div");
    exp.className = "qz-exp";
    exp.innerHTML = "<b>Why:</b> " + fmtRich(q.why);
    item.appendChild(exp);
    listEl.appendChild(item);
  });

  function reveal(item, opts) {
    var qi = Number(item.getAttribute("data-i"));
    item.classList.add("answered");
    var chosen = answered[qi];
    $$(".qz-opt", opts).forEach(function (b) {
      b.disabled = true;
      var oi = Number(b.getAttribute("data-oi"));
      if (oi === data[qi].a) b.classList.add(chosen === oi ? "ok" : "showok");
      else if (oi === chosen) b.classList.add("bad");
    });
  }
  function choose(qi, oi, item, opts) {
    if (answered[qi] !== undefined) return;
    answered[qi] = oi;
    reveal(item, opts);
    renderScore();
    var msg = oi === data[qi].a ? "Correct — nice." : "Not quite — see the explanation below.";
    if (oi === data[qi].a && !reducedMotion()) toast("Correct", true);
    if (allDone()) {
      var s = curScore();
      if (!prog.best[id] || s > prog.best[id]) {
        prog.best[id] = s;
        saveP(prog);
        renderScore();
      }
      syncMarkBtn();
      toast(s === data.length ? "Perfect score — you know this contract." : "Quiz complete. Mark the lesson done when ready.", s === data.length);
    }
  }
  function reducedMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  if (markBtn) markBtn.addEventListener("click", function () {
    if (!allDone()) return;
    prog.done[id] = true;
    saveP(prog);
    syncMarkBtn();
    toast("Lesson " + id + " marked complete", true);
    document.dispatchEvent(new CustomEvent("nova:progress"));
  });
  if (resetLink) resetLink.addEventListener("click", function (e) {
    e.preventDefault();
    delete prog.done[id];
    delete prog.best[id];
    saveP(prog);
    answered = {};
    $$(".qz-item", listEl).forEach(function (item) {
      item.classList.remove("answered");
      $$(".qz-opt", item).forEach(function (b) { b.disabled = false; b.className = "qz-opt"; });
    });
    renderScore();
    syncMarkBtn();
    toast("Progress reset for lesson " + id, false);
  });

  /* restore state if lesson was already done */
  if (prog.best[id] && bestEl) bestEl.textContent = "best " + prog.best[id] + "/" + data.length;
  renderScore();
  syncMarkBtn();
}

})();
