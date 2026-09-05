# Deploy your lesson contracts to Arc testnet

Each lesson contract in this repo ships with a ready-to-run deploy script for
[Arc Network testnet](https://testnet.arcscan.app) — an EVM L2 built around
Circle's USDC. The native gas token is **USDC** (18 decimals) and every
transaction has **instant finality**.

| Lesson | Contract | Deploy script | Constructor args |
| ------ | -------- | ------------- | ---------------- |
| 1 — Linear Bonding Curve | `BondingCurve` | `scripts/deploy-lesson1.js` | `(name, symbol)` |
| 2 — ERC-20 Token Factory | `TokenFactory` | `scripts/deploy-lesson2.js` | `()` — tokens it creates use the 5-arg `LaunchToken(name, symbol, imageUri, description, creator)` constructor via `createToken()` |
| 3 — Constant-Product AMM | `AMM` | `scripts/deploy-lesson3.js` | `(token)` — the script first deploys a fresh `LaunchToken` pair, then the pool |

## 1. Get testnet USDC (the gas token)

Arc testnet pays gas in native USDC — an EOA **must hold USDC**, not "ETH".

1. Open the Circle faucet: **https://faucet.circle.com**
2. Select the **Arc testnet** network (chainId `5042002`).
3. Paste your deployer address and request a drop (it arrives in seconds).

## 2. Set up the repo

```bash
npm install
cp .env.example .env      # then edit .env
```

`.env` needs one line — your deployer key. **Never commit `.env`** (it is
git-ignored). Testnet only — don't reuse a mainnet key:

```bash
PRIVATE_KEY=0x...
```

## 3. Deploy a lesson contract

```bash
# Lesson 1 — BondingCurve (name, symbol)
npx hardhat run scripts/deploy-lesson1.js --network arcTestnet

# Lesson 2 — TokenFactory (no constructor args)
npx hardhat run scripts/deploy-lesson2.js --network arcTestnet

# Lesson 3 — AMM + its pair token
npx hardhat run scripts/deploy-lesson3.js --network arcTestnet
```

Each script prints the deployed address and a ready-to-click ArcScan link, e.g.:

```
✅ BondingCurve deployed
   contract: 0x…
   name:     Nova Learn
   symbol:   NVL
🔗 ArcScan: https://testnet.arcscan.app/address/0x…
```

### Known Arc quirk: the 20 gwei fee floor

Arc testnet rejects transactions whose `maxFeePerGas` is below **20 gwei**.
The deploy scripts already send EIP-1559 fee fields of
`maxFeePerGas = 20 gwei` / `maxPriorityFeePerGas = 1 gwei`, so they work
out of the box. If you write your own transactions, remember:

```js
{
  maxFeePerGas: ethers.parseUnits("20", "gwei"),
  maxPriorityFeePerGas: ethers.parseUnits("1", "gwei"),
}
```

## 4. Verify on ArcScan

ArcScan is the testnet explorer (the EVM equivalent of Etherscan):

1. Open the printed `https://testnet.arcscan.app/address/<your-contract>` link.
2. Check the **Contract** tab — the compiled ABI and bytecode are shown.
3. Read-only calls (e.g. `name()`, `BASE_PRICE()`, `totalSupply()`) can be
   executed straight from the explorer's **Read Contract** panel.

> Source-code verification UI is not yet available on the Arc testnet
> explorer; keep your `contracts/` folder in the repo as the canonical source
> of truth (each lesson page embeds it verbatim).

## 5. Interact

- **Lesson 1** — buy tokens by sending USDC (`buy(amount)` with `value`),
  sell back with `sell(amount)`.
- **Lesson 2** — call `createToken("Name", "SYM", "ipfs://…", "desc")` with
  `value: 0.001 ether`; the new token address is emitted in `TokenCreated`.
- **Lesson 3** — `approve` the pool, then `addLiquidity(tokenAmount)` with
  ETH to become the first LP, or `swapETHForToken(0)` to trade.

## Troubleshooting

| Error | Fix |
| ----- | --- |
| `PRIVATE_KEY missing` | Copy `.env.example` → `.env` and set your key (step 2). |
| `insufficient funds` | The deployer has no USDC — run the [faucet](https://faucet.circle.com) first. Gas is paid in USDC. |
| `max fee per gas less than block base fee` | Raise `maxFeePerGas` in the script above 20 gwei (or past the current base fee). |
| `nonce too low` | You sent a tx from the same key on another network — Arc uses its own nonce space; just retry. |
| Timeout / `ETIMEDOUT` | Arc finalises instantly but the public RPC can be slow; retry the command. |

Everything in this guide deploys to a public testnet — the real "mainnet" Arc
network is managed by Circle and not used by this course.
