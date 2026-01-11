const hre = require("hardhat");
const fs = require("fs");

async function main() {
  console.log("🌱 SEEDING DEMO DATA TO AMOY TESTNET\n");

  // Load deployed addresses
  if (!fs.existsSync("deployed-addresses-amoy.json")) {
    console.error("❌ No deployment found! Run deploy-testnet.js first.");
    process.exit(1);
  }

  const deployment = JSON.parse(fs.readFileSync("deployed-addresses-amoy.json", "utf8"));
  const { ProductRegistry, EcoLoyaltyToken, RewardManager } = deployment.contracts;

  console.log("📍 Using contracts:");
  console.log("   ProductRegistry:", ProductRegistry);
  console.log("   EcoLoyaltyToken:", EcoLoyaltyToken);
  console.log("   RewardManager:", RewardManager);
  console.log("");

  const [signer] = await hre.ethers.getSigners();
  console.log("👤 Seeding with account:", signer.address, "\n");

  // Get contract instances
  const productRegistry = await hre.ethers.getContractAt("ProductRegistry", ProductRegistry);
  const rewardManager = await hre.ethers.getContractAt("RewardManager", RewardManager);
  const ecoToken = await hre.ethers.getContractAt("EcoLoyaltyToken", EcoLoyaltyToken);

  // Product 1: Morot
  console.log("🥕 Creating: Ekologisk Morot");
  const carrotHash = hre.ethers.keccak256(hre.ethers.toUtf8Bytes("carrot-001"));
  let tx = await productRegistry.registerProduct("Ekologisk Morot", "Grönsaker", carrotHash);
  await tx.wait();
  console.log("   Registered");
  
  tx = await productRegistry.addStage(1, "Odlad", "Skåne, Sverige", hre.ethers.keccak256(hre.ethers.toUtf8Bytes("cert1")), 50);
  await tx.wait();
  tx = await productRegistry.addStage(1, "Skördad", "Skåne, Sverige", hre.ethers.keccak256(hre.ethers.toUtf8Bytes("cert2")), 20);
  await tx.wait();
  tx = await productRegistry.addStage(1, "Transporterad", "Helsingborg, Sverige", hre.ethers.keccak256(hre.ethers.toUtf8Bytes("cert3")), 30);
  await tx.wait();
  tx = await productRegistry.addStage(1, "Levererad", "Stockholm, Sverige", hre.ethers.keccak256(hre.ethers.toUtf8Bytes("cert4")), 20);
  await tx.wait();
  console.log("   ✅ 4 stages added\n");

  // Product 2: Potatis
  console.log("🥔 Creating: Ekologisk Potatis");
  const potatoHash = hre.ethers.keccak256(hre.ethers.toUtf8Bytes("potato-001"));
  tx = await productRegistry.registerProduct("Ekologisk Potatis", "Grönsaker", potatoHash);
  await tx.wait();
  
  tx = await productRegistry.addStage(2, "Odlad", "Småland, Sverige", hre.ethers.keccak256(hre.ethers.toUtf8Bytes("cert5")), 40);
  await tx.wait();
  tx = await productRegistry.addStage(2, "Skördad", "Småland, Sverige", hre.ethers.keccak256(hre.ethers.toUtf8Bytes("cert6")), 15);
  await tx.wait();
  tx = await productRegistry.addStage(2, "Transporterad", "Jönköping, Sverige", hre.ethers.keccak256(hre.ethers.toUtf8Bytes("cert7")), 25);
  await tx.wait();
  tx = await productRegistry.addStage(2, "Levererad", "Göteborg, Sverige", hre.ethers.keccak256(hre.ethers.toUtf8Bytes("cert8")), 15);
  await tx.wait();
  console.log("   ✅ 4 stages added\n");

  // Product 3: Tomat
  console.log("🍅 Creating: Ekologisk Tomat");
  const tomatoHash = hre.ethers.keccak256(hre.ethers.toUtf8Bytes("tomato-001"));
  tx = await productRegistry.registerProduct("Ekologisk Tomat", "Grönsaker", tomatoHash);
  await tx.wait();
  
  tx = await productRegistry.addStage(3, "Odlad", "Almería, Spanien", hre.ethers.keccak256(hre.ethers.toUtf8Bytes("cert9")), 80);
  await tx.wait();
  tx = await productRegistry.addStage(3, "Skördad", "Almería, Spanien", hre.ethers.keccak256(hre.ethers.toUtf8Bytes("cert10")), 20);
  await tx.wait();
  tx = await productRegistry.addStage(3, "Transporterad", "Malmö, Sverige", hre.ethers.keccak256(hre.ethers.toUtf8Bytes("cert11")), 320);
  await tx.wait();
  tx = await productRegistry.addStage(3, "Levererad", "Stockholm, Sverige", hre.ethers.keccak256(hre.ethers.toUtf8Bytes("cert12")), 30);
  await tx.wait();
  console.log("   ✅ 4 stages added\n");

  // Issue test rewards
  console.log("🎁 Issuing test rewards...");
  const balanceBefore = await ecoToken.balanceOf(signer.address);
  tx = await rewardManager.issueRewardsBatch(signer.address, ["local_product", "eco_certified", "low_carbon_meal"]);
  await tx.wait();
  const balanceAfter = await ecoToken.balanceOf(signer.address);
  console.log("   Balance before:", balanceBefore.toString(), "ECO");
  console.log("   Balance after:", balanceAfter.toString(), "ECO");
  console.log("   ✅ Earned:", (balanceAfter - balanceBefore).toString(), "ECO\n");

  console.log("🎉 SEEDING COMPLETE!\n");
  console.log("📊 Summary:");
  console.log("   ✅ 3 Products registered");
  console.log("   ✅ 12 Stages added");
  console.log("   ✅ Test rewards issued");
  console.log("\n🔗 View on Mumbai Polygonscan:");
  console.log("   " + deployment.explorers.ProductRegistry);
  console.log("");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });