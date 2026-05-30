const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Lesson 2 — Token Factory", function () {
  let factory, owner, alice, bob;
  const FEE = ethers.parseEther("0.001");

  beforeEach(async () => {
    [owner, alice, bob] = await ethers.getSigners();
    const TokenFactory = await ethers.getContractFactory("TokenFactory");
    factory = await TokenFactory.deploy();
  });

  // ── Factory itself ───────────────────────────────────────────────────

  it("owner is set correctly", async () => {
    expect(await factory.owner()).to.equal(owner.address);
  });

  it("starts with 0 tokens", async () => {
    expect(await factory.totalTokens()).to.equal(0n);
  });

  // ── Creating tokens ──────────────────────────────────────────────────

  it("alice can create a token by paying the fee", async () => {
    const tx = await factory.connect(alice).createToken(
      "Alice Coin", "ALC", "ipfs://img", "Alice's token",
      { value: FEE }
    );
    const receipt = await tx.wait();

    // Find the TokenCreated event
    const event = receipt.logs
      .map(log => { try { return factory.interface.parseLog(log) } catch { return null } })
      .find(e => e?.name === "TokenCreated");

    expect(event).to.not.be.undefined;
    expect(event.args.creator).to.equal(alice.address);
    console.log(`\n  ✓ Token deployed at: ${event.args.token}`);
    console.log(`  ✓ Creator: ${alice.address}`);
  });

  it("factory tracks total token count", async () => {
    await factory.connect(alice).createToken("A", "AA", "", "", { value: FEE });
    await factory.connect(bob).createToken("B", "BB", "", "", { value: FEE });
    expect(await factory.totalTokens()).to.equal(2n);
  });

  it("each creator sees their own tokens", async () => {
    await factory.connect(alice).createToken("Alice1", "A1", "", "", { value: FEE });
    await factory.connect(alice).createToken("Alice2", "A2", "", "", { value: FEE });
    await factory.connect(bob).createToken("Bob1",   "B1", "", "", { value: FEE });

    const aliceTokens = await factory.getTokensByCreator(alice.address);
    const bobTokens   = await factory.getTokensByCreator(bob.address);
    expect(aliceTokens.length).to.equal(2);
    expect(bobTokens.length).to.equal(1);
  });

  it("isOurToken is true for deployed tokens", async () => {
    const tx = await factory.connect(alice).createToken("A", "AA", "", "", { value: FEE });
    const receipt = await tx.wait();
    const event = receipt.logs
      .map(log => { try { return factory.interface.parseLog(log) } catch { return null } })
      .find(e => e?.name === "TokenCreated");
    expect(await factory.isOurToken(event.args.token)).to.be.true;
  });

  it("reverts if fee not paid", async () => {
    await expect(
      factory.connect(alice).createToken("A", "AA", "", "", { value: 0n })
    ).to.be.revertedWith("pay creation fee");
  });

  // ── The deployed token behaves correctly ─────────────────────────────

  it("deployed token has correct metadata", async () => {
    const tx = await factory.connect(alice).createToken(
      "Pepe Coin", "PEPE", "https://img.example.com/pepe.png", "The frog coin",
      { value: FEE }
    );
    const receipt = await tx.wait();
    const event = receipt.logs
      .map(log => { try { return factory.interface.parseLog(log) } catch { return null } })
      .find(e => e?.name === "TokenCreated");

    const token = await ethers.getContractAt("LaunchToken", event.args.token);
    expect(await token.name()).to.equal("Pepe Coin");
    expect(await token.symbol()).to.equal("PEPE");
    expect(await token.creator()).to.equal(alice.address);
    expect(await token.factory()).to.equal(await factory.getAddress());
    console.log(`\n  ✓ Token name:    ${await token.name()}`);
    console.log(`  ✓ Token symbol:  ${await token.symbol()}`);
    console.log(`  ✓ Token factory: ${await token.factory()}`);
  });

  // ── Admin ────────────────────────────────────────────────────────────

  it("owner can change creation fee", async () => {
    const newFee = ethers.parseEther("0.01");
    await factory.setCreationFee(newFee);
    expect(await factory.creationFee()).to.equal(newFee);
  });

  it("non-owner cannot change fee", async () => {
    await expect(
      factory.connect(alice).setCreationFee(0n)
    ).to.be.revertedWith("only owner");
  });

  it("factory collects creation fees and owner can withdraw", async () => {
    await factory.connect(alice).createToken("A", "AA", "", "", { value: FEE });
    await factory.connect(bob).createToken("B", "BB", "", "", { value: FEE });

    const factoryBalance = await ethers.provider.getBalance(await factory.getAddress());
    expect(factoryBalance).to.equal(FEE * 2n);

    const ownerBefore = await ethers.provider.getBalance(owner.address);
    await factory.withdraw();
    const ownerAfter  = await ethers.provider.getBalance(owner.address);
    expect(ownerAfter).to.be.greaterThan(ownerBefore);
    console.log(`\n  ✓ Factory collected ${ethers.formatEther(FEE * 2n)} ETH in fees`);
  });
});
