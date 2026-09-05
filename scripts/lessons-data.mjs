/* ═══════════════════════════════════════════════════════════
   nova-learn — editorial lesson content for scripts/build-lessons.mjs
   Contract source and test titles are injected from the real
   files at build time; this file holds the human-written layer
   (concept, why-it-matters, walkthrough notes, quizzes, Arc CTA).
   Backticks inside strings mark inline <code> spans.
   ═══════════════════════════════════════════════════════════ */

export const REPO = "https://github.com/SifatHossain456/nova-learn";
export const DEPLOY_MD = REPO + "/blob/main/DEPLOY.md";
export const ARCSWAP = "https://testnet.arcscan.app";

export const LESSONS = {
  1: {
    num: "01",
    id: 1,
    title: "Linear Bonding Curve",
    contractName: "BondingCurve",
    sol: "contracts/Lesson1_BondingCurve.sol",
    solFile: "Lesson1_BondingCurve.sol",
    test: "test/Lesson1_BondingCurve.test.js",
    testFile: "Lesson1_BondingCurve.test.js",
    deployScript: "scripts/deploy-lesson1.js",
    deployTitle: "Deploy your BondingCurve to Arc testnet",
    concept: "price = BASE + SLOPE × supply — the contract IS the market",
    blurb: "One contract holds the ETH, prints the tokens, and sets every price from a straight line: `priceAt() = BASE_PRICE + SLOPE × supply`. No order book, no market maker — the math *is* the market.",
    heroH1a: "Linear Bonding Curve",
    whyEyebrow: "Why this matters",
    whyTitle: "The curve is the market.",
    whySub: "Everything a bonding-curve launch does — pricing, buying, selling — falls out of one public formula. Read it here, in the exact code the tests run.",
    contractEyebrow: "The contract",
    contractTitle: "Read every line of ",
    contractSub: "Verbatim source from ",
    testsEyebrow: "Test walkthrough",
    testsTitleSuffix: "What the 7 tests actually check.",
    testsSub: "Each line below is a real `it(\"...\")` title from ",
    runTitle: "Run it yourself.",
    why: [
      "A bonding curve turns a single smart contract into a complete marketplace. `BondingCurve` keeps a reserve of ETH (the contract balance, readable via `reserve()`), a `totalSupply` counter, and a `balanceOf` ledger. Call `buy(amount)` and the contract computes the exact cost from the curve, credits your balance, and keeps your ETH; call `sell(amount)` and it burns your tokens and pays you from the reserve. Liquidity can never vanish — there is always a buyer at the end of the curve: the contract itself.",
      "The formula is deliberately simple: `priceAt(supply) = BASE_PRICE + SLOPE × supply`, with `BASE_PRICE = 0.001 ether` and `SLOPE = 0.0001 ether`. Every token is a little more expensive than the last, so a batch of `n` tokens costs the area under the line — the quadratic in `getBuyCost()` (line 58). That one formula drives the whole incentive design: the first buyers take the most risk and pay the least; later buyers pay a premium; and selling follows the same curve in reverse via `getSellReturn()` (lines 63–67), which is why the suite's “sell refund equals buy cost” test passes — a linear curve has zero spread.",
      "This is the engine behind pump.fun-style launchers: a token can be issued and traded instantly with no external exchange, and its price is public, verifiable math. The two `require()` guards in `buy()` and `sell()` — a positive amount, and ETH that covers the cost — are the whole market rulebook. In Lesson 3 you will meet the alternative design: an AMM where price emerges from reserves instead of from a formula."
    ],
    ideas: [
      { cls: "", ic: "bolt", b: "No order book.", body: "`priceAt() = BASE_PRICE + SLOPE × supply` — every price is one public formula (lines 46–48)." },
      { cls: "green", ic: "chart", b: "Cost is the integral.", body: "Buying `n` tokens sums the prices `supply … supply+n−1` — quadratic in `n`, computed in wei by `getBuyCost()` (line 58)." },
      { cls: "cyan", ic: "clock", b: "No spread.", body: "`getSellReturn()` mirrors the buy math, so sellers get back exactly what the curve charged (lines 63–67)." }
    ],
    testNotes: [
      "`priceAt(0)` must equal `BASE_PRICE` — the very first token costs exactly 0.001 ETH (line 47).",
      "`priceAt(100) > priceAt(0)`: a non-zero `SLOPE` guarantees later tokens cost more (line 30).",
      "With `n = 1` the quadratic in `getBuyCost()` collapses to `BASE_PRICE` (line 58).",
      "After `buy(10, { value: cost })` the buyer's `balanceOf` and the contract's `totalSupply` both rise by 10 (lines 79–80).",
      "Sending `cost − 1` wei trips `require(msg.value >= cost, \"insufficient ETH\")` before any state changes (line 77).",
      "`currentPrice()` reads `priceAt(totalSupply)`, so buying 100 tokens pushes the next-token price up (lines 110–112).",
      "`getSellReturn(100)` returns exactly what `getBuyCost(100)` charged — the symmetric formula, zero spread (lines 63–67)."
    ],
    runCmd: "npx hardhat test test/Lesson1_BondingCurve.test.js",
    runNotes: "Try it: open the test file and change the 100-token buy to 1,000 — the “sell refund equals buy cost” test still passes because buy and sell stay symmetric. Then change `SLOPE` in the contract and watch the price tests react.",
    arc: {
      cmd: "npx hardhat run scripts/deploy-lesson1.js --network arcTestnet",
      p: "Deploy your very own `BondingCurve` — constructor args are just `name` and `symbol` — to Arc Network testnet, where the gas token is native USDC and every transaction finalises instantly. See ",
      bullets: ["Get testnet USDC from the Circle faucet", "Copy `PRIVATE_KEY` into `.env`", "Run the one-line deploy script", "Open the printed address on ArcScan"]
    },
    quiz: {
      kicker: "5 questions · instant feedback",
      q: [
        { q: "What is the price of the first token anyone buys (when `totalSupply` is 0)?", opts: ["0.0001 ETH", "0.001 ETH", "0.01 ETH", "0.1 ETH"], a: 1, why: "`priceAt(0) = BASE_PRICE + SLOPE × 0 = 0.001 ether` (Lesson1_BondingCurve.sol, line 29 and line 47). The passing test “price at supply=0 equals BASE_PRICE” pins it down." },
        { q: "Alice buys 100 tokens while `totalSupply` is 0. What does `getBuyCost(100)` return?", opts: ["0.1 ETH — just 100 × 0.001", "0.011 ETH — the last token's price", "About 0.595 ETH — the area under the curve from token 0 to token 99", "It reverts: no price exists yet"], a: 2, why: "The cost is the sum of prices `supply … supply+99`, i.e. the quadratic `amount × BASE + SLOPE × amount × (2×supply + amount − 1) / 2` — roughly 0.595 ETH, not 100 × the first price (line 58)." },
        { q: "Alice calls `buy(10)` but sends 1 wei less than `getBuyCost(10)`. What happens?", opts: ["The call succeeds and the 1 wei is waived", "It reverts with \"insufficient ETH\"", "She gets 9 tokens instead of 10", "The excess is refunded"], a: 1, why: "`buy()` first checks `require(msg.value >= cost, \"insufficient ETH\")` (line 77); the test “reverts when insufficient ETH sent” sends exactly `cost − 1` wei to prove it." },
        { q: "After Alice buys 100 tokens, Bob buys 1 token. How does Bob's price compare to Alice's first-token price?", opts: ["Lower — supply went down", "Exactly the same", "Higher — the curve rises with supply", "Zero — the curve is exhausted"], a: 2, why: "`priceAt(supply)` grows by `SLOPE` per token sold, so the 101st token is priced above the first (lines 46–48 and 30). Test: “price is higher after buying”." },
        { q: "Which statement is true about selling tokens back to this linear bonding curve?", opts: ["Sellers get back less than they paid because of a 0.3% fee", "The refund exactly equals the buy cost — the curve has no spread", "Only the contract creator may sell", "Selling is impossible once `totalSupply` reaches 1000"], a: 1, why: "`getSellReturn()` mirrors `getBuyCost()` (lines 63–67), and the test “sell refund equals buy cost for linear curve” asserts the round trip is free. Fees belong to the Lesson 3 AMM, not here." }
      ]
    }
  },

  2: {
    num: "02",
    id: 2,
    title: "ERC-20 Token Factory",
    contractName: "TokenFactory",
    sol: "contracts/Lesson2_TokenFactory.sol",
    solFile: "Lesson2_TokenFactory.sol",
    test: "test/Lesson2_TokenFactory.test.js",
    testFile: "Lesson2_TokenFactory.test.js",
    deployScript: "scripts/deploy-lesson2.js",
    deployTitle: "Deploy your TokenFactory to Arc testnet",
    concept: "one factory deploys thousands of independent tokens — the pump.fun pattern",
    blurb: "A single `TokenFactory` mints whole ERC-20 contracts on demand. Users pay a `creationFee`, the factory runs `new LaunchToken(...)` — one line that deploys a real, independent token — then tracks it in a public registry.",
    heroH1a: "ERC-20 Token Factory",
    whyEyebrow: "Why this matters",
    whyTitle: "One factory, unlimited tokens.",
    whySub: "The factory pattern is how pump.fun-style platforms launch thousands of tokens from one address. See the exact code that deploys a contract from inside a contract.",
    contractEyebrow: "The contract",
    contractTitle: "Read every line of ",
    contractSub: "Verbatim source from ",
    testsEyebrow: "Test walkthrough",
    testsTitleSuffix: "What the 11 tests actually check.",
    testsSub: "Each line below is a real `it(\"...\")` title from ",
    runTitle: "Run it yourself.",
    why: [
      "Contracts can deploy contracts. The heart of `TokenFactory` is one line inside `createToken()`: `new LaunchToken(name, symbol, imageUri, description, msg.sender)` (lines 157–163). Every call spins up a brand-new ERC-20 with its own address and its own storage — its `name`, `symbol`, `imageUri`, `description`, `creator` and `factory` are all set in that token's constructor (lines 48–62). That is exactly how one factory address can issue thousands of independent tokens.",
      "The factory keeps control with access control, not trust. Every `LaunchToken` gates `mint()` and `burn()` behind `onlyFactory`, so nobody — not even the token's own creator — can inflate the supply after launch; the factory remains the sole issuer (lines 43–46 and 92–96). The registry (`allTokens`, `tokensByCreator`, `isOurToken`) makes every deployment discoverable, and `getTokens(offset, limit)` paginates the list so reads stay cheap as the array grows (lines 189–200).",
      "It is also a business model. `createToken()` requires `msg.value >= creationFee` (0.001 ether, line 152) and refunds any overpayment (lines 172–175); fees accumulate in the factory balance and only the `owner` can `setCreationFee()` or `withdraw()` (lines 204–210). Eleven tests pin each rule down — including “reverts if fee not paid” and “non-owner cannot change fee”."
    ],
    ideas: [
      { cls: "", ic: "cube", b: "Deploy from inside a contract.", body: "`new LaunchToken(...)` is one on-chain deployment; the constructor stores creator, factory and metadata (lines 48–62)." },
      { cls: "green", ic: "lock", b: "Factory-controlled supply.", body: "`mint()` and `burn()` are gated by `onlyFactory` — a token creator can never inflate their own supply (lines 92–96)." },
      { cls: "cyan", ic: "list", b: "Fee + registry.", body: "`creationFee = 0.001 ether`, `onlyOwner` `withdraw()`, and paginated `getTokens()` tracking (lines 113, 189–200, 204–210)." }
    ],
    testNotes: [
      "`constructor()` records `msg.sender` as `owner` (line 139).",
      "`totalTokens()` returns `allTokens.length`, which is 0 before the first creation (lines 180–182).",
      "Paying `creationFee` deploys a token and emits `TokenCreated` with `creator = alice` (lines 157–170).",
      "Two paid `createToken` calls push two addresses onto `allTokens` (line 167).",
      "`tokensByCreator[creator]` keeps per-creator arrays — Alice ends with 2 entries, Bob with 1 (lines 184–186).",
      "`isOurToken[tokenAddr] = true` is written right after deployment (line 168).",
      "With `value: 0` the first check fails: `require(msg.value >= creationFee, \"pay creation fee\")` (line 152).",
      "`LaunchToken`'s constructor stores `name`, `symbol`, `creator` and the deploying factory's address (lines 48–62).",
      "`setCreationFee()` is `onlyOwner`, so the owner can change the fee (lines 204–206).",
      "A non-owner calling `setCreationFee()` reverts with \"only owner\" (modifier at lines 133–136).",
      "Two creations leave `2 × fee` in the factory balance; `withdraw()` moves it to the owner (lines 208–210)."
    ],
    runCmd: "npx hardhat test test/Lesson2_TokenFactory.test.js",
    runNotes: "Try it: create a token from a second signer and watch `tokensByCreator` split correctly, or drop the `value` to `0` and see the exact revert reason. Then read `createToken()` again — the refund branch only fires when you overpay.",
    arc: {
      cmd: "npx hardhat run scripts/deploy-lesson2.js --network arcTestnet",
      p: "Deploy your `TokenFactory` — its constructor takes no arguments. On Arc testnet the gas token is native USDC, and every deployment finalises instantly. See ",
      bullets: ["Get testnet USDC from the Circle faucet", "Copy `PRIVATE_KEY` into `.env`", "Run the deploy script for the factory", "Open the printed address on ArcScan"]
    },
    quiz: {
      kicker: "5 questions · instant feedback",
      q: [
        { q: "Who can call `mint()` on a token that the factory deployed?", opts: ["Anyone with the token's address", "Only the factory — the `onlyFactory` modifier", "The token's creator", "The factory's owner"], a: 1, why: "`mint()` is decorated with `onlyFactory`, which requires `msg.sender == factory` (Lesson2_TokenFactory.sol, lines 43–46 and 92–96). Even the creator cannot inflate supply." },
        { q: "Alice calls `createToken(\"A\", \"AA\", \"\", \"\", { value: 0 })`. What happens?", opts: ["It succeeds and deploys a token", "It reverts with \"pay creation fee\"", "It deploys a token but skips the registry", "It refunds 0.001 ether to Alice"], a: 1, why: "`createToken()` starts with `require(msg.value >= creationFee, \"pay creation fee\")` — sending zero fails before anything is deployed (line 152). Test: “reverts if fee not paid”." },
        { q: "When the factory deploys a token, who is stored as the token's `creator`?", opts: ["The factory's address", "The owner of the factory", "The caller of `createToken` — `msg.sender`", "Nobody; it stays `address(0)`"], a: 2, why: "`new LaunchToken(..., msg.sender)` passes the caller into the constructor, which stores it as `creator` (lines 157–163 and 59)." },
        { q: "Bob is not the factory owner. Bob calls `setCreationFee(0)`. What happens?", opts: ["The fee drops to 0 for everyone", "The transaction reverts with \"only owner\"", "Only Bob's future tokens are affected", "It succeeds — fees are public data"], a: 1, why: "`setCreationFee()` is guarded by `onlyOwner`, and `msg.sender != owner`, so the call reverts (lines 133–136 and 204–206). Test: “non-owner cannot change fee”." },
        { q: "Where do creation fees accumulate, and who can take them out?", opts: ["Inside each newly deployed token", "In the factory's balance; only the owner via `withdraw()`", "They are paid to the token creator instantly", "They are burned permanently"], a: 1, why: "The fee stays in the `TokenFactory` (only the excess is refunded, lines 172–175) and `withdraw()` is `onlyOwner` (lines 208–210). Test: “factory collects creation fees and owner can withdraw”." }
      ]
    }
  },

  3: {
    num: "03",
    id: 3,
    title: "Constant-Product AMM — x × y = k",
    contractName: "AMM",
    sol: "contracts/Lesson3_AMM.sol",
    solFile: "Lesson3_AMM.sol",
    test: "test/Lesson3_AMM.test.js",
    testFile: "Lesson3_AMM.test.js",
    deployScript: "scripts/deploy-lesson3.js",
    deployTitle: "Deploy your AMM to Arc testnet",
    concept: "the Uniswap-V2-style pool: price emerges from reserves",
    blurb: "Two reserves — ETH and a token — always multiply to `k`. Send ETH in, receive tokens out, and the price moves against you; the 0.3% fee stays in the pool. Price is not a formula here: it emerges from the reserves.",
    heroH1a: "Constant-Product AMM",
    whyEyebrow: "Why this matters",
    whyTitle: "Price emerges from reserves.",
    whySub: "The invariant that powers Uniswap V2, SushiSwap and most DEXs — constant product `x × y = k`, with the fee staying in the pool. Read it in the exact code the tests run.",
    contractEyebrow: "The contract",
    contractTitle: "Read every line of ",
    contractSub: "Verbatim source from ",
    testsEyebrow: "Test walkthrough",
    testsTitleSuffix: "What the 7 tests actually check.",
    testsSub: "Each line below is a real `it(\"...\")` title from ",
    runTitle: "Run it yourself.",
    why: [
      "An AMM replaces the order book with a pool and a single invariant: `ethReserve × tokenReserve = k`. When you call `swapETHForToken()`, the contract applies the 0.3% fee (`FEE_BPS = 30`, so only 99.7% of your ETH counts toward the product), recomputes the reserves, and hands you the tokens the invariant releases — `tokensOut = tokenReserve − k / (ethReserve + ethIn × 0.997)` (lines 63–70). The pool always has a quote, but unlike the bonding curve there is no price *formula*: `spotPrice()` just reports the ratio of whatever is in the pool (lines 83–86).",
      "Trades move the market, and big trades move it a lot. Buying raises the ETH reserve and shrinks the token reserve, so the next token costs more — that is price impact, and it grows with trade size (the test “larger buys have more price impact” proves 5 ETH returns less than 50× a 0.1 ETH swap). The fee compounds in the LPs' favour: it stays inside the reserves, so `k` drifts upward after every swap. The pool pays its liquidity providers from the trades it matches.",
      "Liquidity is a position, not a donation. The first LP sets the ratio and receives shares equal to the ETH they deposited (the bootstrap branch, lines 95–99). Later LPs must add both assets in the same ratio or the pool reverts with \"token ratio mismatch\" (line 103), which stops imbalanced liquidity from being dumped. Burning shares in `removeLiquidity()` pays out a proportional slice of both reserves (lines 120–136), and `minTokensOut` / `minEthOut` convert a harmful price move into a clean revert instead of a bad fill (lines 140–150)."
    ],
    ideas: [
      { cls: "", ic: "layers", b: "Constant product.", body: "`k = ethReserve × tokenReserve` — swaps slide along the hyperbola; the invariant, not an oracle, sets price (lines 65–69)." },
      { cls: "green", ic: "chart", b: "Fee stays in the pool.", body: "Only 99.7% of the input moves the product, so `k` grows — the suite asserts `kAfter ≥ kBefore` (lines 46, 65)." },
      { cls: "cyan", ic: "shield", b: "Slippage guard.", body: "`require(tokensOut >= minTokensOut, \"slippage exceeded\")` protects traders from bad fills (line 143)." }
    ],
    testNotes: [
      "Bootstrap `addLiquidity(10000 tokens, { value: 10 ETH })` sets both reserves; `spotPrice()` reports 0.001 ETH/token (lines 95–99, 83–86).",
      "After a 1 ETH buy, `ethReserve × tokenReserve` is ≥ its old value — the retained fee grows `k` (lines 65–69).",
      "A 2 ETH buy shifts the reserves, so `spotPrice()` is higher afterwards (lines 140–150).",
      "`getTokensForEth(5 ETH) / getTokensForEth(0.1 ETH) < 50` — price impact bites harder on bigger trades (lines 63–70).",
      "Buying then selling the same tokens crosses the 0.3% fee twice plus price impact, so the trader ends with less ETH (lines 65, 75).",
      "`removeLiquidity(shares)` returns the holder's proportional ETH + tokens; removing everything empties the pool (lines 120–136).",
      "Asking for almost the whole token reserve as `minTokensOut` reverts with \"slippage exceeded\" (line 143)."
    ],
    runCmd: "npx hardhat test test/Lesson3_AMM.test.js",
    runNotes: "Try it: swap 0.1 ETH and then 5 ETH through `getTokensForEth` and compare outputs — that's price impact made visible. Then call `swapETHForToken` with `minTokensOut` above the pool's reserve and watch the slippage guard revert.",
    arc: {
      cmd: "npx hardhat run scripts/deploy-lesson3.js --network arcTestnet",
      p: "Deploy your `AMM` — the script first deploys a fresh ERC-20 pair token, then the pool contract pointed at it. On Arc testnet the gas token is native USDC and transactions finalise instantly. See ",
      bullets: ["Get testnet USDC from the Circle faucet", "Copy `PRIVATE_KEY` into `.env`", "Run the deploy script — it prints both the token and the pool", "Open the printed addresses on ArcScan"]
    },
    quiz: {
      kicker: "5 questions · instant feedback",
      q: [
        { q: "In the tested pool (10 ETH + 10,000 tokens), a trader sends a huge `ethIn` — say 100 ETH — to `swapETHForToken`. What happens?", opts: ["They receive far more than the 10,000-token reserve", "They receive at most ~10,000 tokens, with brutal price impact", "The swap reverts with \"pool empty\"", "They receive exactly 10× what a 10 ETH swap returns"], a: 1, why: "`tokensOut = tokenReserve − k / (ethReserve + ethIn × 0.997)` approaches but never exceeds `tokenReserve`, so the pool cannot be drained in one swap — the price simply skyrockets (Lesson3_AMM.sol, lines 63–70)." },
        { q: "After any swap on this AMM, `k = ethReserve × tokenReserve` is:", opts: ["Always exactly equal to what it was before", "Usually ≥ what it was before — the 0.3% fee stays in the pool", "Always smaller, because fees are burned", "Zero until liquidity is removed"], a: 1, why: "Only 99.7% of the input counts toward the constant product; the fee remains in the reserves, so `kAfter ≥ kBefore` (lines 65–66). Test: “k is constant before and after swap”." },
        { q: "Where do the accumulated 0.3% swap fees go?", opts: ["To the contract owner", "To a treasury address set at deploy time", "They stay in the pool — LPs capture them when removing liquidity", "They are returned to the swapper on the next trade"], a: 2, why: "There is no fee-withdrawal function: the fee increases the reserves and `k`, and `removeLiquidity()` pays share holders a proportional slice of both reserves (lines 120–136)." },
        { q: "A trader calls `swapETHForToken` with `minTokensOut` set to nearly the whole 10,000-token reserve. What happens?", opts: ["They receive most of the pool", "The transaction reverts with \"slippage exceeded\"", "The pool ignores `minTokensOut`", "They get their ETH back and keep the tokens"], a: 1, why: "`require(tokensOut >= minTokensOut, \"slippage exceeded\")` fires first — no finite swap can output the full reserve (line 143). Test: “swap reverts if slippage exceeds minOut”." },
        { q: "The first LP seeded the pool with 10 ETH and 10,000 tokens. A second LP sends 1 ETH to `addLiquidity`. What must they supply in tokens?", opts: ["Anything — ETH alone is fine", "At least 1,000 tokens, or the call reverts with \"token ratio mismatch\"", "Exactly 10,000 tokens", "1,000 tokens, or the call reverts with \"pool empty\""], a: 1, why: "`requiredTokens = (msg.value × tokenReserve) / ethReserve = 1 × 10,000 / 10 = 1,000`; supplying less trips the ratio check (lines 101–103)." }
      ]
    }
  }
};

export function lessonList() {
  return [LESSONS[1], LESSONS[2], LESSONS[3]];
}
