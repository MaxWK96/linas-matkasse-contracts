# Linas Matkasse - Web3 Supply Chain & Eco-Loyalty Platform

A blockchain-based supply chain tracking system with an integrated eco-loyalty token program for sustainable food retail.

![Solidity](https://img.shields.io/badge/Solidity-0.8.20-blue)
![Hardhat](https://img.shields.io/badge/Hardhat-2.19.0-yellow)
![License](https://img.shields.io/badge/license-MIT-green)

## Table of Contents

- [Overview](#overview)
- [Problem Statement](#problem-statement)
- [Solution](#solution)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Smart Contracts](#smart-contracts)
- [Token Economics](#token-economics)
- [Installation](#installation)
- [Testing](#testing)
- [Deployment](#deployment)
- [Security](#security)
- [Future Improvements](#future-improvements)
- [Project Structure](#project-structure)

---

## Overview

This project demonstrates a decentralized supply chain tracking system for Linas Matkasse (a Swedish meal-kit company concept) with an integrated non-transferable eco-loyalty token. The system tracks food products from farm to table while incentivizing sustainable consumer choices through blockchain technology.

**Note:** This is a student project built for learning purposes. The contracts are deployed on Polygon Amoy testnet.

**Deployed Contracts (Polygon Amoy Testnet):**
- ProductRegistry: `0x055d83CFE46E15349613566c8ddB065b4E1D57a5`
- EcoLoyaltyToken: `0x083ba3725f579FFeB01297Cb9A33bBc5Be4d16ff`
- RewardManager: `0x49E5DF81AE16Ec73b40dD9EA6C22e8513D327e50`

## 🌐 Frontend

**Live Demo:** https://linas-matkasse-maxkarlsson.netlify.app  
**Frontend Repository:** https://github.com/MaxWK96/linas-matkasse-frontend

---

## Problem Statement

### Current Challenges in Food Supply Chains:

1. **Lack of Transparency:** Consumers cannot easily verify product origins or sustainability claims
2. **Greenwashing:** Companies make eco-friendly claims without verifiable proof
3. **No Incentives:** Limited rewards for choosing sustainable products
4. **Data Silos:** Supply chain data is fragmented across multiple parties
5. **Trust Issues:** Third-party certifications are difficult to verify

---

## Solution

### Blockchain-Based Approach:

This project addresses these challenges using blockchain technology:

1. **Immutable Tracking:** Each product stage (planting, harvesting, transport, delivery) is recorded on-chain
2. **Transparent Certifications:** Cryptographic hashes of certificates stored on blockchain
3. **Carbon Footprint Tracking:** CO2 emissions tracked per supply chain stage
4. **Eco-Loyalty Tokens:** Non-transferable tokens reward sustainable choices
5. **MiCA Considerations:** Token design aims to avoid regulatory classification as a security

### Implemented Features:

- Supply chain transparency from farm to table
- Carbon footprint calculation per product
- Non-transferable loyalty tokens (soulbound-style)
- Batch reward issuance for gas efficiency
- Role-based access control
- Token expiry mechanism (individual batch tracking)

---

## Tech Stack

### Smart Contracts
- **Solidity** 0.8.20
- **Hardhat** 2.19.0 - Development framework
- **OpenZeppelin** 5.0.0 - Secure contract libraries
- **Ethers.js** 6.x - Blockchain interaction
- **Chai** - Testing framework

### Blockchain
- **Polygon Amoy Testnet** - Layer 2 test environment
- **Polygonscan** - Contract verification & block explorer

### Frontend (Separate Repository)
The frontend for this project is maintained in a separate repository for better organization.
- Vanilla JavaScript
- Ethers.js for Web3 integration
- Basic HTML/CSS UI

---

## 🏗️ Architecture

### System Overview
```
┌─────────────────┐
│   Frontend      │
│  (Vanilla JS)   │
└────────┬────────┘
         │
         │ Ethers.js
         ▼
┌─────────────────────────────────┐
│   Polygon Blockchain (Amoy)    │
│                                 │
│  ┌──────────────────────────┐  │
│  │  ProductRegistry         │  │
│  │  - Register products     │  │
│  │  - Track stages          │  │
│  │  - Calculate CO2         │  │
│  └──────────────────────────┘  │
│                                 │
│  ┌──────────────────────────┐  │
│  │  EcoLoyaltyToken         │  │
│  │  - Non-transferable      │  │
│  │  - 12-month expiry       │  │
│  │  - Mint/Burn functions   │  │
│  └──────────────────────────┘  │
│                                 │
│  ┌──────────────────────────┐  │
│  │  RewardManager           │  │
│  │  - Reward rules          │  │
│  │  - Batch issuance        │  │
│  │  - Token calculation     │  │
│  └──────────────────────────┘  │
└─────────────────────────────────┘
         │
         │ Off-chain
         ▼
┌─────────────────┐
│  PostgreSQL DB  │
│  (Private Data) │
│  - GPS coords   │
│  - Contracts    │
│  - Routes       │
└─────────────────┘
```

### Data Storage Strategy

**On-Chain (Public & Verifiable):**
- Product names and categories
- Stage timestamps and locations (generalized, e.g., "Skåne")
- Carbon footprint per stage
- Certification hashes
- Token balances and expiry

**Off-Chain (Private Database):**
- Exact GPS coordinates
- Supplier contracts
- Detailed transport routes
- Business-sensitive logistics

---

## 📝 Smart Contracts

### 1. ProductRegistry.sol

**Purpose:** Tracks products through their supply chain journey.

**Key Functions:**
```solidity
function registerProduct(string name, string category, bytes32 dataHash) 
    returns (uint256 productId)

function addStage(uint256 productId, string stageName, string location, 
    bytes32 certHash, uint256 carbonFootprint)

function getProductHistory(uint256 productId) 
    returns (Stage[] memory)

function getTotalCarbonFootprint(uint256 productId) 
    returns (uint256)
```

**Access Control:**
- `REGISTRAR_ROLE` - Can register products and add stages (backend service)
- `DEFAULT_ADMIN_ROLE` - Can grant/revoke roles (deployer)

**Events:**
```solidity
event ProductRegistered(uint256 indexed productId, string name, 
    string category, uint256 timestamp)

event StageAdded(uint256 indexed productId, string stageName, 
    string location, uint256 timestamp, uint256 carbonFootprint)
```

---

### 2. EcoLoyaltyToken.sol

**Purpose:** Non-transferable ERC20 token for eco-loyalty rewards.

**Key Features:**
- **Non-Transferable:** `transfer()`, `transferFrom()`, `approve()` revert
- **12-Month Expiry:** Each token batch expires 365 days after minting (FIFO burn)
- **Soulbound-Style:** Tokens tied to user's address

**Key Functions:**
```solidity
function mint(address user, uint256 amount, string reason) 
    onlyRole(MINTER_ROLE)

function burn(address user, uint256 amount, string redemption) 
    onlyRole(BURNER_ROLE)

function tokensExpired(address user) returns (bool)

function getUserStats(address user) 
    returns (uint256 earned, uint256 redeemed, uint256 balance)
```

**Access Control:**
- `MINTER_ROLE` - RewardManager contract
- `BURNER_ROLE` - RewardManager contract
- `DEFAULT_ADMIN_ROLE` - Can grant/revoke roles

**Why Non-Transferable?**
1. Aims to avoid financial instrument classification
2. Prevents token speculation and secondary markets
3. Ensures rewards go to actual customers
4. Simpler implementation for a proof-of-concept

---

### 3. RewardManager.sol

**Purpose:** Manages reward rules and issues tokens based on eco-actions.

**Default Reward Rules:**
```javascript
{
  "local_product": 10 ECO,      // Product from Sweden
  "eco_certified": 10 ECO,      // KRAV/EU Organic certified
  "low_carbon_meal": 30 ECO,    // Total CO2 < 150g
  "seasonal_product": 15 ECO,   // In-season produce
  "zero_waste_week": 100 ECO    // Special achievement
}
```

**Key Functions:**
```solidity
function setRewardRule(string actionType, uint256 tokenAmount, bool active)
    onlyRole(MANAGER_ROLE)

function issueReward(address user, string actionType)
    onlyRole(MANAGER_ROLE)

function issueRewardsBatch(address user, string[] actionTypes)
    onlyRole(MANAGER_ROLE)

function calculateProductRewards(uint256 productId) 
    returns (uint256)
```

**Gas Optimization:**
- `issueRewardsBatch()` saves ~40% gas vs. multiple `issueReward()` calls
- Single transaction for multiple eco-actions

---

## Token Economics

### Earning Tokens (Conceptual Value: 1 ECO ≈ 1 SEK)

| Action | Tokens | Example |
|--------|--------|---------|
| Local Product | +10 ECO | Carrots from Skåne |
| Eco-Certified | +10 ECO | KRAV certified |
| Low-Carbon Meal | +30 ECO | Total CO2 < 150g |
| Seasonal Product | +15 ECO | Strawberries in June |
| Zero Waste Week | +100 ECO | 7 days no waste |

### Potential Redemption Options (Concept)

| Reward | Cost | Description |
|--------|------|-------------|
| Discount | 50 ECO | Next order |
| Larger Discount | 100 ECO | Next order |
| Organic Product | 30 ECO | Free item |
| Charity Donation | 50 ECO | Environmental cause |

**Note:** Redemption would require integration with company's backend systems. This is a demonstration of the token mechanics.

### Token Lifecycle
```
Customer buys eco-certified carrots from Skåne
           ↓
Backend verifies: eco_certified + local_product
           ↓
RewardManager.issueRewardsBatch(customer, ["eco_certified", "local_product"])
           ↓
EcoLoyaltyToken.mint(customer, 20 ECO)
           ↓
Customer has 20 ECO (expires in 12 months)
           ↓
Customer redeems 20 ECO for discount
           ↓
EcoLoyaltyToken.burn(customer, 20 ECO)
```

---

## 🚀 Installation

### Prerequisites

- Node.js v18+ (v20 recommended)
- MetaMask browser extension
- Git

### Clone & Install
```bash
# Clone repository
git clone https://github.com/yourusername/linas-matkasse-web3.git
cd linas-matkasse-web3

# Install dependencies
npm install

# Create .env file
cp .env.example .env
# Add your PRIVATE_KEY and POLYGONSCAN_API_KEY
```

### Environment Variables
```bash
# .env
AMOY_RPC_URL=https://rpc-amoy.polygon.technology
PRIVATE_KEY=your_private_key_here
POLYGONSCAN_API_KEY=your_polygonscan_api_key
```

---

## Testing

### Run Tests
```bash
npx hardhat test
```

The test suite includes:
- ProductRegistry: Core supply chain functionality
- EcoLoyaltyToken: Token minting, burning, and expiry
- RewardManager: Reward rules and batch operations
- Integration: End-to-end scenarios

### Gas Reporting
```bash
npx hardhat test --reporter gas-reporter
```

**Note:** The token expiry logic was refactored to use batch tracking (FIFO), so some tests may need updates to match the new implementation.

---

## Deployment

### Local Testing
```bash
npx hardhat run scripts/deploy-and-test.js --network hardhat
```

### Testnet Deployment (Polygon Amoy)
```bash
# 1. Get testnet MATIC from faucet
# https://faucet.polygon.technology/

# 2. Configure .env file with private key and RPC URL

# 3. Deploy contracts
npx hardhat run scripts/deploy-testnet.js --network amoy

# 4. Verify contracts on Polygonscan (optional)
npx hardhat verify --network amoy <CONTRACT_ADDRESS>

# 5. Seed demo data (optional)
npx hardhat run scripts/seed-testnet.js --network amoy
```

The contracts are already deployed to Polygon Amoy testnet (see addresses in Overview section).

---

## Security

### Security Measures Implemented

1. **Access Control:**
   - Role-based permissions using OpenZeppelin's AccessControl
   - Separate roles for minting, burning, and registration
   - Only authorized addresses can perform privileged operations

2. **Reentrancy Protection:**
   - `ReentrancyGuard` on all state-changing functions
   - Follows checks-effects-interactions pattern

3. **Input Validation:**
   - Custom errors for gas efficiency
   - Validation on user inputs
   - Zero address checks

4. **Token Security:**
   - Non-transferable design prevents secondary markets
   - Individual batch expiry tracking (FIFO burn mechanism)
   - Transfer/approve functions explicitly revert

5. **Immutability:**
   - Contracts are NOT upgradeable
   - Contract addresses cannot be changed after deployment

### Important Notes

- This is a learning/demonstration project
- Uses well-audited OpenZeppelin libraries as a foundation
- Not audited by professional security firms
- Should not be used in production without thorough security review

---

## Future Improvements

Potential enhancements for this project:

1. **Backend Integration:**
   - REST API for product registration
   - Database for off-chain product metadata
   - Automated reward issuance based on purchases

2. **Enhanced Token System:**
   - Tiered rewards based on user engagement
   - Seasonal bonus campaigns
   - Referral rewards

3. **Supply Chain Features:**
   - IoT sensor integration for real-time tracking
   - GPS coordinates (stored off-chain for privacy)
   - Multi-party verification for stages

4. **User Interface:**
   - QR code scanning for product history
   - User dashboard for token balance and history
   - Mobile-responsive design

5. **Data Privacy:**
   - Zero-knowledge proofs for sensitive supplier data
   - Encrypted off-chain storage integration

6. **Scalability:**
   - Cross-chain bridge for other networks
   - Layer 2 optimizations
   - Batch processing for multiple products

---

## Project Structure

```
linas-contracts/
├── contracts/
│   ├── ProductRegistry.sol     # Supply chain tracking
│   ├── EcoLoyaltyToken.sol     # Non-transferable reward token
│   └── RewardManager.sol       # Reward logic and distribution
├── test/
│   ├── ProductRegistry.test.js
│   ├── EcoLoyaltyToken.test.js
│   ├── RewardManager.test.js
│   └── Integration.test.js
├── scripts/
│   ├── deploy.js
│   ├── deploy-testnet.js
│   └── seed-testnet.js
├── hardhat.config.js
├── package.json
└── README.md
```

---

## About

**Developer:** Max Karlsson
**Context:** Student project - Blockchain Development program at Medieinstitutet

This project demonstrates understanding of:
- Smart contract development with Solidity
- OpenZeppelin security patterns
- Hardhat development environment
- Role-based access control
- Token economics and mechanics
- Supply chain use cases for blockchain

---

## Acknowledgments

- OpenZeppelin for secure smart contract libraries
- Hardhat for development tools
- Polygon team for testnet infrastructure

---

## Contact

- **GitHub:** [MaxWK96](https://github.com/MaxWK96)
- **LinkedIn:** [maxkarlsson96](https://www.linkedin.com/in/maxkarlsson96/)
- **Email:** maaxxkarlsson@gmail.com
