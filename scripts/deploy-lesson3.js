// Deploy Lesson 3 — AMM (constant product x·y=k) to Arc testnet.
//
//   npx hardhat run scripts/deploy-lesson3.js --network arcTestnet
//
// AMM constructor: (address token).
// This script first deploys a fresh ERC-20 (LaunchToken — 5 constructor
// args: name, symbol, imageUri, description, creator) so the pool has a
// pair token, then deploys the AMM pointed at it.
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
  console.log("Deploying AMM pair from:", deployer.address);

  // 1) Fresh ERC-20 pair token (LaunchToken has a 5-arg constructor)
  const tokenFactory = await ethers.getContractFactory("LaunchToken");
  const token = await tokenFactory.deploy(
    "Nova AMM Token",            // name
    "NVT",                       // symbol
    "ipfs://nova-learn/nvt.png", // imageUri
    "Pair token deployed by the nova-learn Lesson 3 script", // description
    deployer.address,            // creator
    ARC_FEE
  );
  await token.waitForDeployment();
  const tokenAddr = await token.getAddress();
  console.log("\n✅ LaunchToken deployed:", tokenAddr);

  // 2) The AMM pool for that token
  const ammFactory = await ethers.getContractFactory("AMM");
  const amm = await ammFactory.deploy(tokenAddr, ARC_FEE); // constructor(address token)
  await amm.waitForDeployment();
  const ammAddr = await amm.getAddress();

  console.log("\n✅ AMM deployed");
  console.log("   contract:", ammAddr);
  console.log("   token:   ", await amm.token());
  console.log("   fee bps: ", (await amm.FEE_BPS()).toString(), "(0.3%)");
  console.log("\n🔗 ArcScan:", `${ARCSWAP_BASE}/address/${ammAddr}`);
  console.log("   token:  ", `${ARCSWAP_BASE}/address/${tokenAddr}`);
  console.log("\nNext: approve + addLiquidity(tokenAmount, { value: eth }) as the first LP.");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
