// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title EcoLoyaltyToken
 * @notice Non-transferable ERC20 token for eco-loyalty rewards program
 * @dev Tokens cannot be transferred between users (soulbound-style implementation)
 */
contract EcoLoyaltyToken is ERC20, AccessControl, ReentrancyGuard {

    bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");
    bytes32 public constant BURNER_ROLE = keccak256("BURNER_ROLE");

    uint256 public constant TOKEN_EXPIRY_DURATION = 365 days;

    // Track individual token batch expiries for proper accounting
    struct TokenBatch {
        uint256 amount;
        uint256 expiryTimestamp;
    }

    mapping(address => TokenBatch[]) private userTokenBatches;
    mapping(address => uint256) public totalEarned;
    mapping(address => uint256) public totalRedeemed;

    event TokensMinted(
        address indexed user,
        uint256 amount,
        string reason,
        uint256 timestamp
    );

    event TokensBurned(
        address indexed user,
        uint256 amount,
        string redemption,
        uint256 timestamp
    );

    event TokensExpired(
        address indexed user,
        uint256 amount,
        uint256 timestamp
    );

    error TokensAreNonTransferable();
    error InsufficientBalance();
    error TokensHaveExpired();

    constructor() ERC20("Linas Eco Token", "ECO") {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(MINTER_ROLE, msg.sender);
        _grantRole(BURNER_ROLE, msg.sender);
    }

    /**
     * @notice Mint tokens to a user
     * @param _user User address
     * @param _amount Amount to mint
     * @param _reason Reason for minting (logged in event)
     */
    function mint(
        address _user,
        uint256 _amount,
        string memory _reason
    ) external onlyRole(MINTER_ROLE) nonReentrant {
        require(_user != address(0), "Cannot mint to zero address");
        require(_amount > 0, "Amount must be greater than zero");

        _mint(_user, _amount);

        // Each minting creates a new batch with its own expiry
        userTokenBatches[_user].push(TokenBatch({
            amount: _amount,
            expiryTimestamp: block.timestamp + TOKEN_EXPIRY_DURATION
        }));

        totalEarned[_user] += _amount;

        emit TokensMinted(_user, _amount, _reason, block.timestamp);
    }

    /**
     * @notice Burn tokens from a user (for redemptions)
     * @param _user User address
     * @param _amount Amount to burn
     * @param _redemption Redemption details (logged in event)
     */
    function burn(
        address _user,
        uint256 _amount,
        string memory _redemption
    ) external onlyRole(BURNER_ROLE) nonReentrant {
        require(_user != address(0), "Cannot burn from zero address");
        require(_amount > 0, "Amount must be greater than zero");

        if (balanceOf(_user) < _amount) {
            revert InsufficientBalance();
        }

        // Remove expired tokens first
        _cleanupExpiredTokens(_user);

        if (balanceOf(_user) < _amount) {
            revert TokensHaveExpired();
        }

        // Burn from oldest batches first (FIFO)
        uint256 remaining = _amount;
        TokenBatch[] storage batches = userTokenBatches[_user];

        for (uint256 i = 0; i < batches.length && remaining > 0; i++) {
            if (batches[i].amount > 0) {
                uint256 burnAmount = batches[i].amount > remaining ? remaining : batches[i].amount;
                batches[i].amount -= burnAmount;
                remaining -= burnAmount;
            }
        }

        _burn(_user, _amount);
        totalRedeemed[_user] += _amount;

        emit TokensBurned(_user, _amount, _redemption, block.timestamp);
    }

    /**
     * @dev Internal function to clean up expired token batches
     */
    function _cleanupExpiredTokens(address _user) private {
        TokenBatch[] storage batches = userTokenBatches[_user];
        uint256 expiredAmount = 0;

        for (uint256 i = 0; i < batches.length; i++) {
            if (block.timestamp > batches[i].expiryTimestamp && batches[i].amount > 0) {
                expiredAmount += batches[i].amount;
                batches[i].amount = 0;
            }
        }

        if (expiredAmount > 0) {
            _burn(_user, expiredAmount);
            emit TokensExpired(_user, expiredAmount, block.timestamp);
        }
    }
    
    // These override the ERC20 transfer functions to make tokens non-transferable
    function transfer(address, uint256)
        public
        pure
        override
        returns (bool)
    {
        revert TokensAreNonTransferable();
    }

    function transferFrom(address, address, uint256)
        public
        pure
        override
        returns (bool)
    {
        revert TokensAreNonTransferable();
    }

    function approve(address, uint256)
        public
        pure
        override
        returns (bool)
    {
        revert TokensAreNonTransferable();
    }

    /**
     * @notice Check if user has any expired tokens
     * @param _user User address
     * @return hasExpired True if user has expired tokens
     */
    function tokensExpired(address _user) public view returns (bool hasExpired) {
        TokenBatch[] storage batches = userTokenBatches[_user];

        for (uint256 i = 0; i < batches.length; i++) {
            if (batches[i].amount > 0 && block.timestamp > batches[i].expiryTimestamp) {
                return true;
            }
        }

        return false;
    }

    /**
     * @notice Get the earliest expiry timestamp for user's tokens
     * @param _user User address
     * @return Earliest expiry timestamp (0 if no tokens)
     */
    function getExpiryTimestamp(address _user) external view returns (uint256) {
        TokenBatch[] storage batches = userTokenBatches[_user];
        uint256 earliestExpiry = type(uint256).max;

        for (uint256 i = 0; i < batches.length; i++) {
            if (batches[i].amount > 0 && batches[i].expiryTimestamp < earliestExpiry) {
                earliestExpiry = batches[i].expiryTimestamp;
            }
        }

        return earliestExpiry == type(uint256).max ? 0 : earliestExpiry;
    }

    /**
     * @notice Get user statistics
     * @param _user User address
     * @return earned Total tokens earned all time
     * @return redeemed Total tokens redeemed all time
     * @return balance Current active balance
     */
    function getUserStats(address _user)
        external
        view
        returns (uint256 earned, uint256 redeemed, uint256 balance)
    {
        return (totalEarned[_user], totalRedeemed[_user], balanceOf(_user));
    }
    
    // Admin functions for role management
    function grantMinterRole(address account)
        external
        onlyRole(DEFAULT_ADMIN_ROLE)
    {
        _grantRole(MINTER_ROLE, account);
    }

    function grantBurnerRole(address account)
        external
        onlyRole(DEFAULT_ADMIN_ROLE)
    {
        _grantRole(BURNER_ROLE, account);
    }

    function revokeMinterRole(address account)
        external
        onlyRole(DEFAULT_ADMIN_ROLE)
    {
        _revokeRole(MINTER_ROLE, account);
    }

    function revokeBurnerRole(address account)
        external
        onlyRole(DEFAULT_ADMIN_ROLE)
    {
        _revokeRole(BURNER_ROLE, account);
    }
}