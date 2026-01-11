const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("ProductRegistry", function () {
  let productRegistry;
  let owner, registrar, user;

  beforeEach(async function () {
    [owner, registrar, user] = await ethers.getSigners();
    
    const ProductRegistry = await ethers.getContractFactory("ProductRegistry");
    productRegistry = await ProductRegistry.deploy();
    await productRegistry.waitForDeployment();
    
    // Grant REGISTRAR_ROLE to registrar account
    const registrarRole = await productRegistry.REGISTRAR_ROLE();
    await productRegistry.grantRegistrarRole(registrar.address);
  });

  describe("Deployment", function () {
    it("Should set the right owner", async function () {
      const defaultAdminRole = await productRegistry.DEFAULT_ADMIN_ROLE();
      expect(await productRegistry.hasRole(defaultAdminRole, owner.address)).to.be.true;
    });

    it("Should grant REGISTRAR_ROLE to deployer", async function () {
      const registrarRole = await productRegistry.REGISTRAR_ROLE();
      expect(await productRegistry.hasRole(registrarRole, owner.address)).to.be.true;
    });

    it("Should start with product count 0", async function () {
      expect(await productRegistry.productCount()).to.equal(0);
    });
  });

  describe("Product Registration", function () {
    it("Should register a new product", async function () {
      const hash = ethers.keccak256(ethers.toUtf8Bytes("test-product"));
      
      await expect(
  productRegistry.connect(registrar).registerProduct("Test Product", "Test Category", hash)
).to.emit(productRegistry, "ProductRegistered");

      expect(await productRegistry.productCount()).to.equal(1);
    });

    it("Should fail if non-registrar tries to register", async function () {
      const hash = ethers.keccak256(ethers.toUtf8Bytes("test-product"));
      
      await expect(
        productRegistry.connect(user).registerProduct("Test", "Category", hash)
      ).to.be.reverted;
    });

    it("Should fail with empty name", async function () {
      const hash = ethers.keccak256(ethers.toUtf8Bytes("test-product"));
      
      await expect(
        productRegistry.connect(registrar).registerProduct("", "Category", hash)
      ).to.be.revertedWithCustomError(productRegistry, "InvalidProductData");
    });

    it("Should fail with empty category", async function () {
      const hash = ethers.keccak256(ethers.toUtf8Bytes("test-product"));
      
      await expect(
        productRegistry.connect(registrar).registerProduct("Product", "", hash)
      ).to.be.revertedWithCustomError(productRegistry, "InvalidProductData");
    });

    it("Should increment product count correctly", async function () {
      const hash = ethers.keccak256(ethers.toUtf8Bytes("test"));
      
      await productRegistry.connect(registrar).registerProduct("Product 1", "Cat", hash);
      expect(await productRegistry.productCount()).to.equal(1);
      
      await productRegistry.connect(registrar).registerProduct("Product 2", "Cat", hash);
      expect(await productRegistry.productCount()).to.equal(2);
      
      await productRegistry.connect(registrar).registerProduct("Product 3", "Cat", hash);
      expect(await productRegistry.productCount()).to.equal(3);
    });
  });

  describe("Stage Management", function () {
    beforeEach(async function () {
      const hash = ethers.keccak256(ethers.toUtf8Bytes("test-product"));
      await productRegistry.connect(registrar).registerProduct("Test Product", "Category", hash);
    });

    it("Should add a stage to product", async function () {
      const certHash = ethers.keccak256(ethers.toUtf8Bytes("cert-1"));
      
      await expect(
        productRegistry.connect(registrar).addStage(1, "Planted", "Skåne", certHash, 50)
      ).to.emit(productRegistry, "StageAdded");

      const history = await productRegistry.getProductHistory(1);
      expect(history.length).to.equal(1);
      expect(history[0].stageName).to.equal("Planted");
      expect(history[0].location).to.equal("Skåne");
      expect(history[0].carbonFootprint).to.equal(50);
    });

    it("Should add multiple stages", async function () {
      const certHash = ethers.keccak256(ethers.toUtf8Bytes("cert"));
      
      await productRegistry.connect(registrar).addStage(1, "Stage 1", "Location 1", certHash, 10);
      await productRegistry.connect(registrar).addStage(1, "Stage 2", "Location 2", certHash, 20);
      await productRegistry.connect(registrar).addStage(1, "Stage 3", "Location 3", certHash, 30);

      const history = await productRegistry.getProductHistory(1);
      expect(history.length).to.equal(3);
    });

    it("Should fail to add stage to non-existent product", async function () {
      const certHash = ethers.keccak256(ethers.toUtf8Bytes("cert"));
      
      await expect(
        productRegistry.connect(registrar).addStage(999, "Stage", "Location", certHash, 50)
      ).to.be.revertedWithCustomError(productRegistry, "ProductDoesNotExist");
    });

    it("Should fail with empty stage name", async function () {
      const certHash = ethers.keccak256(ethers.toUtf8Bytes("cert"));
      
      await expect(
        productRegistry.connect(registrar).addStage(1, "", "Location", certHash, 50)
      ).to.be.revertedWithCustomError(productRegistry, "InvalidStageData");
    });

    it("Should fail with empty location", async function () {
      const certHash = ethers.keccak256(ethers.toUtf8Bytes("cert"));
      
      await expect(
        productRegistry.connect(registrar).addStage(1, "Stage", "", certHash, 50)
      ).to.be.revertedWithCustomError(productRegistry, "InvalidStageData");
    });

    it("Should track actor correctly", async function () {
      const certHash = ethers.keccak256(ethers.toUtf8Bytes("cert"));
      await productRegistry.connect(registrar).addStage(1, "Stage", "Location", certHash, 50);

      const history = await productRegistry.getProductHistory(1);
      expect(history[0].actor).to.equal(registrar.address);
    });
  });

  describe("View Functions", function () {
    beforeEach(async function () {
      const hash = ethers.keccak256(ethers.toUtf8Bytes("test-product"));
      await productRegistry.connect(registrar).registerProduct("Morot", "Grönsaker", hash);
      
      const certHash = ethers.keccak256(ethers.toUtf8Bytes("cert"));
      await productRegistry.connect(registrar).addStage(1, "Planted", "Skåne", certHash, 50);
      await productRegistry.connect(registrar).addStage(1, "Harvested", "Skåne", certHash, 20);
      await productRegistry.connect(registrar).addStage(1, "Transported", "Stockholm", certHash, 30);
    });

    it("Should get product correctly", async function () {
      const product = await productRegistry.getProduct(1);
      expect(product.name).to.equal("Morot");
      expect(product.category).to.equal("Grönsaker");
      expect(product.exists).to.be.true;
    });

    it("Should get product history", async function () {
      const history = await productRegistry.getProductHistory(1);
      expect(history.length).to.equal(3);
    });

    it("Should get stage count", async function () {
      const count = await productRegistry.getStageCount(1);
      expect(count).to.equal(3);
    });

    it("Should calculate total carbon footprint", async function () {
      const total = await productRegistry.getTotalCarbonFootprint(1);
      expect(total).to.equal(100); // 50 + 20 + 30
    });

    it("Should fail to get non-existent product", async function () {
      await expect(
        productRegistry.getProduct(999)
      ).to.be.revertedWithCustomError(productRegistry, "ProductDoesNotExist");
    });
  });

  describe("Access Control", function () {
    it("Should grant REGISTRAR_ROLE", async function () {
      const registrarRole = await productRegistry.REGISTRAR_ROLE();
      
      await productRegistry.grantRegistrarRole(user.address);
      expect(await productRegistry.hasRole(registrarRole, user.address)).to.be.true;
    });

    it("Should revoke REGISTRAR_ROLE", async function () {
      const registrarRole = await productRegistry.REGISTRAR_ROLE();
      
      await productRegistry.grantRegistrarRole(user.address);
      await productRegistry.revokeRegistrarRole(user.address);
      expect(await productRegistry.hasRole(registrarRole, user.address)).to.be.false;
    });

    it("Should fail if non-admin tries to grant role", async function () {
      await expect(
        productRegistry.connect(user).grantRegistrarRole(user.address)
      ).to.be.reverted;
    });
  });
});