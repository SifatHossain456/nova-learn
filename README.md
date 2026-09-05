# nova-learn — Solidity Skill Building

Three focused Solidity lessons that build toward a full token launch platform. Each lesson is a standalone contract with a full test suite.

## Lessons

### Lesson 1 — Linear Bonding Curve (`7 tests`)

**Concept:** Price rises automatically as supply grows. Contract IS the market — no buyers/sellers needed.

```solidity
price(supply) = BASE_PRICE + SLOPE × supply
```

Cost to buy n tokens: quadratic integral under the price curve.
Selling returns the same ETH (linear curve has no spread).

**Key insight:** Early buyers get cheaper prices. Later buyers subsidize them.

---

### Lesson 2 — ERC-20 Token Factory (`11 tests`)

**Concept:** One factory contract deploys many token contracts — this is how pump.fun works.

```solidity
// Key line — deploys a contract from within a contract
LaunchToken token = new LaunchToken(
    name,
    symbol,
    imageUri,
    description,
    msg.sender
);
```

Features: creation fee, creator tracking, paginated listing, owner withdraw.

**Key insight:** `new ContractName(args)` deploys a real on-chain contract in one line.

---

### Lesson 3 — AMM x×y=k (`7 tests`)

**Concept:** Constant-product automated market maker — the math behind Uniswap.

```
tokenReserve × ethReserve = k  (always constant)

tokensOut = resToken - k / (resETH + ethIn × 0.997)
```

Features: add/remove liquidity, LP shares, 0.3% fee, slippage protection.

**Key insight:** Buying increases price. Larger trades = more slippage. Fee stays in the pool (grows k).

---

## Results

```
Lesson 1 — Bonding Curve:   7/7 tests passing
Lesson 2 — Token Factory:  11/11 tests passing
Lesson 3 — AMM (x×y=k):    7/7 tests passing
─────────────────────────────────────────────
Total:                      25/25 passing ✅
```

## Running Tests

```bash
npm install
npm test                       # runs all 25 tests
npx hardhat test               # all 25 tests
npx hardhat test test/Lesson1_BondingCurve.test.js   # lesson 1 only
npx hardhat test test/Lesson2_TokenFactory.test.js   # lesson 2 only
npx hardhat test test/Lesson3_AMM.test.js            # lesson 3 only
```

## What's Next

These three patterns combine into [NovaLaunch](https://github.com/SifatHossain456/nova-launch) — a full token launch platform (pump.fun style) built on Arc Network.

## License

MIT
