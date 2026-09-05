/* ═══════════════════════════════════════════════════════════
   nova-learn — lesson page generator
   Reads the REAL Solidity source from contracts/*.sol and the
   REAL it() titles from test/*.test.js, then writes fully
   static lesson pages to lesson/{1,2,3}/index.html so the
   pages can never drift from the code.

   Usage:
     node scripts/build-lessons.mjs            # full pages (quiz included)
     node scripts/build-lessons.mjs --no-quiz  # lesson pages w/o quiz (P1-A)
     node scripts/build-lessons.mjs --arc      # + Arc testnet deploy callouts (P1-C)
   ═══════════════════════════════════════════════════════════ */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { LESSONS, lessonList, REPO, DEPLOY_MD } from "./lessons-data.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const NO_QUIZ = process.argv.includes("--no-quiz");
const ARC = process.argv.includes("--arc");

/* ───────── helpers ───────── */
function read(p) { return readFileSync(join(ROOT, p), "utf8"); }

function escHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
                  .replace(/"/g, "&quot;");
}
/* inline code markers: `code` → <code>…</code> */
function rich(s) {
  return String(s).split("`").map((part, i) =>
    i % 2 === 1 ? "<code>" + escHtml(part) + "</code>" : escHtml(part)
  ).join("");
}
function stripMarkup(s) { return String(s).replace(/`/g, ""); }

function extractIts(file) {
  const src = read(file);
  const re = /\bit\s*\(\s*(['"`])((?:(?!\1).)*)\1\s*,/gs;
  const titles = [];
  let m;
  while ((m = re.exec(src)) !== null) titles.push(m[2]);
  const d = /\bdescribe\s*\(\s*(['"`])((?:(?!\1).)*)\1/.exec(src);
  return { titles, describe: d ? d[2] : file };
}

const ICONS = {
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  chain: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 12 10 5 10-5"/><path d="m2 17 10 5 10-5"/>',
  cube: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  chart: '<path d="M3 3v18h18"/><path d="m7 15 4-6 4 3 5-8"/>',
  list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  terminal: '<polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/>',
  ext: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>'
};
function ico(name, size, sw) {
  return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 2.2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + "</svg>";
}
function passCheck() {
  return '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
}
const FAVICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%238b5cf6'/%3E%3Cstop offset='1' stop-color='%2322d3ee'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='64' height='64' rx='16' fill='url(%23g)'/%3E%3Ctext x='32' y='43' font-family='Arial,sans-serif' font-size='30' font-weight='800' fill='%23040810' text-anchor='middle'%3E%7B%7D%3C/text%3E%3C/svg%3E";
const FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap" rel="stylesheet">';

/* ───────── hero test terminal ───────── */
function heroTerm(lesson, tests) {
  const shown = tests.titles.slice(0, 3);
  const rest = tests.titles.length - shown.length;
  let body = "";
  shown.forEach((t) => {
    body += '<span class="ind2 ok">✓ ' + escHtml(t) + "</span>";
  });
  if (rest > 0) body += '<span class="ind2 dim">… ' + rest + " more</span>";
  body += '<span class="ind1 pass-line">' + tests.titles.length + " passing</span>";
  return [
    '<div class="term rv vis" role="img" aria-label="Hardhat test output for the lesson contract: all ' + tests.titles.length + ' tests passing">',
    '<div class="term-bar">',
    '<span class="dot dot-r"></span><span class="dot dot-y"></span><span class="dot dot-g"></span>',
    '<span class="term-title">npx hardhat test ' + escHtml(lesson.testFile) + "</span>",
    '<span class="term-badge">✓ ' + tests.titles.length + "/" + tests.titles.length + "</span>",
    "</div>",
    '<div class="term-body">',
    '<span class="prompt">$</span> <span class="in">npx hardhat test ' + escHtml(lesson.testFile) + "</span><span class=\"term-caret\"></span>",
    '<span class="suite">' + escHtml(tests.describe) + "</span>",
    body,
    "</div>",
    "</div>"
  ].join("\n");
}

/* ───────── page template ───────── */
function page(lesson, tests, solText, nLines, opts) {
  const l = lesson;
  const t = tests;
  const testsTotal = t.titles.length;
  const quiz = l.quiz;

  /* test walkthrough items */
  let walkHtml = "";
  t.titles.forEach((title, i) => {
    walkHtml += [
      '<div class="walk-item">',
      '<span class="walk-ic">' + passCheck() + "</span>",
      '<div class="walk-t"><b>' + escHtml('"' + title + '"') + "</b><span>" + rich(l.testNotes[i]) + "</span></div>",
      "</div>"
    ].join("\n");
  });

  /* why-it-matters paragraphs + key-idea cards */
  let whyHtml = "";
  l.why.forEach((p) => { whyHtml += "<p>" + rich(p) + "</p>"; });
  let ideaHtml = "";
  l.ideas.forEach((id) => {
    ideaHtml += [
      '<div class="insight ' + id.cls + '">',
      '<span class="ic">' + ico(id.ic, 13) + "</span>",
      "<span><b>" + rich(id.b) + "</b> " + rich(id.body) + "</span>",
      "</div>"
    ].join("\n");
  });

  /* quiz */
  let quizHtml = "";
  if (quiz && !NO_QUIZ) {
    quizHtml = [
      '<section id="quiz" style="padding-top:40px">',
      '<div class="wrap">',
      '<div class="sec-head rv">',
      '<span class="eyebrow">Quiz</span>',
      '<h2 class="sec">Five questions, straight from the code.</h2>',
      '<p class="sec-sub">Instant feedback on every answer, with an explanation that points at the exact line in the contract above. Your best score and lesson completion are saved locally in this browser.</p>',
      "</div>",
      '<div class="quiz rv" id="quiz" data-lesson="' + l.id + '">',
      '<div class="qz-meta">',
      '<span class="chip">' + quiz.q.length + " questions</span>",
      '<span class="chip">instant feedback</span>',
      '<span class="chip">saved locally</span>',
      "</div>",
      '<div id="qz-items"></div>',
      '<div class="qz-foot">',
      '<div class="qz-score" id="qz-score">Answer all ' + quiz.q.length + " questions to unlock “Mark lesson complete”.</div>",
      '<div class="qz-actions">',
      '<button type="button" class="btn btn-primary" id="markComplete" disabled></button>',
      '<a href="#" class="qz-reset" id="resetLesson" hidden>reset progress</a>',
      "</div>",
      "</div>",
      "</div>",
      '<script type="application/json" id="quiz-data">' + JSON.stringify(quiz.q, null, 1) + "</script>",
      "</div>",
      "</section>"
    ].join("\n");
  }

  /* run it yourself */
  const runHtml = [
    '<section id="run" style="padding-top:40px">',
    '<div class="wrap">',
    '<div class="sec-head rv">',
    '<span class="eyebrow">Run it yourself</span>',
    '<h2 class="sec">' + l.runTitle + "</h2>",
    '<p class="sec-sub">Clone the repo, run the exact suite from the walkthrough above, then break it on purpose and watch the tests catch you.</p>',
    "</div>",
    '<div class="run rv">',
    '<div class="run-head">' + ico("terminal", 14) + " bash — local (Hardhat · Solidity ^0.8.24)</div>",
    '<div class="run-body">',
    '<span class="lbl">Install once</span>',
    '<span class="pr">$</span> <span class="cm">npm install</span>',
    '<span class="lbl">Run this lesson&rsquo;s suite</span>',
    '<span class="pr">$</span> <span class="cm">' + escHtml(l.runCmd) + "</span>",
    '<span class="lbl">Run the whole course suite</span>',
    '<span class="pr">$</span> <span class="cm">npx hardhat test</span> <span class="ok"># ' + (7 + 11 + 7) + " tests, 3 contracts</span>",
    '<span class="note">' + rich(l.runNotes) + "</span>",
    "</div>",
    "</div>",
    "</div>",
    "</section>"
  ].join("\n");

  /* arc deploy callout (checkpoint C) */
  let arcHtml = "";
  if (ARC) {
    let bulletsHtml = '<div class="chip-row" style="display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 16px">';
    l.arc.bullets.forEach((b) => { bulletsHtml += '<span class="chip">' + escHtml(b) + "</span>"; });
    bulletsHtml += "</div>";
    arcHtml = [
      '<section id="deploy" style="padding-top:40px">',
      '<div class="wrap">',
      '<div class="arc rv">',
      '<span class="eyebrow">Deploy on Arc testnet</span>',
      "<h2>" + escHtml(l.deployTitle) + "</h2>",
      "<p>" + rich(l.arc.p) + '<a href="' + DEPLOY_MD + '" target="_blank" rel="noopener" style="color:#7dd3fc">DEPLOY.md</a> for the step-by-step guide.</p>',
      bulletsHtml,
      '<div class="run">',
      '<div class="run-head">' + ico("terminal", 14) + " bash — arc testnet · chainId 5042002</div>",
      '<div class="run-body">',
      '<span class="pr">$</span> <span class="cm">' + escHtml(l.arc.cmd) + "</span>",
      '<span class="note">requires PRIVATE_KEY in .env + a funded testnet wallet (USDC faucet). Arc enforces a 20 gwei maxFeePerGas floor.</span>',
      "</div>",
      "</div>",
      '<div class="btn-row">',
      '<a class="btn btn-green" href="' + DEPLOY_MD + '" target="_blank" rel="noopener">Ship it to Arc → ' + ico("ext", 13) + "</a>",
      '<a class="btn btn-ghost mono" style="font-size:12.5px" href="' + REPO + "/blob/main/" + l.deployScript + '" target="_blank" rel="noopener">' + l.deployScript + "</a>",
      "</div>",
      "</div>",
      "</div>",
      "</section>"
    ].join("\n");
  }

  /* prev / next */
  const list = lessonList();
  const idx = list.findIndex((x) => x.id === l.id);
  const prev = idx > 0 ? list[idx - 1] : null;
  const next = idx < list.length - 1 ? list[idx + 1] : null;
  function pnLink(item, isNext) {
    const href = item
      ? (item.id === l.id ? "../../index.html#lessons" : "../" + item.id + "/index.html")
      : "../../index.html#lessons";
    const label = item ? "Lesson " + item.num : "Course overview";
    const ttl = item ? item.title : "All lessons — back to the course";
    const arrow = isNext ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>' : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>';
    return '<a class="' + (isNext ? "next" : "") + '" href="' + href + '"><span class="lbl">' + (isNext ? "Next — " + label : label + " — prev") + "</span><span class=\"ttl\">" + arrow + " " + escHtml(ttl) + "</span></a>";
  }
  const pnHtml = '<nav class="wrap pn" aria-label="Lesson navigation">' + pnLink(prev, false) + pnLink(next, true) + "</nav>";

  const navLinks = [
    '<li><a href="../../index.html#lessons">Course</a></li>',
    '<li><a href="../../index.html#playground">Playground</a></li>',
    '<li><a href="' + REPO + '" target="_blank" rel="noopener">GitHub ↗</a></li>'
  ];
  if (ARC) {
    navLinks.push('<li class="nav-cta"><a class="btn btn-green" style="padding:8px 15px;font-size:13px" href="' + DEPLOY_MD + '" target="_blank" rel="noopener">Ship to Arc →</a></li>');
  }

  const heroMeta = [
    '<span class="m">' + ico("file", 13) + " " + escHtml(l.solFile) + " · " + nLines + " lines</span>",
    '<span class="m">' + ico("check", 13, 3) + " " + testsTotal + " passing tests</span>",
    '<span class="m">' + ico("chain", 13) + " Solidity ^0.8.24</span>"
  ];
  if (ARC) heroMeta.push('<span class="m">' + ico("layers", 13) + " Arc testnet-ready</span>");

  const heroCtas = [
    '<a class="btn btn-primary" href="#contract">' + ico("code", 15) + " Read the contract</a>",
    '<a class="btn btn-ghost" href="' + REPO + "/blob/main/" + l.testFile + '" target="_blank" rel="noopener">' + ico("book", 15) + " See the tests</a>"
  ];
  if (quiz && !NO_QUIZ) heroCtas.splice(1, 0, '<a class="btn btn-ghost" href="#quiz">Take the quiz</a>');

  return [
    "<!DOCTYPE html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="UTF-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1.0">',
    "<title>Lesson " + l.id + " — " + escHtml(l.title) + " · nova-learn</title>",
    '<meta name="description" content="' + escHtml(stripMarkup(l.concept)) + ". Verbatim contract source from " + escHtml(l.solFile) + ", a walkthrough of its " + testsTotal + " real Hardhat tests, and a code-level quiz." + '">',
    '<meta property="og:title" content="Lesson ' + l.id + ' — ' + escHtml(l.title) + ' · nova-learn">',
    '<meta property="og:description" content="' + escHtml(stripMarkup(l.concept)) + '">',
    '<meta property="og:type" content="article">',
    '<link rel="icon" href="' + FAVICON + '">',
    FONTS,
    '<link rel="stylesheet" href="../assets/site.css">',
    "</head>",
    "<body>",
    '<div class="bg-fx"><div class="orb orb-1"></div><div class="orb orb-2"></div><div class="orb orb-3"></div><div class="orb orb-4"></div></div>',
    '<canvas id="stars" aria-hidden="true"></canvas>',
    '<nav class="nav" id="nav"><div class="wrap nav-in">',
    '<a class="brand" href="../../index.html" aria-label="nova-learn home"><span class="brand-mark">{}</span><span><b>nova</b>-<span>learn</span></span></a>',
    '<ul class="nav-links" id="navLinks">' + navLinks.join("") + "</ul>",
    '<button class="burger" id="burger" aria-label="Toggle menu" aria-expanded="false"><span></span><span></span><span></span></button>',
    "</div></nav>",
    "<main>",
    /* hero */
    '<section class="lesson-hero">',
    '<div class="wrap hero-grid">',
    '<div class="rv vis">',
    '<div class="badge-row" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">',
    '<span class="badge violet"><span class="pulse" style="background:#a78bfa"></span>Lesson ' + l.num + " · Solidity</span>",
    '<span class="pass">' + passCheck() + " " + testsTotal + "/" + testsTotal + " tests</span>",
    '<span class="pass" data-hero-status style="display:none">' + passCheck() + " Completed</span>",
    "</div>",
    "<h1>" + escHtml(l.heroH1a) + "</h1>",
    '<p class="sub">' + rich(l.blurb) + "</p>",
    '<div class="btn-row">' + heroCtas.join("") + "</div>",
    '<div class="hero-meta">' + heroMeta.join("") + "</div>",
    "</div>",
    heroTerm(l, t),
    "</div>",
    "</section>",
    /* why */
    '<section id="why" style="padding-top:24px">',
    '<div class="wrap">',
    '<div class="sec-head rv"><span class="eyebrow">' + l.whyEyebrow + '</span><h2 class="sec">' + l.whyTitle + "</h2><p class=\"sec-sub\">" + l.whySub + "</p></div>",
    '<div class="prose why rv">' + whyHtml + "</div>",
    '<div class="insights">' + ideaHtml + "</div>",
    "</div>",
    "</section>",
    /* contract */
    '<section id="contract" style="padding-top:44px">',
    '<div class="wrap">',
    '<div class="sec-head rv"><span class="eyebrow">' + l.contractEyebrow + '</span><h2 class="sec">' + l.contractTitle + escHtml(l.solFile) + "</h2><p class=\"sec-sub\">" + l.contractSub + "<span class=\"mono\" style=\"color:#a5b4fc\">contracts/" + escHtml(l.solFile) + "</span>. The line numbers below are real — the tests compile and run this exact source.</p></div>",
    '<div class="code-wrap rv">',
    '<div class="code-bar"><span class="file-ico"></span><span class="code-file">contracts/' + escHtml(l.solFile) + '</span><span class="code-tag">Solidity · ' + nLines + " lines</span><button class=\"copy-btn\" data-copy=\"src-" + l.id + '" type="button"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>Copy</button></div>',
    '<div class="code-body"><pre><code data-src="src-' + l.id + '"></code></pre></div>',
    "</div>",
    '<script type="text/plain" id="src-' + l.id + '">' + solText + "</script>",
    "</div>",
    "</section>",
    /* walkthrough */
    '<section id="tests" style="padding-top:44px">',
    '<div class="wrap">',
    '<div class="sec-head rv"><span class="eyebrow">' + l.testsEyebrow + '</span><h2 class="sec">' + l.testsTitleSuffix + "</h2><p class=\"sec-sub\">" + l.testsSub + "<span class=\"mono\" style=\"color:#a5b4fc\">" + escHtml(l.testFile) + "</span>, with a one-line note on what each one pins down.</p></div>",
    '<div class="walk rv">' + walkHtml + "</div>",
    "</div>",
    "</section>",
    quizHtml,
    runHtml,
    arcHtml,
    /* prev/next */
    '<section style="padding:40px 0 8px">' + pnHtml + "</section>",
    "</main>",
    /* footer */
    "<footer>",
    '<div class="wrap foot">',
    '<div class="cr">nova-learn · built by <a href="https://github.com/SifatHossain456" target="_blank" rel="noopener">SifatHossain456</a> · <a href="' + REPO + '" target="_blank" rel="noopener">MIT</a></div>',
    '<div class="foot-links"><span style="display:inline-flex;align-items:center;gap:7px"><span class="pulse" style="width:6px;height:6px"></span> ' + testsTotal + "/" + testsTotal + " tests passing</span>",
    '<a href="' + REPO + '" target="_blank" rel="noopener">GitHub</a>',
    '<a href="' + REPO + "/blob/main/DEPLOY.md\" target=\"_blank\" rel=\"noopener\">DEPLOY.md</a>",
    '<span style="color:var(--ink-3)">Hardhat · Solidity ^0.8.24</span></div>',
    "</div>",
    "</footer>",
    '<noscript><style>.rv{opacity:1;transform:none}</style></noscript>',
    '<script src="../assets/site.js"></script>',
    "</body>",
    "</html>"
  ].join("\n");
}

/* ───────── build all ───────── */
let ok = true;
for (const l of lessonList()) {
  const solText = read(l.sol).replace(/\r\n/g, "\n").replace(/\n$/, "");
  const nLines = solText.split("\n").length;
  const tests = extractIts(l.test);
  if (l.testNotes.length !== tests.titles.length) {
    console.error("[build-lessons] MISMATCH for " + l.solFile + ": " + tests.titles.length + " it() found but " + l.testNotes.length + " testNotes authored.");
    ok = false;
    continue;
  }
  const html = page(l, tests, solText, nLines, { noQuiz: NO_QUIZ, arc: ARC });
  const out = join(ROOT, "lesson", String(l.id), "index.html");
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html, "utf8");
  console.log("[build-lessons] wrote " + out + "  (" + tests.titles.length + " tests, " + nLines + " lines)");
}
if (!ok) process.exit(1);
console.log("[build-lessons] done" + (NO_QUIZ ? " (no-quiz)" : "") + (ARC ? " (arc)" : ""));
