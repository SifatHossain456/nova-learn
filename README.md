# nova-learn — Learn DeFi by building it

A hands-on Solidity course where every lesson is a **real, deployable
contract** with a passing Hardhat test suite — and its own full lesson page:
verbatim source with line numbers, a walkthrough of the actual tests, a
code-level quiz, and an Arc Network deploy script.

Static site (`index.html` + `lesson/1..3`), Vercel-ready, zero backend.

## Course map

| # | Lesson | Page | Contract | Tests | Quiz |
| - | ------ | ---- | -------- | ----- | ---- |
| 1 | Linear Bonding Curve — `price = BASE + SLOPE × supply` | [lesson/1](lesson/1/index.html) | [Lesson1_BondingCurve.sol](contracts/Lesson1_BondingCurve.sol) | 7 | 5 questions |
| 2 | ERC-20 Token Factory — deploy tokens from a contract | [lesson/2](lesson/2/index.html) | [Lesson2_TokenFactory.sol](contracts/Lesson2_TokenFactory.sol) | 11 | 5 questions |
| 3 | Constant-Product AMM — `x × y = k` | [lesson/3](lesson/3/index.html) | [Lesson3_AMM.sol](contracts/Lesson3_AMM.sol) | 7 | 5 questions |

Finish the quiz on each lesson page, mark it complete, and the landing page
shows your progress (0/3 → 3/3).

**Concepts covered:** the contract as market maker (bonding curve) →
programmatic contract deployment + access control (factory) → liquidity pools,
LP shares, fees and slippage (AMM).

## Repository layout

```
assets/site.css, site.js   shared design system + quiz/progress engine
index.html                 landing page (course map, playground calculators)
lesson/{1,2,3}/index.html  lesson pages — GENERATED, see scripts/
contracts/*.sol            the three lesson contracts (source of truth)
test/*.test.js             25 tests (7 + 11 + 7)
scripts/build-lessons.mjs  injects verbatim contract source + real it() titles
                          into the lesson pages (npm run build:lessons)
scripts/deploy-lesson*.js  Arc testnet deploy scripts
DEPLOY.md                  deploy guide (faucet → .env → ArcScan)
ROADMAP.md                 course roadmap (Phases 1–5 + “not adding”)
```

The lesson pages are generated so the on-page code and test walkthroughs can
**never drift** from the repo:

```bash
npm run build:lessons            # rebuild lesson/1..3 from contracts/ + test/
npm run build:lessons -- --no-quiz   # pages without the quiz section
npm run build:lessons -- --arc       # pages with the “Ship to Arc” callouts
```

## Tests

```bash
npm install
npx hardhat test               # all 25 tests
npx hardhat test test/Lesson1_BondingCurve.test.js   # lesson 1 only
npx hardhat test test/Lesson2_TokenFactory.test.js   # lesson 2 only
npx hardhat test test/Lesson3_AMM.test.js            # lesson 3 only
```

```
Lesson 1 — Bonding Curve:   7/7 tests passing
Lesson 2 — Token Factory:  11/11 tests passing
Lesson 3 — AMM (x×y=k):     7/7 tests passing
─────────────────────────────────────────────
Total:                      25/25 passing
```

## Deploy to Arc testnet

Every contract can be shipped to Arc Network testnet (chainId `5042002`,
gas token = native **USDC**, instant finality) with one command:

```bash
cp .env.example .env          # add PRIVATE_KEY=0x…
npx hardhat run scripts/deploy-lesson1.js --network arcTestnet   # BondingCurve
npx hardhat run scripts/deploy-lesson2.js --network arcTestnet   # TokenFactory
npx hardhat run scripts/deploy-lesson3.js --network arcTestnet   # AMM + pair token
```

Each script prints the deployed address + an ArcScan link. Get testnet USDC
from the [Circle faucet](https://faucet.circle.com) first, and remember Arc's
`maxFeePerGas >= 20 gwei` floor (the scripts set it for you).

Full guide → **[DEPLOY.md](DEPLOY.md)** · future work → **[ROADMAP.md](ROADMAP.md)**

## What's next

These three patterns combine into [NovaLaunch](https://github.com/SifatHossain456/nova-launch) —
a full pump.fun-style token launch platform built on Arc Network.

## License

MIT
