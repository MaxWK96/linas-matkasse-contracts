const hre = require("hardhat");

async function main() {
  // REPLACE with your deployed addresses
  const PRODUCT_REGISTRY = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
  const ECO_TOKEN = "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512";
  const REWARD_MANAGER = "0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0";

  console.log("🧪 Quick Contract Tests\n");

  const [signer] = await hre.ethers.getSigners();
  
  const productRegistry = await hre.ethers.getContractAt("ProductRegistry", PRODUCT_REGISTRY);
  const ecoToken = await hre.ethers.getContractAt("EcoLoyaltyToken", ECO_TOKEN);
  const rewardManager = await hre.ethers.getContractAt("RewardManager", REWARD_MANAGER);

  // Test 1: Product count
  const count = await productRegistry.productCount();
  console.log("✅ Total products:", count.toString());

  // Test 2: Get product 1 (Morot)
  const product = await productRegistry.getProduct(1);
  console.log("✅ Product 1:", product.name);

  // Test 3: Get product history
  const history = await productRegistry.getProductHistory(1);
  console.log("✅ Product 1 stages:", history.length);

  // Test 4: Calculate total CO2
  const totalCarbon = await productRegistry.getTotalCarbonFootprint(1);
  console.log("✅ Product 1 CO2:", totalCarbon.toString(), "g");

  // Test 5: Token balance
  const balance = await ecoToken.balanceOf(signer.address);
  console.log("✅ Your ECO balance:", balance.toString());

  // Test 6: Token stats
  const stats = await ecoToken.getUserStats(signer.address);
  console.log("✅ Tokens earned:", stats.earned.toString());
  console.log("✅ Tokens redeemed:", stats.redeemed.toString());

  // Test 7: Reward rules
  const rule = await rewardManager.getRewardRule("local_product");
  console.log("✅ Local product reward:", rule.tokenAmount.toString(), "ECO");

  console.log("\n🎉 All tests passed!\n");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });