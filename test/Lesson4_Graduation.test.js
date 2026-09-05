const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Lesson 4 — Graduation (curve → AMM)", function () {
  let curve, token, alice, bob, trader, caller;

  // Curve parameters (same BASE/SLOPE as Lesson 1, SUPPLY_CAP = 1000):
  //   buy 100 tokens from 0            → 0.595 ETH
  //   full raise (1000 tokens)         → 50.95 ETH
  //   final curve price (1000th token) → 0.101 ETH
  //   pool reserve seeded              → 50.95 / 0.101 = 504 tokens
  const BASE_PRICE   = ethers.parseEther("0.001");
  const COST_100     = ethers.parseEther("0.595");
  const FULL_RAISE   = ethers.parseEther("50.95");
  const FINAL_PRICE  = ethers.parseEther("0.101");
  const POOL_TOKENS  = ethers.parseEther("504");
  const TOTAL_SUPPLY = ethers.parseEther("1504"); // 1000 curve + 504 pool

  beforeEach(async () => {
    [, alice, bob, trader, caller] = await ethers.getSigners();
    const Graduation = await ethers.getContractFactory("Graduation");
    curve = await Graduation.deploy("Nova Token", "NVT");
    token = await ethers.getContractAt("LaunchToken", await curve.token());
  });

  async function fillCurve() {
    // Two buyers fill the cap in chunks: 600 + 400 = 1000 tokens.
    const cost600 = await curve.getBuyCost(600n);
    await curve.connect(alice).buy(600n, { value: cost600 });
    const cost400 = await curve.getBuyCost(400n);
    await curve.connect(bob).buy(400n, { value: cost400 });
  }

  // ── Curve phase: pricing ──────────────────────────────────────────────

  it("curve starts at BASE_PRICE with the pool unseeded", async () => {
    expect(await curve.priceAt(0)).to.equal(BASE_PRICE);
    expect(await curve.phase()).to.equal(0n); // Phase.Curve
    expect(await curve.poolEthReserve()).to.equal(0n);
    expect(await curve.targetRaise()).to.equal(FULL_RAISE);
    expect(await curve.poolTokenAmount()).to.equal(504n);
  });

  it("buy cost follows the Lesson 1 area-under-the-curve math", async () => {
    // 100 × 0.001 + 0.0001 × 100 × 99 / 2 = 0.595 ETH
    expect(await curve.getBuyCost(100n)).to.equal(COST_100);
    console.log(`\n  100 tokens on the curve cost ${ethers.formatEther(COST_100)} ETH`);
  });

  it("curve buys mint real ERC-20 tokens and refund nothing extra", async () => {
    await curve.connect(alice).buy(100n, { value: COST_100 });
    expect(await token.balanceOf(alice.address)).to.equal(ethers.parseEther("100"));
    expect(await token.totalSupply()).to.equal(ethers.parseEther("100"));
    expect(await curve.curveSupply()).to.equal(100n);
  });

  it("raised ETH accumulates in the contract as curve buys happen", async () => {
    await curve.connect(alice).buy(100n, { value: COST_100 });
    const ethBalance = await ethers.provider.getBalance(await curve.getAddress());
    expect(ethBalance).to.equal(COST_100);
    console.log(`\n  Raise so far: ${ethers.formatEther(ethBalance)} ETH`);
  });

  // ── Curve phase: sell + cap guards ───────────────────────────────────

  it("curve sells refund the buy cost — no spread — and burn tokens", async () => {
    await curve.connect(alice).buy(100n, { value: COST_100 });
    const refund = await curve.getSellReturn(100n);
    expect(refund).to.equal(COST_100);

    await curve.connect(alice).sell(100n);
    expect(await token.balanceOf(alice.address)).to.equal(0n);
    expect(await curve.curveSupply()).to.equal(0n);
    expect(await token.totalSupply()).to.equal(0n);
  });

  it("graduate() reverts while tokens remain on the curve", async () => {
    await curve.connect(alice).buy(100n, { value: COST_100 });
    await expect(curve.graduate()).to.be.revertedWith("curve not full");
  });

  it("buys cannot overshoot the SUPPLY_CAP", async () => {
    const cost999 = await curve.getBuyCost(999n);
    await curve.connect(alice).buy(999n, { value: cost999 });
    // One token left: buying 2 must revert, buying 1 must succeed.
    await expect(curve.connect(bob).buy(2n, { value: ethers.parseEther("1") }))
      .to.be.revertedWith("curve full");
    const cost1 = await curve.getBuyCost(1n);
    await curve.connect(bob).buy(1n, { value: cost1 });
    expect(await curve.curveSupply()).to.equal(1000n);
  });

  it("progressPct() and remainingToGraduate() track the run-up", async () => {
    const cost250 = await curve.getBuyCost(250n);
    await curve.connect(alice).buy(250n, { value: cost250 });
    expect(await curve.progressPct()).to.equal(25n);
    expect(await curve.remainingToGraduate()).to.equal(750n);

    // Fill the remaining 750 in one buy — the curve is now full.
    const cost750 = await curve.getBuyCost(750n);
    await curve.connect(bob).buy(750n, { value: cost750 });
    expect(await curve.progressPct()).to.equal(100n);
    expect(await curve.remainingToGraduate()).to.equal(0n);
  });

  // ── Graduation ───────────────────────────────────────────────────────

  it("anyone can graduate a full curve — pool seeded with raise + reserves", async () => {
    await fillCurve();
    const tx = await curve.connect(caller).graduate();
    const receipt = await tx.wait();

    // The Graduated event carries the exact seed amounts.
    const event = receipt.logs
      .map(log => { try { return curve.interface.parseLog(log) } catch { return null } })
      .find(e => e?.name === "Graduated");
    expect(event).to.not.be.undefined;
    expect(event.args.ethRaised).to.equal(FULL_RAISE);
    expect(event.args.tokensInPool).to.equal(POOL_TOKENS);
    expect(event.args.priceAtGraduation).to.equal(FINAL_PRICE);

    expect(await curve.phase()).to.equal(1n); // Phase.Graduated
    expect(await curve.poolEthReserve()).to.equal(FULL_RAISE);
    expect(await curve.poolTokenReserve()).to.equal(POOL_TOKENS);
    // Buyers keep their ERC-20s; total supply = curve tokens + pool reserve.
    expect(await token.balanceOf(alice.address)).to.equal(ethers.parseEther("600"));
    expect(await token.balanceOf(bob.address)).to.equal(ethers.parseEther("400"));
    expect(await token.totalSupply()).to.equal(TOTAL_SUPPLY);
    console.log(`\n  Graduated: pool seeded with ${ethers.formatEther(FULL_RAISE)} ETH + ${ethers.formatEther(POOL_TOKENS)} tokens`);
  });

  it("pool opens at the curve's final price (no price cliff)", async () => {
    await fillCurve();
    await curve.graduate();
    const spot = await curve.poolSpotPrice();
    // 50.95 ETH / 504 tokens ≈ 0.1011 ETH vs curve final price 0.101 ETH
    expect(spot).to.be.greaterThanOrEqual(FINAL_PRICE);
    expect(spot).to.be.lessThanOrEqual(ethers.parseEther("0.102"));
    console.log(`\n  Curve final price: ${ethers.formatEther(FINAL_PRICE)} ETH/token`);
    console.log(`  Pool opening spot: ${ethers.formatEther(spot)} ETH/token`);
  });

  it("curve buy and sell revert after graduation", async () => {
    await fillCurve();
    await curve.graduate();
    await expect(
      curve.connect(trader).buy(1n, { value: ethers.parseEther("1") })
    ).to.be.revertedWith("curve closed");
    await expect(
      curve.connect(alice).sell(1n)
    ).to.be.revertedWith("curve closed");
  });

  // ── Pool phase: swaps ────────────────────────────────────────────────

  it("pool swaps ETH for tokens with the 0.3% fee after graduation", async () => {
    await fillCurve();
    await curve.graduate();

    const ethIn = ethers.parseEther("1");
    const quote = await curve.getTokensForEth(ethIn);
    expect(quote).to.be.greaterThan(0n);

    await curve.connect(trader).swapETHForTokens(0n, { value: ethIn });

    expect(await token.balanceOf(trader.address)).to.equal(quote);
    expect(await curve.poolEthReserve()).to.equal(FULL_RAISE + ethIn);
    expect(await curve.poolTokenReserve()).to.equal(POOL_TOKENS - quote);
    // k grows: the 0.3% fee stayed in the pool (Lesson 3 invariant)
    const kAfter = (await curve.poolEthReserve()) * (await curve.poolTokenReserve());
    expect(kAfter).to.be.greaterThan(FULL_RAISE * POOL_TOKENS);
    console.log(`\n  1 ETH in → ${ethers.formatEther(quote)} tokens out (fee retained)`);
  });

  it("pool swaps tokens back to ETH — a round trip costs the fee", async () => {
    await fillCurve();
    await curve.graduate();

    // Trader buys tokens from the pool…
    await curve.connect(trader).swapETHForTokens(0n, { value: ethers.parseEther("1") });
    const tokensHeld = await token.balanceOf(trader.address);
    expect(tokensHeld).to.be.greaterThan(0n);

    // …then sells them straight back.
    await token.connect(trader).approve(await curve.getAddress(), ethers.MaxUint256);
    const ethQuote = await curve.getEthForTokens(tokensHeld);
    expect(ethQuote).to.be.greaterThan(0n);

    const balanceBefore = await ethers.provider.getBalance(trader.address);
    await curve.connect(trader).swapTokensForETH(tokensHeld, 0n);
    const balanceAfter = await ethers.provider.getBalance(trader.address);

    // Paid 1 ETH in, got less back — the 0.3% fee × 2 plus price impact.
    const ethBack = balanceAfter - balanceBefore;
    expect(ethBack).to.be.equal(ethQuote);
    expect(ethBack).to.be.lessThan(ethers.parseEther("1"));
    expect(await token.balanceOf(trader.address)).to.equal(0n);
    console.log(`\n  Round trip: 1 ETH in → ${ethers.formatEther(ethBack)} ETH back`);
  });

  it("pool swaps reject when slippage exceeds minOut", async () => {
    await fillCurve();
    await curve.graduate();
    await expect(
      curve.connect(trader).swapETHForTokens(POOL_TOKENS, { value: ethers.parseEther("1") })
    ).to.be.revertedWith("slippage exceeded");
  });
});
