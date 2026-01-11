const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Integration Tests: Full System", function () {
  let productRegistry, ecoToken, rewardManager;
  let owner, farmer, customer;

  beforeEach(async function () {
    [owner, farmer, customer] = await ethers.getSigners();
    
    // Deploy all contracts
    const ProductRegistry = await ethers.getContractFactory("ProductRegistry");
    productRegistry = await ProductRegistry.deploy();
    await productRegistry.waitForDeployment();
    
    const EcoLoyaltyToken = await ethers.getContractFactory("EcoLoyaltyToken");
    ecoToken = await EcoLoyaltyToken.deploy();
    await ecoToken.waitForDeployment();
    
    const RewardManager = await ethers.getContractFactory("RewardManager");
    rewardManager = await RewardManager.deploy(
      await ecoToken.getAddress(),
      await productRegistry.getAddress()
    );
    await rewardManager.waitForDeployment();
    
    // Setup roles
    await ecoToken.grantMinterRole(await rewardManager.getAddress());
    await ecoToken.grantBurnerRole(await rewardManager.getAddress());
    await productRegistry.grantRegistrarRole(farmer.address);
  });

  describe("Complete Product Journey", function () {
    it("Should handle full product lifecycle", async function () {
      // Step 1: Farmer registers product
      const hash = ethers.keccak256(ethers.toUtf8Bytes("morot-001"));
      await productRegistry.connect(farmer).registerProduct(
        "Ekologisk Morot",
        "Grönsaker",
        hash
      );

      // Step 2: Add all stages
      const certHash = ethers.keccak256(ethers.toUtf8Bytes("krav-cert"));
      await productRegistry.connect(farmer).addStage(1, "Odlad", "Skåne", certHash, 50);
      await productRegistry.connect(farmer).addStage(1, "Skördad", "Skåne", certHash, 20);
      await productRegistry.connect(farmer).addStage(1, "Transporterad", "Stockholm", certHash, 30);
      await productRegistry.connect(farmer).addStage(1, "Levererad", "Kund", certHash, 20);

      // Verify product
      const product = await productRegistry.getProduct(1);
      expect(product.name).to.equal("Ekologisk Morot");
      
      const history = await productRegistry.getProductHistory(1);
      expect(history.length).to.equal(4);
      
      const totalCarbon = await productRegistry.getTotalCarbonFootprint(1);
      expect(totalCarbon).to.equal(120);

      // Step 3: Customer gets rewarded
      await rewardManager.issueRewardsBatch(customer.address, [
        "local_product",
        "eco_certified",
        "low_carbon_meal"
      ]);

      const balance = await ecoToken.balanceOf(customer.address);
      expect(balance).to.equal(50);
    });
  });

  describe("Multiple Products & Customers", function () {
    it("Should handle multiple products and customers", async function () {
      const [, , customer1, customer2] = await ethers.getSigners();
      
      // Register 3 products
      const hash = ethers.keccak256(ethers.toUtf8Bytes("product"));
      await productRegistry.connect(farmer).registerProduct("Product 1", "Cat", hash);
      await productRegistry.connect(farmer).registerProduct("Product 2", "Cat", hash);
      await productRegistry.connect(farmer).registerProduct("Product 3", "Cat", hash);

      // Issue rewards to multiple customers
      await rewardManager.issueReward(customer1.address, "local_product");
      await rewardManager.issueReward(customer2.address, "eco_certified");
      await rewardManager.issueRewardsBatch(customer1.address, ["eco_certified", "low_carbon_meal"]);

      // Verify balances
      expect(await ecoToken.balanceOf(customer1.address)).to.equal(50); // 10 + 10 + 30
      expect(await ecoToken.balanceOf(customer2.address)).to.equal(10);

      // Verify total supply
      expect(await ecoToken.totalSupply()).to.equal(60);
    });
  });

  describe("Reward & Redemption Flow", function () {
    it("Should handle earn and burn cycle", async function () {
      // Earn tokens
      await rewardManager.issueRewardsBatch(customer.address, [
        "local_product",
        "eco_certified",
        "low_carbon_meal"
      ]);

      let balance = await ecoToken.balanceOf(customer.address);
      expect(balance).to.equal(50);

      // Redeem (burn) tokens
      await ecoToken.burn(customer.address, 30, "50 SEK rabatt");

      balance = await ecoToken.balanceOf(customer.address);
      expect(balance).to.equal(20);

      // Check stats
      const stats = await ecoToken.getUserStats(customer.address);
      expect(stats.earned).to.equal(50);
      expect(stats.redeemed).to.equal(30);
      expect(stats.balance).to.equal(20);
    });

    it("Should track multiple redemptions", async function () {
      // Earn 100 tokens
      await rewardManager.issueRewardsBatch(customer.address, ["local_product"]);
      await rewardManager.issueRewardsBatch(customer.address, ["local_product"]);
      await rewardManager.issueRewardsBatch(customer.address, ["local_product"]);
      await rewardManager.issueRewardsBatch(customer.address, ["local_product"]);
      await rewardManager.issueRewardsBatch(customer.address, ["local_product"]);

      // Multiple redemptions
      await ecoToken.burn(customer.address, 10, "Redemption 1");
      await ecoToken.burn(customer.address, 20, "Redemption 2");
      await ecoToken.burn(customer.address, 15, "Redemption 3");

      const stats = await ecoToken.getUserStats(customer.address);
      expect(stats.earned).to.equal(50);
      expect(stats.redeemed).to.equal(45);
      expect(stats.balance).to.equal(5);
    });
  });

  describe("Permission & Security", function () {
    it("Should enforce role-based access", async function () {
      const [, , unauthorized] = await ethers.getSigners();
      
      // Should fail: unauthorized cannot register product
      const hash = ethers.keccak256(ethers.toUtf8Bytes("test"));
      await expect(
        productRegistry.connect(unauthorized).registerProduct("Test", "Cat", hash)
      ).to.be.reverted;

      // Should fail: unauthorized cannot issue rewards
      await expect(
        rewardManager.connect(unauthorized).issueReward(customer.address, "local_product")
      ).to.be.reverted;

      // Should fail: unauthorized cannot mint tokens
      await expect(
        ecoToken.connect(unauthorized).mint(customer.address, 100, "test")
      ).to.be.reverted;
    });

    it("Should prevent unauthorized role grants", async function () {
      const [, , unauthorized] = await ethers.getSigners();
      
      await expect(
        productRegistry.connect(unauthorized).grantRegistrarRole(unauthorized.address)
      ).to.be.reverted;

      await expect(
        ecoToken.connect(unauthorized).grantMinterRole(unauthorized.address)
      ).to.be.reverted;

      await expect(
        rewardManager.connect(unauthorized).grantManagerRole(unauthorized.address)
      ).to.be.reverted;
    });
  });

  describe("Real-World Scenario: Weekly Shopping", function () {
    it("Should simulate a week of eco-shopping", async function () {
      // Setup products
      const hash = ethers.keccak256(ethers.toUtf8Bytes("product"));
      await productRegistry.connect(farmer).registerProduct("Morot", "Grönsaker", hash);
      await productRegistry.connect(farmer).registerProduct("Potatis", "Grönsaker", hash);
      await productRegistry.connect(farmer).registerProduct("Tomat", "Grönsaker", hash);

      // Day 1: Buy local + eco products
      await rewardManager.issueRewardsBatch(customer.address, ["local_product", "eco_certified"]);

      // Day 3: Buy low-carbon meal
      await rewardManager.issueRewardsBatch(customer.address, ["low_carbon_meal"]);

      // Day 5: Buy more eco products
      await rewardManager.issueRewardsBatch(customer.address, ["local_product", "eco_certified"]);

      // Day 7: Check total earned
      const balance = await ecoToken.balanceOf(customer.address);
      expect(balance).to.equal(70); // 20 + 30 + 20

      // Redeem 50 ECO for discount
      await ecoToken.burn(customer.address, 50, "50 SEK rabatt på nästa order");

      const finalBalance = await ecoToken.balanceOf(customer.address);
      expect(finalBalance).to.equal(20);
    });
  });

  describe("Gas Optimization Verification", function () {
    it("Should be efficient with batch operations", async function () {
      // Single issue (more gas)
      const tx1 = await rewardManager.issueReward(customer.address, "local_product");
      const receipt1 = await tx1.wait();
      
      // Batch issue (less gas per action)
      const tx2 = await rewardManager.issueRewardsBatch(customer.address, [
        "local_product",
        "eco_certified", 
        "low_carbon_meal"
      ]);
      const receipt2 = await tx2.wait();
      
      console.log("      Gas used (single):", receipt1.gasUsed.toString());
      console.log("      Gas used (batch):", receipt2.gasUsed.toString());
      console.log("      Gas per action (batch):", (receipt2.gasUsed / 3n).toString());
      
      // Batch should be more efficient per action
      expect(receipt2.gasUsed / 3n).to.be.lt(receipt1.gasUsed);
    });
  });
});