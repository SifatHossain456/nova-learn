require("dotenv").config();
require("@nomicfoundation/hardhat-toolbox");

// Arc Network testnet — chainId 5042002.
// The network is EVM-compatible; the native gas token is USDC (18 decimals)
// and transactions finalise instantly. Arc enforces a fee floor of
// maxFeePerGas >= 20 gwei, which the deploy scripts in scripts/ set explicitly.
const PRIVATE_KEY = process.env.PRIVATE_KEY || "";

module.exports = {
  solidity: "0.8.24",
  networks: {
    arcTestnet: {
      url: "https://rpc.testnet.arc.network",
      chainId: 5042002,
      accounts: PRIVATE_KEY ? [PRIVATE_KEY] : [],
      timeout: 60000,
    },
  },
};
