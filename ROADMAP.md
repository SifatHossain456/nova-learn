# nova-learn — Roadmap

nova-learn is a hands-on Solidity course that doubles as a real, deployable
codebase: each lesson is a standalone contract in `contracts/`, covered by a
passing Hardhat suite, and presented on its own lesson page.

Legend: ✅ shipped · 🚧 in progress · ⬜ planned

## Phase 1 — Course site + Arc deploys ✅

- [x] Lesson pages with a **verbatim contract viewer** (source injected from
      `contracts/*.sol` by `scripts/build-lessons.mjs` so it can never drift),
      line numbers, syntax highlighting and copy button.
- [x] **Test walkthroughs** — the real `it()` titles pulled from each test
      file, each with a one-line code reference.
- [x] **Per-lesson quizzes** (5 questions, instant feedback, explanations that
      cite contract lines) with best score + completion stored in `localStorage`
      and a progress ring on the landing page.
- [x] **Arc Network testnet deploy kit** — `arcTestnet` network config
      (chainId 5042002), `scripts/deploy-lesson{1,2,3}.js`, and a full guide in
      `DEPLOY.md` (USDC faucet → `.env` → deploy → ArcScan).

## Phase 2 — Lesson 4: Graduation & liquidity migration 🚧

The capstone that ties the three patterns into the real NovaLaunch flow:

- [ ] `Lesson4_Graduation.sol`: bonding-curve token reaches its funding cap,
      then **graduates** — liquidity is migrated to a constant-product AMM.
- [ ] Full test suite: cap reached → pool seeded at the curve price → curve
      disabled → early holders can swap through the new pool.
- [ ] Lesson page + quiz in the same style, updating the 3/3 course to 4/4.

## Phase 3 — Live Arc widget + gas report

- [ ] **Live Arc widget** on lesson pages: read-only calls against the deployed
      testnet contracts (price, reserves, supply) via `arcTestnet` RPC.
- [ ] **Gas report table** from `hardhat-gas-reporter`: deploy + interaction
      costs per function, published on the landing page and in the README.

## Phase 4 — Search, ELI5 mode, theme

- [ ] Client-side **search** across contracts, tests and explanations.
- [ ] **ELI5 toggle** per lesson: plain-language recap layered over the
      code-level walkthrough.
- [ ] Light **theme** alongside the current dark developer theme
      (respects `prefers-color-scheme`).

## Phase 5 — A11y, SEO, structured data

- [ ] Accessibility pass: full keyboard navigation, focus management for the
      quiz, contrast audit, screen-reader labels for code viewer + ring.
- [ ] SEO: per-page canonical URLs, sitemap, richer meta.
- [ ] **JSON-LD Course** structured data so lessons surface as a real course in
      search engines.

## Not adding

nova-learn is a focused, static, on-chain course. Deliberately out of scope:

- ❌ **Accounts / auth / leaderboards** — progress stays in the learner's
  browser via `localStorage`.
- ❌ **Paid tiers / payments** — all content is free and open (MIT).
- ❌ **Video hosting** — text + code + interactive math is the format.
- ❌ **Unrelated topics** — the curriculum stops at the DeFi launch stack:
  bonding curves → token factories → AMMs → graduation.
