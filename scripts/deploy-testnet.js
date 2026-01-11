const hre = require("hardhat");
const fs = require("fs");

async function main() {
  console.log("🚀 DEPLOYING TO POLYGON AMOY TESTNET\n");
  console.log("=" .repeat(60) + "\n");

  const [deployer] = await hre.ethers.getSigners();
  const balance = await hre.ethers.provider.getBalance(deployer.address);
  
  console.log("👤 Deploying with account:", deployer.address);
  console.log("💰 Account balance:", hre.ethers.formatEther(balance), "MATIC");
  
  if (balance < hre.ethers.parseEther("0.1")) {
    console.log("\n⚠️  WARNING: Low balance! Get testnet MATIC from:");
    console.log("   https://faucet.polygon.technology/");
    console.log("");
  }

  console.log("\n📦 STEP 1: DEPLOYING CONTRACTS\n");

  // Deploy ProductRegistry
  console.log("Deploying ProductRegistry...");
  const ProductRegistry = await hre.ethers.getContractFactory("ProductRegistry");
  const productRegistry = await ProductRegistry.deploy();
  await productRegistry.waitForDeployment();
  const productRegistryAddress = await productRegistry.getAddress();
  console.log("✅ ProductRegistry deployed to:", productRegistryAddress);

  // Deploy EcoLoyaltyToken
  console.log("Deploying EcoLoyaltyToken...");
  const EcoLoyaltyToken = await hre.ethers.getContractFactory("EcoLoyaltyToken");
  const ecoToken = await EcoLoyaltyToken.deploy();
  await ecoToken.waitForDeployment();
  const ecoTokenAddress = await ecoToken.getAddress();
  console.log("✅ EcoLoyaltyToken deployed to:", ecoTokenAddress);

  // Deploy RewardManager
  console.log("Deploying RewardManager...");
  const RewardManager = await hre.ethers.getContractFactory("RewardManager");
  const rewardManager = await RewardManager.deploy(ecoTokenAddress, productRegistryAddress);
  await rewardManager.waitForDeployment();
  const rewardManagerAddress = await rewardManager.getAddress();
  console.log("✅ RewardManager deployed to:", rewardManagerAddress);

  console.log("\n🔐 STEP 2: SETTING UP ROLES\n");

  // Grant roles
  console.log("Granting MINTER_ROLE to RewardManager...");
  await ecoToken.grantMinterRole(rewardManagerAddress);
  console.log("✅ MINTER_ROLE granted");

  console.log("Granting BURNER_ROLE to RewardManager...");
  await ecoToken.grantBurnerRole(rewardManagerAddress);
  console.log("✅ BURNER_ROLE granted");

  console.log("\n" + "=" .repeat(60));
  console.log("🎉 DEPLOYMENT SUCCESSFUL!\n");
  
  const addresses = {
    network: "Amoy Testnet",
    chainId: 80002,
    deployer: deployer.address,
    contracts: {
      ProductRegistry: productRegistryAddress,
      EcoLoyaltyToken: ecoTokenAddress,
      RewardManager: rewardManagerAddress
    },
    explorers: {
      ProductRegistry: `https://amoy.polygonscan.com/address/${productRegistryAddress}`,
      EcoLoyaltyToken: `https://amoy.polygonscan.com/address/${ecoTokenAddress}`,
      RewardManager: `https://amoy.polygonscan.com/address/${rewardManagerAddress}`
    }
  };

  console.log("📋 CONTRACT ADDRESSES:");
  console.log(JSON.stringify(addresses, null, 2));

  // Save to file
  fs.writeFileSync(
    "deployed-addresses-amoy.json",
    JSON.stringify(addresses, null, 2)
  );
  console.log("\n💾 Addresses saved to: deployed-addresses-amoy.json");

  console.log("\n🔍 NEXT STEPS:");
  console.log("1. Verify contracts on Polygonscan:");
  console.log("   npx hardhat verify --network amoy", productRegistryAddress);
  console.log("   npx hardhat verify --network amoy", ecoTokenAddress);
  console.log("   npx hardhat verify --network amoy", rewardManagerAddress, ecoTokenAddress, productRegistryAddress);
  console.log("\n2. Update frontend config.js with these addresses");
  console.log("\n3. Seed demo data with: npx hardhat run scripts/seed-testnet.js --network amoy");
  console.log("");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n❌ DEPLOYMENT FAILED:", error);
    process.exit(1);
  });