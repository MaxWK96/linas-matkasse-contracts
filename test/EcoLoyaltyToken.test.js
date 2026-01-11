const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("EcoLoyaltyToken", function () {
  let ecoToken;
  let owner, minter, burner, user;

  beforeEach(async function () {
    [owner, minter, burner, user] = await ethers.getSigners();
    
    const EcoLoyaltyToken = await ethers.getContractFactory("EcoLoyaltyToken");
    ecoToken = await EcoLoyaltyToken.deploy();
    await ecoToken.waitForDeployment();
    
    // Grant roles
    await ecoToken.grantMinterRole(minter.address);
    await ecoToken.grantBurnerRole(burner.address);
  });

  describe("Deployment", function () {
    it("Should set correct name and symbol", async function () {
      expect(await ecoToken.name()).to.equal("Linas Eco Token");
      expect(await ecoToken.symbol()).to.equal("ECO");
    });

    it("Should have 18 decimals", async function () {
      expect(await ecoToken.decimals()).to.equal(18);
    });

    it("Should start with 0 total supply", async function () {
      expect(await ecoToken.totalSupply()).to.equal(0);
    });

    it("Should grant MINTER_ROLE to deployer", async function () {
      const minterRole = await ecoToken.MINTER_ROLE();
      expect(await ecoToken.hasRole(minterRole, owner.address)).to.be.true;
    });
  });

  describe("Minting", function () {
    it("Should mint tokens successfully", async function () {
      await expect(
  ecoToken.connect(minter).mint(user.address, 100, "test_reward")
).to.emit(ecoToken, "TokensMinted");

      expect(await ecoToken.balanceOf(user.address)).to.equal(100);
    });

    it("Should fail if non-minter tries to mint", async function () {
      await expect(
        ecoToken.connect(user).mint(user.address, 100, "test")
      ).to.be.reverted;
    });

    it("Should update total earned", async function () {
      await ecoToken.connect(minter).mint(user.address, 100, "reward1");
      await ecoToken.connect(minter).mint(user.address, 50, "reward2");

      expect(await ecoToken.totalEarned(user.address)).to.equal(150);
    });

    it("Should set expiry timestamp", async function () {
      await ecoToken.connect(minter).mint(user.address, 100, "test");

      const expiry = await ecoToken.getExpiryTimestamp(user.address);
      expect(expiry).to.be.gt(0);
    });

    it("Should create separate batches with individual expiries", async function () {
      await ecoToken.connect(minter).mint(user.address, 100, "test1");
      const expiry1 = await ecoToken.getExpiryTimestamp(user.address);

      await time.increase(30 * 24 * 60 * 60); // 30 days

      await ecoToken.connect(minter).mint(user.address, 50, "test2");

      // getExpiryTimestamp returns EARLIEST expiry, so should still be expiry1
      const currentExpiry = await ecoToken.getExpiryTimestamp(user.address);
      expect(currentExpiry).to.equal(expiry1);

      // Total balance should be both batches
      expect(await ecoToken.balanceOf(user.address)).to.equal(150);
    });
  });

  describe("Burning", function () {
    beforeEach(async function () {
      await ecoToken.connect(minter).mint(user.address, 100, "initial");
    });

    it("Should burn tokens successfully", async function () {
      await expect(
  ecoToken.connect(burner).burn(user.address, 50, "redemption")
).to.emit(ecoToken, "TokensBurned");

      expect(await ecoToken.balanceOf(user.address)).to.equal(50);
    });

    it("Should fail if non-burner tries to burn", async function () {
      await expect(
        ecoToken.connect(user).burn(user.address, 50, "test")
      ).to.be.reverted;
    });

    it("Should fail with insufficient balance", async function () {
      await expect(
        ecoToken.connect(burner).burn(user.address, 200, "test")
      ).to.be.revertedWithCustomError(ecoToken, "InsufficientBalance");
    });

    it("Should update total redeemed", async function () {
      await ecoToken.connect(burner).burn(user.address, 30, "redeem1");
      await ecoToken.connect(burner).burn(user.address, 20, "redeem2");

      expect(await ecoToken.totalRedeemed(user.address)).to.equal(50);
    });

    it("Should fail if tokens expired", async function () {
      // Fast forward 366 days
      await time.increase(366 * 24 * 60 * 60);

      await expect(
        ecoToken.connect(burner).burn(user.address, 50, "test")
      ).to.be.revertedWithCustomError(ecoToken, "TokensHaveExpired");
    });

    it("Should burn oldest tokens first (FIFO)", async function () {
      // Note: beforeEach already minted 100 to user, so we start with that

      // Mint second batch
      await ecoToken.connect(minter).mint(user.address, 50, "batch2");

      // Total balance should be 150 (100 from beforeEach + 50 new)
      expect(await ecoToken.balanceOf(user.address)).to.equal(150);

      // Burn 120 tokens - should take all of batch1 (100) and 20 from batch2
      await ecoToken.connect(burner).burn(user.address, 120, "redemption");

      // Should have 30 left (from batch2)
      expect(await ecoToken.balanceOf(user.address)).to.equal(30);
    });

    it("Should handle partial expiry correctly", async function () {
      // Mint batch 1 (will expire)
      await ecoToken.connect(minter).mint(user.address, 100, "batch1");

      // Fast forward 200 days
      await time.increase(200 * 24 * 60 * 60);

      // Mint batch 2 (won't expire yet)
      await ecoToken.connect(minter).mint(user.address, 50, "batch2");

      // Fast forward another 200 days (batch1 expired, batch2 still valid)
      await time.increase(200 * 24 * 60 * 60);

      // Try to burn 75 - should auto-cleanup batch1, then fail
      await expect(
        ecoToken.connect(burner).burn(user.address, 75, "test")
      ).to.be.revertedWithCustomError(ecoToken, "TokensHaveExpired");

      // Burning 50 or less should work (batch2 amount)
      await ecoToken.connect(burner).burn(user.address, 50, "test");
      expect(await ecoToken.balanceOf(user.address)).to.equal(0);
    });
  });

  describe("Non-Transferability", function () {
    beforeEach(async function () {
      await ecoToken.connect(minter).mint(user.address, 100, "test");
    });

    it("Should fail to transfer", async function () {
      await expect(
        ecoToken.connect(user).transfer(owner.address, 50)
      ).to.be.revertedWithCustomError(ecoToken, "TokensAreNonTransferable");
    });

    it("Should fail to transferFrom", async function () {
      await expect(
        ecoToken.connect(user).transferFrom(user.address, owner.address, 50)
      ).to.be.revertedWithCustomError(ecoToken, "TokensAreNonTransferable");
    });

    it("Should fail to approve", async function () {
      await expect(
        ecoToken.connect(user).approve(owner.address, 50)
      ).to.be.revertedWithCustomError(ecoToken, "TokensAreNonTransferable");
    });
  });

  describe("Token Expiry", function () {
    it("Should not be expired initially", async function () {
      await ecoToken.connect(minter).mint(user.address, 100, "test");
      expect(await ecoToken.tokensExpired(user.address)).to.be.false;
    });

    it("Should be expired after 365 days", async function () {
      await ecoToken.connect(minter).mint(user.address, 100, "test");
      
      await time.increase(366 * 24 * 60 * 60); // 366 days
      
      expect(await ecoToken.tokensExpired(user.address)).to.be.true;
    });

    it("Should return false for zero balance", async function () {
      expect(await ecoToken.tokensExpired(user.address)).to.be.false;
    });
  });

  describe("User Stats", function () {
    it("Should track stats correctly", async function () {
      await ecoToken.connect(minter).mint(user.address, 100, "earn1");
      await ecoToken.connect(minter).mint(user.address, 50, "earn2");
      await ecoToken.connect(burner).burn(user.address, 30, "redeem1");

      const stats = await ecoToken.getUserStats(user.address);
      expect(stats.earned).to.equal(150);
      expect(stats.redeemed).to.equal(30);
      expect(stats.balance).to.equal(120);
    });
  });

  describe("Access Control", function () {
    it("Should grant MINTER_ROLE", async function () {
      await ecoToken.grantMinterRole(user.address);
      const minterRole = await ecoToken.MINTER_ROLE();
      expect(await ecoToken.hasRole(minterRole, user.address)).to.be.true;
    });

    it("Should revoke MINTER_ROLE", async function () {
      await ecoToken.grantMinterRole(user.address);
      await ecoToken.revokeMinterRole(user.address);
      const minterRole = await ecoToken.MINTER_ROLE();
      expect(await ecoToken.hasRole(minterRole, user.address)).to.be.false;
    });

    it("Should grant BURNER_ROLE", async function () {
      await ecoToken.grantBurnerRole(user.address);
      const burnerRole = await ecoToken.BURNER_ROLE();
      expect(await ecoToken.hasRole(burnerRole, user.address)).to.be.true;
    });

    it("Should fail if non-admin tries to grant role", async function () {
      await expect(
        ecoToken.connect(user).grantMinterRole(user.address)
      ).to.be.reverted;
    });
  });
});