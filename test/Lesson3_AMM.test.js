const { expect } = require("chai");
const { ethers } = require("hardhat");

// A minimal ERC-20 to use with our AMM
const ERC20_ABI = [
  "function approve(address,uint256) external returns(bool)",
  "function transfer(address,uint256) external returns(bool)",
  "function transferFrom(address,address,uint256) external returns(bool)",
  "function balanceOf(address) external view returns(uint256)",
  "function totalSupply() external view returns(uint256)",
];

describe("Lesson 3 — AMM (x×y=k)", function () {
  let amm, token, lp, trader;
  const INITIAL_ETH    = ethers.parseEther("10");    // 10 ETH in pool
  const INITIAL_TOKENS = ethers.parseEther("10000"); // 10,000 tokens in pool
  // Implied start price: 10 ETH / 10,000 tokens = 0.001 ETH/token

  beforeEach(async () => {
    [, lp, trader] = await ethers.getSigners();

    // Deploy a simple ERC-20 for testing
    const Token = await ethers.getContractFactory("LaunchToken");
    token = await Token.deploy("Test", "TST", "", "", lp.address);

    // Mint tokens to LP
    await token.mint(lp.address, INITIAL_TOKENS * 2n);

    const AMM = await ethers.getContractFactory("AMM");
    amm = await AMM.deploy(await token.getAddress());

    // LP approves + adds initial liquidity
    await token.connect(lp).approve(await amm.getAddress(), ethers.MaxUint256);
    await amm.connect(lp).addLiquidity(INITIAL_TOKENS, { value: INITIAL_ETH });
  });

  // ── Pool setup ────────────────────────────────────────────────────────

  it("pool is initialised with correct reserves", async () => {
    expect(await amm.ethReserve()).to.equal(INITIAL_ETH);
    expect(await amm.tokenReserve()).to.equal(INITIAL_TOKENS);
    const price = await amm.spotPrice();
    console.log(`\n  Start price: ${ethers.formatEther(price)} ETH/token (scaled)`);
    // 10 ETH / 10000 tokens = 0.001 ETH/token
    // spotPrice() = ethReserve×1e18 / tokenReserve = 1e15 = 0.001e18
    expect(price).to.equal(ethers.parseEther("0.001"));
  });

  // ── x×y=k check ──────────────────────────────────────────────────────

  it("k (ethReserve × tokenReserve) is constant before and after swap", async () => {
    const kBefore = (await amm.ethReserve()) * (await amm.tokenReserve());

    // Trader buys tokens
    const ethIn = ethers.parseEther("1");
    await token.connect(lp).transfer(trader.address, 0n); // ensure trader exists
    await amm.connect(trader).swapETHForToken(0n, { value: ethIn });

    // k may change slightly due to fee (fee stays in pool → k grows)
    const kAfter = (await amm.ethReserve()) * (await amm.tokenReserve());
    expect(kAfter).to.be.greaterThanOrEqual(kBefore);
    console.log(`\n  k before: ${kBefore.toString().slice(0,20)}...`);
    console.log(`  k after:  ${kAfter.toString().slice(0,20)}...`);
    console.log(`  k grew by: ${kAfter - kBefore} (the fee stayed in the pool)`);
  });

  // ── Price impact ──────────────────────────────────────────────────────

  it("buying tokens raises the price (price impact)", async () => {
    const priceBefore = await amm.spotPrice();
    await amm.connect(trader).swapETHForToken(0n, { value: ethers.parseEther("2") });
    const priceAfter = await amm.spotPrice();
    expect(priceAfter).to.be.greaterThan(priceBefore);
    console.log(`\n  Price before: ${ethers.formatEther(priceBefore)} ETH/token`);
    console.log(`  Price after:  ${ethers.formatEther(priceAfter)} ETH/token`);
    console.log(`  Impact: +${((Number(priceAfter - priceBefore) / Number(priceBefore)) * 100).toFixed(2)}%`);
  });

  it("larger buys have more price impact (slippage)", async () => {
    const small = await amm.getTokensForEth(ethers.parseEther("0.1"));
    const large = await amm.getTokensForEth(ethers.parseEther("5"));
    // 50x more ETH should give less than 50x more tokens (diminishing returns)
    const ratio = Number(large) / Number(small);
    expect(ratio).to.be.lessThan(50);
    console.log(`\n  0.1 ETH → ${ethers.formatEther(small)} tokens`);
    console.log(`  5.0 ETH → ${ethers.formatEther(large)} tokens`);
    console.log(`  Ratio: ${ratio.toFixed(1)}x (should be < 50x due to price impact)`);
  });

  // ── Swap round-trip ───────────────────────────────────────────────────

  it("buy then sell returns less ETH than paid (0.3% fee × 2)", async () => {
    const ethIn = ethers.parseEther("1");

    // Give trader some tokens first via buy
    await amm.connect(trader).swapETHForToken(0n, { value: ethIn });
    const tokensReceived = await token.balanceOf(trader.address);

    // Now sell all tokens back
    await token.connect(trader).approve(await amm.getAddress(), ethers.MaxUint256);
    const ethBack = await amm.getEthForTokens(tokensReceived);

    console.log(`\n  Paid:       ${ethers.formatEther(ethIn)} ETH`);
    console.log(`  Received:   ${ethers.formatEther(tokensReceived)} tokens`);
    console.log(`  ETH back:   ${ethers.formatEther(ethBack)} ETH`);
    console.log(`  Slippage+fee loss: ${ethers.formatEther(ethIn - ethBack)} ETH`);

    // Should get back less due to 0.3% fee twice + price impact
    expect(ethBack).to.be.lessThan(ethIn);
  });

  // ── LP shares ────────────────────────────────────────────────────────

  it("LP can remove liquidity and get proportional ETH + tokens", async () => {
    const shareBalance = await amm.shares(lp.address);
    const totalShares  = await amm.totalShares();
    expect(shareBalance).to.equal(totalShares); // only LP in pool

    const ethBefore    = await ethers.provider.getBalance(lp.address);
    await amm.connect(lp).removeLiquidity(shareBalance);
    const ethAfter     = await ethers.provider.getBalance(lp.address);

    expect(ethAfter).to.be.greaterThan(ethBefore);
    expect(await amm.totalShares()).to.equal(0n);
    console.log(`\n  LP removed all liquidity. Pool is now empty.`);
  });

  // ── Slippage protection ───────────────────────────────────────────────

  it("swap reverts if slippage exceeds minOut", async () => {
    // Ask for 99999 tokens when pool only has 10000 — will fail
    const impossibleMin = ethers.parseEther("9999");
    await expect(
      amm.connect(trader).swapETHForToken(impossibleMin, { value: ethers.parseEther("1") })
    ).to.be.revertedWith("slippage exceeded");
  });
});
