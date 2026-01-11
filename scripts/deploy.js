const hre = require("hardhat");

async function main() {
  console.log("🚀 Deploying Linas Matkasse Contracts...\n");

  // Get deployer account
  const [deployer] = await hre.ethers.getSigners();
  console.log("📍 Deploying with account:", deployer.address);
  console.log("💰 Account balance:", (await hre.ethers.provider.getBalance(deployer.address)).toString(), "\n");

  // ============================================
  // DEPLOY STEP 1: ProductRegistry
  // ============================================
  console.log("📦 Deploying ProductRegistry...");
  const ProductRegistry = await hre.ethers.getContractFactory("ProductRegistry");
  const productRegistry = await ProductRegistry.deploy();
  await productRegistry.waitForDeployment();
  const productRegistryAddress = await productRegistry.getAddress();
  console.log("✅ ProductRegistry deployed to:", productRegistryAddress, "\n");

  // ============================================
  // DEPLOY STEP 2: EcoLoyaltyToken
  // ============================================
  console.log("🪙 Deploying EcoLoyaltyToken...");
  const EcoLoyaltyToken = await hre.ethers.getContractFactory("EcoLoyaltyToken");
  const ecoToken = await EcoLoyaltyToken.deploy();
  await ecoToken.waitForDeployment();
  const ecoTokenAddress = await ecoToken.getAddress();
  console.log("✅ EcoLoyaltyToken deployed to:", ecoTokenAddress, "\n");

  // ============================================
  // DEPLOY STEP 3: RewardManager
  // ============================================
  console.log("🎁 Deploying RewardManager...");
  const RewardManager = await hre.ethers.getContractFactory("RewardManager");
  const rewardManager = await RewardManager.deploy(ecoTokenAddress, productRegistryAddress);
  await rewardManager.waitForDeployment();
  const rewardManagerAddress = await rewardManager.getAddress();
  console.log("✅ RewardManager deployed to:", rewardManagerAddress, "\n");

  // ============================================
  // SETUP: Grant roles
  // ============================================
  console.log("🔐 Setting up roles...");
  
  // Grant MINTER_ROLE to RewardManager
  const minterRole = await ecoToken.MINTER_ROLE();
  await ecoToken.grantMinterRole(rewardManagerAddress);
  console.log("✅ Granted MINTER_ROLE to RewardManager");
  
  // Grant BURNER_ROLE to RewardManager
  await ecoToken.grantBurnerRole(rewardManagerAddress);
  console.log("✅ Granted BURNER_ROLE to RewardManager\n");

  // ============================================
  // SUMMARY
  // ============================================
  console.log("🎉 DEPLOYMENT COMPLETE!\n");
  console.log("📋 Contract Addresses:");
  console.log("   ProductRegistry:", productRegistryAddress);
  console.log("   EcoLoyaltyToken:", ecoTokenAddress);
  console.log("   RewardManager:", rewardManagerAddress);
  console.log("\n💡 Save these addresses for frontend config!\n");

  // Return addresses for use in other scripts
  return {
    productRegistry: productRegistryAddress,
    ecoToken: ecoTokenAddress,
    rewardManager: rewardManagerAddress
  };
}

// Execute deployment
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });