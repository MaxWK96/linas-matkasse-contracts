// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title ProductRegistry
 * @notice Tracks products and their supply chain journey on blockchain
 * @dev Uses OpenZeppelin's AccessControl for role-based permissions
 */
contract ProductRegistry is AccessControl, ReentrancyGuard {

    bytes32 public constant REGISTRAR_ROLE = keccak256("REGISTRAR_ROLE");

    struct Product {
        uint256 id;
        string name;             // e.g., "Organic Carrots"
        string category;         // e.g., "Vegetables"
        bytes32 dataHash;        // hash of off-chain data for integrity verification
        bool exists;
        uint256 createdAt;
    }

    struct Stage {
        string stageName;        // e.g., "Planted", "Harvested", "Transported", "Delivered"
        uint256 timestamp;
        string location;         // generalized location (e.g., "Skåne, Sweden")
        address actor;           // who logged this stage (farmer, transporter, etc)
        bytes32 certificationHash; // hash of certification documents (KRAV, EU Organic, etc)
        uint256 carbonFootprint; // CO2 in grams for this stage
    }

    mapping(uint256 => Product) public products;
    mapping(uint256 => Stage[]) public productStages;

    uint256 public productCount;

    event ProductRegistered(
        uint256 indexed productId,
        string name,
        string category,
        uint256 timestamp
    );

    event StageAdded(
        uint256 indexed productId,
        string stageName,
        string location,
        uint256 timestamp,
        uint256 carbonFootprint
    );

    error ProductDoesNotExist(uint256 productId);
    error ProductAlreadyExists(uint256 productId);
    error InvalidProductData();
    error InvalidStageData();
    error UnauthorizedAccess();

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(REGISTRAR_ROLE, msg.sender);
    }

    /**
     * @notice Register a new product in the supply chain
     * @param _name Product name
     * @param _category Product category
     * @param _dataHash Hash of off-chain data
     * @return productId The new product ID
     */
    function registerProduct(
        string memory _name,
        string memory _category,
        bytes32 _dataHash
    ) external onlyRole(REGISTRAR_ROLE) nonReentrant returns (uint256) {
        if (bytes(_name).length == 0 || bytes(_category).length == 0) {
            revert InvalidProductData();
        }

        productCount++;
        uint256 newProductId = productCount;

        products[newProductId] = Product({
            id: newProductId,
            name: _name,
            category: _category,
            dataHash: _dataHash,
            exists: true,
            createdAt: block.timestamp
        });

        emit ProductRegistered(newProductId, _name, _category, block.timestamp);

        return newProductId;
    }

    /**
     * @notice Add a new stage to the product's supply chain journey
     * @param _productId Product ID
     * @param _stageName Stage name (e.g., "Harvested")
     * @param _location Location (e.g., "Skåne, Sweden")
     * @param _certHash Hash of certification document
     * @param _carbonFootprint CO2 in grams
     */
    function addStage(
        uint256 _productId,
        string memory _stageName,
        string memory _location,
        bytes32 _certHash,
        uint256 _carbonFootprint
    ) external onlyRole(REGISTRAR_ROLE) nonReentrant {
        if (!products[_productId].exists) {
            revert ProductDoesNotExist(_productId);
        }

        if (bytes(_stageName).length == 0 || bytes(_location).length == 0) {
            revert InvalidStageData();
        }

        productStages[_productId].push(Stage({
            stageName: _stageName,
            timestamp: block.timestamp,
            location: _location,
            actor: msg.sender,
            certificationHash: _certHash,
            carbonFootprint: _carbonFootprint
        }));

        emit StageAdded(
            _productId,
            _stageName,
            _location,
            block.timestamp,
            _carbonFootprint
        );
    }

    /**
     * @notice Get all information about a product
     * @param _productId Product ID
     * @return Product struct
     */
    function getProduct(uint256 _productId) 
        external 
        view 
        returns (Product memory) 
    {
        if (!products[_productId].exists) {
            revert ProductDoesNotExist(_productId);
        }
        return products[_productId];
    }
    
    /**
     * @notice Get all stages for a product's supply chain journey
     * @param _productId Product ID
     * @return Array of Stage structs
     */
    function getProductHistory(uint256 _productId)
        external
        view
        returns (Stage[] memory)
    {
        if (!products[_productId].exists) {
            revert ProductDoesNotExist(_productId);
        }
        return productStages[_productId];
    }

    /**
     * @notice Count number of stages for a product
     * @param _productId Product ID
     * @return Number of stages
     */
    function getStageCount(uint256 _productId)
        external
        view
        returns (uint256)
    {
        return productStages[_productId].length;
    }

    /**
     * @notice Calculate total CO2 emissions for a product
     * @param _productId Product ID
     * @return Total carbon footprint in grams
     */
    function getTotalCarbonFootprint(uint256 _productId)
        external
        view
        returns (uint256)
    {
        if (!products[_productId].exists) {
            revert ProductDoesNotExist(_productId);
        }

        uint256 total = 0;
        Stage[] memory stages = productStages[_productId];

        for (uint256 i = 0; i < stages.length; i++) {
            total += stages[i].carbonFootprint;
        }

        return total;
    }

    /**
     * @notice Grant REGISTRAR_ROLE to an address (e.g., backend service)
     */
    function grantRegistrarRole(address account)
        external
        onlyRole(DEFAULT_ADMIN_ROLE)
    {
        _grantRole(REGISTRAR_ROLE, account);
    }

    /**
     * @notice Revoke REGISTRAR_ROLE from an address
     */
    function revokeRegistrarRole(address account)
        external
        onlyRole(DEFAULT_ADMIN_ROLE)
    {
        _revokeRole(REGISTRAR_ROLE, account);
    }
}