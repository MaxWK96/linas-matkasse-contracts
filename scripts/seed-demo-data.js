const hre = require("hardhat");

async function main() {
  console.log("🌱 Seeding demo data...\n");

  // Get contract addresses from previous deployment
  // NOTE: Replace these with actual addresses after deployment!
  const PRODUCT_REGISTRY_ADDRESS = process.env.PRODUCT_REGISTRY_ADDRESS || "0x5FbDB2315678afecb367f032d93F642f64180aa3";
  const ECO_TOKEN_ADDRESS = process.env.ECO_TOKEN_ADDRESS || "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512";
  const REWARD_MANAGER_ADDRESS = process.env.REWARD_MANAGER_ADDRESS || "0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0";

  if (PRODUCT_REGISTRY_ADDRESS === "REPLACE_ME") {
    console.error("❌ Please set contract addresses first!");
    console.log("\nRun: node scripts/deploy.js");
    console.log("Then copy addresses to seed-demo-data.js\n");
    process.exit(1);
  }

  // Get signer
  const [signer] = await hre.ethers.getSigners();
  console.log("👤 Seeding with account:", signer.address, "\n");

  // Get contract instances
  const productRegistry = await hre.ethers.getContractAt("ProductRegistry", PRODUCT_REGISTRY_ADDRESS);
  const rewardManager = await hre.ethers.getContractAt("RewardManager", REWARD_MANAGER_ADDRESS);
  const ecoToken = await hre.ethers.getContractAt("EcoLoyaltyToken", ECO_TOKEN_ADDRESS);

  // ============================================
  // PRODUCT 1: EKOLOGISK MOROT
  // ============================================
  console.log("🥕 Registering: Ekologisk Morot...");
  
  const carrotHash = hre.ethers.keccak256(hre.ethers.toUtf8Bytes("carrot-batch-001"));
  const tx1 = await productRegistry.registerProduct("Ekologisk Morot", "Grönsaker", carrotHash);
  await tx1.wait();
  
  const carrotId = 1; // First product
  console.log("   Product ID:", carrotId);

  // Add stages för morot
  console.log("   Adding stages...");
  
  await (await productRegistry.addStage(
    carrotId,
    "Odlad",
    "Skåne, Sverige",
    hre.ethers.keccak256(hre.ethers.toUtf8Bytes("krav-cert-001")),
    50
  )).wait();
  
  await (await productRegistry.addStage(
    carrotId,
    "Skördad",
    "Skåne, Sverige",
    hre.ethers.keccak256(hre.ethers.toUtf8Bytes("harvest-cert-001")),
    20
  )).wait();
  
  await (await productRegistry.addStage(
    carrotId,
    "Transporterad till Lager",
    "Helsingborg, Sverige",
    hre.ethers.keccak256(hre.ethers.toUtf8Bytes("transport-cert-001")),
    30
  )).wait();
  
  await (await productRegistry.addStage(
    carrotId,
    "Levererad",
    "Stockholm, Sverige",
    hre.ethers.keccak256(hre.ethers.toUtf8Bytes("delivery-cert-001")),
    20
  )).wait();
  
  console.log("✅ Morot registered with 4 stages\n");

  // ============================================
  // PRODUCT 2: EKOLOGISK POTATIS
  // ============================================
  console.log("🥔 Registering: Ekologisk Potatis...");
  
  const potatoHash = hre.ethers.keccak256(hre.ethers.toUtf8Bytes("potato-batch-001"));
  const tx2 = await productRegistry.registerProduct("Ekologisk Potatis", "Grönsaker", potatoHash);
  await tx2.wait();
  
  const potatoId = 2;
  console.log("   Product ID:", potatoId);

  console.log("   Adding stages...");
  
  await (await productRegistry.addStage(
    potatoId,
    "Odlad",
    "Småland, Sverige",
    hre.ethers.keccak256(hre.ethers.toUtf8Bytes("krav-cert-002")),
    40
  )).wait();
  
  await (await productRegistry.addStage(
    potatoId,
    "Skördad",
    "Småland, Sverige",
    hre.ethers.keccak256(hre.ethers.toUtf8Bytes("harvest-cert-002")),
    15
  )).wait();
  
  await (await productRegistry.addStage(
    potatoId,
    "Transporterad till Lager",
    "Jönköping, Sverige",
    hre.ethers.keccak256(hre.ethers.toUtf8Bytes("transport-cert-002")),
    25
  )).wait();
  
  await (await productRegistry.addStage(
    potatoId,
    "Levererad",
    "Göteborg, Sverige",
    hre.ethers.keccak256(hre.ethers.toUtf8Bytes("delivery-cert-002")),
    15
  )).wait();
  
  console.log("✅ Potatis registered with 4 stages\n");

  // ============================================
  // PRODUCT 3: EKOLOGISK TOMAT
  // ============================================
  console.log("🍅 Registering: Ekologisk Tomat...");
  
  const tomatoHash = hre.ethers.keccak256(hre.ethers.toUtf8Bytes("tomato-batch-001"));
  const tx3 = await productRegistry.registerProduct("Ekologisk Tomat", "Grönsaker", tomatoHash);
  await tx3.wait();
  
  const tomatoId = 3;
  console.log("   Product ID:", tomatoId);

  console.log("   Adding stages...");
  
  await (await productRegistry.addStage(
    tomatoId,
    "Odlad",
    "Almería, Spanien",
    hre.ethers.keccak256(hre.ethers.toUtf8Bytes("eu-organic-001")),
    80
  )).wait();
  
  await (await productRegistry.addStage(
    tomatoId,
    "Skördad",
    "Almería, Spanien",
    hre.ethers.keccak256(hre.ethers.toUtf8Bytes("harvest-cert-003")),
    20
  )).wait();
  
  await (await productRegistry.addStage(
    tomatoId,
    "Transporterad till Sverige",
    "Malmö, Sverige",
    hre.ethers.keccak256(hre.ethers.toUtf8Bytes("transport-cert-003")),
    320
  )).wait();
  
  await (await productRegistry.addStage(
    tomatoId,
    "Levererad",
    "Stockholm, Sverige",
    hre.ethers.keccak256(hre.ethers.toUtf8Bytes("delivery-cert-003")),
    30
  )).wait();
  
  console.log("✅ Tomat registered with 4 stages\n");

  // ============================================
  // TEST: Issue rewards to deployer
  // ============================================
  console.log("🎁 Testing reward issuance...");
  
  const balanceBefore = await ecoToken.balanceOf(signer.address);
  console.log("   Balance before:", balanceBefore.toString(), "ECO");
  
  // Issue rewards för eco products
  await (await rewardManager.issueRewardsBatch(
    signer.address,
    ["local_product", "eco_certified", "low_carbon_meal"]
  )).wait();
  
  const balanceAfter = await ecoToken.balanceOf(signer.address);
  console.log("   Balance after:", balanceAfter.toString(), "ECO");
  console.log("   Earned:", (balanceAfter - balanceBefore).toString(), "ECO\n");

  // ============================================
  // SUMMARY
  // ============================================
  console.log("🎉 SEEDING COMPLETE!\n");
  console.log("📊 Summary:");
  console.log("   Products registered: 3");
  console.log("   Total stages: 12");
  console.log("   Tokens issued:", (balanceAfter - balanceBefore).toString(), "ECO");
  console.log("\n✅ Ready to test!\n");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });