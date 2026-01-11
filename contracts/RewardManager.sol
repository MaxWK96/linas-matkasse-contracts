// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./EcoLoyaltyToken.sol";
import "./ProductRegistry.sol";

/**
 * @title RewardManager
 * @notice Manages reward rules and issues tokens based on eco-friendly actions
 */
contract RewardManager is AccessControl, ReentrancyGuard {

    bytes32 public constant MANAGER_ROLE = keccak256("MANAGER_ROLE");

    EcoLoyaltyToken public ecoToken;
    ProductRegistry public productRegistry;

    struct RewardRule {
        string actionType;
        uint256 tokenAmount;
        bool active;
    }

    mapping(string => RewardRule) public rewardRules;
    mapping(address => uint256) public userTotalRewards;

    // Store product metadata for reward calculation
    mapping(uint256 => bool) public isLocalProduct;
    mapping(uint256 => bool) public isEcoCertified;

    event RewardRuleUpdated(
        string actionType,
        uint256 tokenAmount,
        bool active
    );

    event RewardIssued(
        address indexed user,
        string actionType,
        uint256 amount,
        uint256 timestamp
    );

    event BatchRewardIssued(
        address indexed user,
        uint256 totalAmount,
        uint256 actionsCount,
        uint256 timestamp
    );

    event ProductMetadataSet(
        uint256 indexed productId,
        bool isLocal,
        bool isEcoCert
    );

    error RewardRuleNotActive(string actionType);
    error InvalidAmount();
    error ContractNotSet();

    constructor(address _ecoToken, address _productRegistry) {
        require(_ecoToken != address(0), "Invalid token address");
        require(_productRegistry != address(0), "Invalid registry address");

        ecoToken = EcoLoyaltyToken(_ecoToken);
        productRegistry = ProductRegistry(_productRegistry);

        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(MANAGER_ROLE, msg.sender);

        // Default reward amounts (in ECO tokens)
        _setRewardRule("local_product", 10, true);
        _setRewardRule("eco_certified", 10, true);
        _setRewardRule("low_carbon_meal", 30, true);
        _setRewardRule("seasonal_product", 15, true);
        _setRewardRule("zero_waste_week", 100, true);
    }
    
    /**
     * @notice Set or update a reward rule
     * @param _actionType Action type (e.g., "local_product")
     * @param _tokenAmount Tokens to award
     * @param _active Whether rule is active
     */
    function setRewardRule(
        string memory _actionType,
        uint256 _tokenAmount,
        bool _active
    ) external onlyRole(MANAGER_ROLE) {
        _setRewardRule(_actionType, _tokenAmount, _active);
    }

    /**
     * @notice Set product metadata for reward calculations
     * @param _productId Product ID from ProductRegistry
     * @param _isLocal Whether product is locally sourced
     * @param _isEcoCert Whether product is eco-certified
     */
    function setProductMetadata(
        uint256 _productId,
        bool _isLocal,
        bool _isEcoCert
    ) external onlyRole(MANAGER_ROLE) {
        isLocalProduct[_productId] = _isLocal;
        isEcoCertified[_productId] = _isEcoCert;
        emit ProductMetadataSet(_productId, _isLocal, _isEcoCert);
    }
    
    function _setRewardRule(
        string memory _actionType,
        uint256 _tokenAmount,
        bool _active
    ) internal {
        require(bytes(_actionType).length > 0, "Invalid action type");
        
        rewardRules[_actionType] = RewardRule({
            actionType: _actionType,
            tokenAmount: _tokenAmount,
            active: _active
        });
        
        emit RewardRuleUpdated(_actionType, _tokenAmount, _active);
    }
    
    /**
     * @notice Issue a reward to a user for a specific action
     * @param _user User address
     * @param _actionType Action type
     */
    function issueReward(
        address _user,
        string memory _actionType
    ) external onlyRole(MANAGER_ROLE) nonReentrant {
        require(_user != address(0), "Invalid user address");

        RewardRule memory rule = rewardRules[_actionType];

        if (!rule.active) {
            revert RewardRuleNotActive(_actionType);
        }

        ecoToken.mint(_user, rule.tokenAmount, _actionType);
        userTotalRewards[_user] += rule.tokenAmount;

        emit RewardIssued(_user, _actionType, rule.tokenAmount, block.timestamp);
    }

    /**
     * @notice Issue multiple rewards in a single transaction (more gas efficient)
     * @param _user User address
     * @param _actionTypes Array of action types
     */
    function issueRewardsBatch(
        address _user,
        string[] memory _actionTypes
    ) external onlyRole(MANAGER_ROLE) nonReentrant {
        require(_user != address(0), "Invalid user address");
        require(_actionTypes.length > 0, "No actions provided");

        uint256 totalTokens = 0;

        for (uint256 i = 0; i < _actionTypes.length; i++) {
            RewardRule memory rule = rewardRules[_actionTypes[i]];

            if (rule.active) {
                totalTokens += rule.tokenAmount;
            }
        }

        if (totalTokens == 0) {
            revert InvalidAmount();
        }

        ecoToken.mint(_user, totalTokens, "batch_reward");
        userTotalRewards[_user] += totalTokens;

        emit BatchRewardIssued(
            _user,
            totalTokens,
            _actionTypes.length,
            block.timestamp
        );
    }
    
    /**
     * @notice Calculate potential rewards for a product based on its attributes
     * @param _productId Product ID from ProductRegistry
     * @return totalTokens Total tokens that could be earned
     */
    function calculateProductRewards(uint256 _productId)
        external
        view
        returns (uint256 totalTokens)
    {
        uint256 tokens = 0;

        // Check carbon footprint - products under 150g CO2 get rewarded
        uint256 totalCarbon = productRegistry.getTotalCarbonFootprint(_productId);
        if (totalCarbon < 150 && rewardRules["low_carbon_meal"].active) {
            tokens += rewardRules["low_carbon_meal"].tokenAmount;
        }

        // Check if product is locally sourced
        if (isLocalProduct[_productId] && rewardRules["local_product"].active) {
            tokens += rewardRules["local_product"].tokenAmount;
        }

        // Check if product is eco-certified (KRAV, EU Organic, etc.)
        if (isEcoCertified[_productId] && rewardRules["eco_certified"].active) {
            tokens += rewardRules["eco_certified"].tokenAmount;
        }

        return tokens;
    }
    
    /**
     * @notice Get reward rule information
     * @param _actionType Action type
     * @return RewardRule struct
     */
    function getRewardRule(string memory _actionType)
        external
        view
        returns (RewardRule memory)
    {
        return rewardRules[_actionType];
    }

    /**
     * @notice Get total rewards issued to a user
     * @param _user User address
     * @return Total rewards issued
     */
    function getUserTotalRewards(address _user)
        external
        view
        returns (uint256)
    {
        return userTotalRewards[_user];
    }

    // Admin functions for role management
    function grantManagerRole(address account)
        external
        onlyRole(DEFAULT_ADMIN_ROLE)
    {
        _grantRole(MANAGER_ROLE, account);
    }

    function revokeManagerRole(address account)
        external
        onlyRole(DEFAULT_ADMIN_ROLE)
    {
        _revokeRole(MANAGER_ROLE, account);
    }
}