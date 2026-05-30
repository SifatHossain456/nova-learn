const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Lesson 1 — Bonding Curve", function () {
  let curve, buyer;

  beforeEach(async () => {
    [, buyer] = await ethers.getSigners();
    const BondingCurve = await ethers.getContractFactory("BondingCurve");
    curve = await BondingCurve.deploy("TestToken", "TEST");
  });

  it("price at supply=0 equals BASE_PRICE (0.001 ETH)", async () => {
    const price = await curve.priceAt(0);
    expect(price).to.equal(ethers.parseEther("0.001"));
  });

  it("price increases as supply grows", async () => {
    const p0   = await curve.priceAt(0);
    const p100 = await curve.priceAt(100);
    expect(p100).to.be.greaterThan(p0);
    console.log(`\n  Price at supply=0:   ${ethers.formatEther(p0)} ETH`);
    console.log(`  Price at supply=100: ${ethers.formatEther(p100)} ETH`);
  });

  it("cost to buy 1 token at supply=0 equals BASE_PRICE", async () => {
    const cost = await curve.getBuyCost(1n);
    expect(cost).to.equal(ethers.parseEther("0.001"));
  });

  it("buyer receives tokens after buying", async () => {
    const cost = await curve.getBuyCost(10n);
    await curve.connect(buyer).buy(10n, { value: cost });
    expect(await curve.balanceOf(buyer.address)).to.equal(10n);
    expect(await curve.totalSupply()).to.equal(10n);
  });

  it("reverts when insufficient ETH sent", async () => {
    const cost = await curve.getBuyCost(10n);
    await expect(
      curve.connect(buyer).buy(10n, { value: cost - 1n })
    ).to.be.revertedWith("insufficient ETH");
  });

  it("price is higher after buying (curve works!)", async () => {
    const before = await curve.currentPrice();
    const cost   = await curve.getBuyCost(100n);
    await curve.connect(buyer).buy(100n, { value: cost });
    const after = await curve.currentPrice();
    expect(after).to.be.greaterThan(before);
    console.log(`\n  Price before buying 100 tokens: ${ethers.formatEther(before)} ETH`);
    console.log(`  Price after  buying 100 tokens: ${ethers.formatEther(after)} ETH`);
  });

  it("sell refund equals buy cost for linear curve", async () => {
    const amount = 100n;
    const cost   = await curve.getBuyCost(amount);
    await curve.connect(buyer).buy(amount, { value: cost });
    const refund = await curve.getSellReturn(amount);
    expect(refund).to.equal(cost);
    console.log(`\n  Bought ${amount} tokens for: ${ethers.formatEther(cost)} ETH`);
    console.log(`  Sell refund:                 ${ethers.formatEther(refund)} ETH`);
    console.log(`  → linear curve = no spread (unlike AMM)`);
  });
});
