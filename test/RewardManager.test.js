const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("RewardManager", function () {
  let productRegistry, ecoToken, rewardManager;
  let owner, manager, user;

  beforeEach(async function () {
    [owner, manager, user] = await ethers.getSigners();
    
    // Deploy ProductRegistry
    const ProductRegistry = await ethers.getContractFactory("ProductRegistry");
    productRegistry = await ProductRegistry.deploy();
    await productRegistry.waitForDeployment();
    
    // Deploy EcoLoyaltyToken
    const EcoLoyaltyToken = await ethers.getContractFactory("EcoLoyaltyToken");
    ecoToken = await EcoLoyaltyToken.deploy();
    await ecoToken.waitForDeployment();
    
    // Deploy RewardManager
    const RewardManager = await ethers.getContractFactory("RewardManager");
    rewardManager = await RewardManager.deploy(
      await ecoToken.getAddress(),
      await productRegistry.getAddress()
    );
    await rewardManager.waitForDeployment();
    
    // Grant roles
    await ecoToken.grantMinterRole(await rewardManager.getAddress());
    await ecoToken.grantBurnerRole(await rewardManager.getAddress());
    await rewardManager.grantManagerRole(manager.address);
  });

  describe("Deployment", function () {
    it("Should set correct token address", async function () {
      expect(await rewardManager.ecoToken()).to.equal(await ecoToken.getAddress());
    });

    it("Should set correct registry address", async function () {
      expect(await rewardManager.productRegistry()).to.equal(await productRegistry.getAddress());
    });

    it("Should initialize default reward rules", async function () {
      const ruleLocal = await rewardManager.getRewardRule("local_product");
      expect(ruleLocal.tokenAmount).to.equal(10);
      expect(ruleLocal.active).to.be.true;

      const ruleEco = await rewardManager.getRewardRule("eco_certified");
      expect(ruleEco.tokenAmount).to.equal(10);
      expect(ruleEco.active).to.be.true;

      const ruleLowCarbon = await rewardManager.getRewardRule("low_carbon_meal");
      expect(ruleLowCarbon.tokenAmount).to.equal(30);
      expect(ruleLowCarbon.active).to.be.true;
    });

    it("Should grant MANAGER_ROLE to deployer", async function () {
      const managerRole = await rewardManager.MANAGER_ROLE();
      expect(await rewardManager.hasRole(managerRole, owner.address)).to.be.true;
    });
  });

  describe("Reward Rules", function () {
    it("Should set a new reward rule", async function () {
      await expect(
        rewardManager.connect(manager).setRewardRule("new_action", 25, true)
      ).to.emit(rewardManager, "RewardRuleUpdated")
        .withArgs("new_action", 25, true);

      const rule = await rewardManager.getRewardRule("new_action");
      expect(rule.tokenAmount).to.equal(25);
      expect(rule.active).to.be.true;
    });

    it("Should update existing reward rule", async function () {
      await rewardManager.connect(manager).setRewardRule("local_product", 15, true);
      
      const rule = await rewardManager.getRewardRule("local_product");
      expect(rule.tokenAmount).to.equal(15);
    });

    it("Should deactivate a reward rule", async function () {
      await rewardManager.connect(manager).setRewardRule("local_product", 10, false);
      
      const rule = await rewardManager.getRewardRule("local_product");
      expect(rule.active).to.be.false;
    });

    it("Should fail if non-manager tries to set rule", async function () {
      await expect(
        rewardManager.connect(user).setRewardRule("test", 10, true)
      ).to.be.reverted;
    });
  });

  describe("Issue Single Reward", function () {
    it("Should issue reward successfully", async function () {
      await expect(
        rewardManager.connect(manager).issueReward(user.address, "local_product")
      ).to.emit(rewardManager, "RewardIssued");

      const balance = await ecoToken.balanceOf(user.address);
      expect(balance).to.equal(10);
    });

    it("Should fail with inactive rule", async function () {
      await rewardManager.connect(manager).setRewardRule("local_product", 10, false);
      
      await expect(
        rewardManager.connect(manager).issueReward(user.address, "local_product")
      ).to.be.revertedWithCustomError(rewardManager, "RewardRuleNotActive");
    });

    it("Should fail if non-manager tries to issue", async function () {
      await expect(
        rewardManager.connect(user).issueReward(user.address, "local_product")
      ).to.be.reverted;
    });

    it("Should update user total rewards", async function () {
      await rewardManager.connect(manager).issueReward(user.address, "local_product");
      
      expect(await rewardManager.getUserTotalRewards(user.address)).to.equal(10);
    });

    it("Should accumulate rewards correctly", async function () {
      await rewardManager.connect(manager).issueReward(user.address, "local_product");
      await rewardManager.connect(manager).issueReward(user.address, "eco_certified");
      
      expect(await rewardManager.getUserTotalRewards(user.address)).to.equal(20);
    });
  });

  describe("Issue Batch Rewards", function () {
    it("Should issue batch rewards successfully", async function () {
      const actions = ["local_product", "eco_certified", "low_carbon_meal"];
      
      await expect(
        rewardManager.connect(manager).issueRewardsBatch(user.address, actions)
      ).to.emit(rewardManager, "BatchRewardIssued");

      const balance = await ecoToken.balanceOf(user.address);
      expect(balance).to.equal(50); // 10 + 10 + 30
    });

    it("Should skip inactive rules in batch", async function () {
      await rewardManager.connect(manager).setRewardRule("eco_certified", 10, false);
      
      const actions = ["local_product", "eco_certified", "low_carbon_meal"];
      await rewardManager.connect(manager).issueRewardsBatch(user.address, actions);

      const balance = await ecoToken.balanceOf(user.address);
      expect(balance).to.equal(40); // 10 + 0 + 30
    });

    it("Should fail with empty actions array", async function () {
      await expect(
        rewardManager.connect(manager).issueRewardsBatch(user.address, [])
      ).to.be.reverted;
    });

    it("Should fail if all actions inactive", async function () {
      await rewardManager.connect(manager).setRewardRule("local_product", 10, false);
      
      await expect(
        rewardManager.connect(manager).issueRewardsBatch(user.address, ["local_product"])
      ).to.be.revertedWithCustomError(rewardManager, "InvalidAmount");
    });

    it("Should update total rewards for batch", async function () {
      const actions = ["local_product", "eco_certified"];
      await rewardManager.connect(manager).issueRewardsBatch(user.address, actions);
      
      expect(await rewardManager.getUserTotalRewards(user.address)).to.equal(20);
    });
  });

  describe("Calculate Product Rewards", function () {
    beforeEach(async function () {
      // Grant REGISTRAR_ROLE to owner
      await productRegistry.grantRegistrarRole(owner.address);
      
      // Create a low-carbon product
      const hash = ethers.keccak256(ethers.toUtf8Bytes("test-product"));
      await productRegistry.registerProduct("Test Product", "Category", hash);
      
      const certHash = ethers.keccak256(ethers.toUtf8Bytes("cert"));
      await productRegistry.addStage(1, "Stage 1", "Location", certHash, 50);
      await productRegistry.addStage(1, "Stage 2", "Location", certHash, 30);
    });

    it("Should calculate rewards for low-carbon product", async function () {
      const rewards = await rewardManager.calculateProductRewards(1);
      expect(rewards).to.equal(30); // Low carbon reward
    });

    it("Should return 0 for high-carbon product", async function () {
      // Add more stages to make it high-carbon
      const certHash = ethers.keccak256(ethers.toUtf8Bytes("cert"));
      await productRegistry.addStage(1, "Stage 3", "Location", certHash, 100);
      
      const rewards = await rewardManager.calculateProductRewards(1);
      expect(rewards).to.equal(0);
    });
  });

  describe("Access Control", function () {
    it("Should grant MANAGER_ROLE", async function () {
      await rewardManager.grantManagerRole(user.address);
      const managerRole = await rewardManager.MANAGER_ROLE();
      expect(await rewardManager.hasRole(managerRole, user.address)).to.be.true;
    });

    it("Should revoke MANAGER_ROLE", async function () {
      await rewardManager.grantManagerRole(user.address);
      await rewardManager.revokeManagerRole(user.address);
      const managerRole = await rewardManager.MANAGER_ROLE();
      expect(await rewardManager.hasRole(managerRole, user.address)).to.be.false;
    });

    it("Should fail if non-admin tries to grant role", async function () {
      await expect(
        rewardManager.connect(user).grantManagerRole(user.address)
      ).to.be.reverted;
    });
  });
});