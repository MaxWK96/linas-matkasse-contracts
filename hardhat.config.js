require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.20",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  
  networks: {
    hardhat: {
      chainId: 31337
    },
    
    amoy: {
      url: process.env.AMOY_RPC_URL || "https://rpc-amoy.polygon.technology",
      accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
      chainId: 80002,
      gasPrice: 30000000000, // 30 gwei
    },
  },
  
  // UPDATED: Etherscan V2 API Configuration
  etherscan: {
    apiKey: process.env.POLYGONSCAN_API_KEY || "",
  },
  
  // Source verification (optional)
  sourcify: {
    enabled: false
  },
  
  gasReporter: {
    enabled: true,
    currency: "USD",
    gasPrice: 21,
  }
};