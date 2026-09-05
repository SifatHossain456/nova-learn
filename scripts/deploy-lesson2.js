// Deploy Lesson 2 — TokenFactory (ERC-20 factory) to Arc testnet.
//
//   npx hardhat run scripts/deploy-lesson2.js --network arcTestnet
//
// TokenFactory constructor: () — no arguments.
// Note: tokens created through the factory use LaunchToken's 5-argument
// constructor (name, symbol, imageUri, description, creator), which the
// factory passes automatically inside createToken(...) for the 0.001 ether fee.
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
  console.log("Deploying TokenFactory from:", deployer.address);

  const factory = await ethers.getContractFactory("TokenFactory");
  const tokenFactory = await factory.deploy(ARC_FEE); // constructor() — no args
  await tokenFactory.waitForDeployment();

  const addr = await tokenFactory.getAddress();
  console.log("\n✅ TokenFactory deployed");
  console.log("   contract:  ", addr);
  console.log("   owner:     ", await tokenFactory.owner());
  console.log("   creationFee:", ethers.formatEther(await tokenFactory.creationFee()), "USDC");
  console.log("\n🔗 ArcScan:", `${ARCSWAP_BASE}/address/${addr}`);
  console.log("\nLaunch a token on-chain (any wallet):");
  console.log("  createToken(name, symbol, imageUri, description)");
  console.log('    value: 0.001 ether  →  returns the new token address (5-arg LaunchToken constructor)');
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
