// Deploy Lesson 1 — BondingCurve (linear bonding curve) to Arc testnet.
//
//   npx hardhat run scripts/deploy-lesson1.js --network arcTestnet
//
// BondingCurve constructor: (string name, string symbol)
// Arc testnet facts: chainId 5042002, gas token = USDC (18 decimals),
// fee floor maxFeePerGas >= 20 gwei (set below), instant finality.
const hre = require("hardhat");
const { ethers } = hre;

const ARCSWAP_BASE = "https://testnet.arcscan.app";
const ARC_FEE = {
  maxFeePerGas: ethers.parseUnits("20", "gwei"),
  maxPriorityFeePerGas: ethers.parseUnits("1", "gwei"),
};

async function main() {
  if (!process.env.PRIVATE_KEY) {
    throw new Error("PRIVATE_KEY missing — copy .env.example to .env and set your key");
  }
  const [deployer] = await ethers.getSigners();
  console.log("Deploying BondingCurve from:", deployer.address);

  const factory = await ethers.getContractFactory("BondingCurve");
  const curve = await factory.deploy("Nova Learn", "NVL", ARC_FEE); // constructor(name, symbol)
  await curve.waitForDeployment();

  const addr = await curve.getAddress();
  console.log("\n✅ BondingCurve deployed");
  console.log("   contract:", addr);
  console.log("   name:    ", await curve.name());
  console.log("   symbol:  ", await curve.symbol());
  console.log("   BASE_PRICE:", ethers.formatEther(await curve.BASE_PRICE()), "USDC");
  console.log("   SLOPE:     ", ethers.formatEther(await curve.SLOPE()), "USDC");
  console.log("\n🔗 ArcScan:", `${ARCSWAP_BASE}/address/${addr}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
