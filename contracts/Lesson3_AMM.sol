// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

// ══════════════════════════════════════════════════════════════════════
//  LESSON 3 — Constant-Product AMM  (x × y = k)
//
//  This is the core of Uniswap V2, SushiSwap, and most DEXs.
//
//  Invariant:  tokenReserve × ethReserve = k   (constant)
//
//  When someone buys tokens with ETH:
//    newEthReserve   = ethReserve + ethIn
//    newTokenReserve = k / newEthReserve
//    tokensOut       = tokenReserve - newTokenReserve
//
//  Price = ethReserve / tokenReserve   (ETH per token)
//
//  Key difference from bonding curve:
//    Bonding curve: price follows a FORMULA (always predictable)
//    AMM: price emerges from RESERVES (changes with every trade)
//
//  pump.fun combines BOTH:
//    Phase 1 (bonding curve): price rises as tokens sell
//    Phase 2 (AMM/DEX):      once fully funded, migrate to Raydium/Uniswap
// ══════════════════════════════════════════════════════════════════════

interface IERC20 {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function transfer(address to, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
}

contract AMM {

    // ── State ───────────────────────────────────────────────────────
    IERC20 public token;
    address public owner;

    uint256 public tokenReserve;
    uint256 public ethReserve;

    // LP (liquidity provider) shares
    uint256 public totalShares;
    mapping(address => uint256) public shares;

    uint256 public constant FEE_BPS = 30; // 0.3% fee (like Uniswap V2)

    // ── Events ──────────────────────────────────────────────────────
    event LiquidityAdded  (address indexed provider, uint256 ethIn, uint256 tokensIn, uint256 sharesIssued);
    event LiquidityRemoved(address indexed provider, uint256 ethOut, uint256 tokensOut, uint256 sharesBurned);
    event SwapETHForToken (address indexed buyer, uint256 ethIn, uint256 tokensOut);
    event SwapTokenForETH (address indexed seller, uint256 tokensIn, uint256 ethOut);

    constructor(address _token) {
        token = IERC20(_token);
        owner = msg.sender;
    }

    // ── Core AMM math ────────────────────────────────────────────────

    /// @notice How many tokens come out when putting `ethIn` ETH in.
    /// Formula: tokensOut = tokenReserve - k / (ethReserve + ethIn × (1 - fee))
    function getTokensForEth(uint256 ethIn) public view returns (uint256) {
        require(ethReserve > 0 && tokenReserve > 0, "pool empty");
        uint256 ethInAfterFee = ethIn * (10000 - FEE_BPS) / 10000;
        uint256 k             = ethReserve * tokenReserve;
        uint256 newEthReserve = ethReserve + ethInAfterFee;
        uint256 newTokenRes   = k / newEthReserve;
        return tokenReserve - newTokenRes;
    }

    /// @notice How much ETH comes out when putting `tokensIn` tokens in.
    function getEthForTokens(uint256 tokensIn) public view returns (uint256) {
        require(ethReserve > 0 && tokenReserve > 0, "pool empty");
        uint256 tokensInAfterFee = tokensIn * (10000 - FEE_BPS) / 10000;
        uint256 k                = ethReserve * tokenReserve;
        uint256 newTokenReserve  = tokenReserve + tokensInAfterFee;
        uint256 newEthReserve    = k / newTokenReserve;
        return ethReserve - newEthReserve;
    }

    /// @notice Current spot price: how much ETH per 1 token
    function spotPrice() external view returns (uint256) {
        if (tokenReserve == 0) return 0;
        return (ethReserve * 1e18) / tokenReserve;  // scaled by 1e18
    }

    // ── Add liquidity ────────────────────────────────────────────────

    /// @notice Add ETH + tokens to the pool. Receive LP shares.
    /// First LP sets the ratio. Subsequent LPs must match existing ratio.
    function addLiquidity(uint256 tokenAmount) external payable returns (uint256 sharesIssued) {
        require(msg.value > 0 && tokenAmount > 0, "amounts must be > 0");

        if (totalShares == 0) {
            // First liquidity provider sets the price
            ethReserve   = msg.value;
            tokenReserve = tokenAmount;
            sharesIssued = msg.value; // shares = ETH deposited (bootstrap)
        } else {
            // Must maintain existing ratio: tokens/ETH = tokenReserve/ethReserve
            uint256 requiredTokens = (msg.value * tokenReserve) / ethReserve;
            require(tokenAmount >= requiredTokens, "token ratio mismatch");

            sharesIssued  = (msg.value * totalShares) / ethReserve;
            ethReserve   += msg.value;
            tokenReserve += tokenAmount;
        }

        totalShares      += sharesIssued;
        shares[msg.sender] += sharesIssued;

        token.transferFrom(msg.sender, address(this), tokenAmount);
        emit LiquidityAdded(msg.sender, msg.value, tokenAmount, sharesIssued);
    }

    // ── Remove liquidity ─────────────────────────────────────────────

    /// @notice Burn LP shares to get proportional ETH + tokens back.
    function removeLiquidity(uint256 sharesToBurn) external returns (uint256 ethOut, uint256 tokensOut) {
        require(shares[msg.sender] >= sharesToBurn, "not enough shares");
        require(totalShares > 0, "no liquidity");

        ethOut    = (ethReserve   * sharesToBurn) / totalShares;
        tokensOut = (tokenReserve * sharesToBurn) / totalShares;

        shares[msg.sender] -= sharesToBurn;
        totalShares        -= sharesToBurn;
        ethReserve         -= ethOut;
        tokenReserve       -= tokensOut;

        payable(msg.sender).transfer(ethOut);
        token.transfer(msg.sender, tokensOut);

        emit LiquidityRemoved(msg.sender, ethOut, tokensOut, sharesToBurn);
    }

    // ── Swap ETH → Token ─────────────────────────────────────────────

    function swapETHForToken(uint256 minTokensOut) external payable {
        require(msg.value > 0, "send ETH");
        uint256 tokensOut = getTokensForEth(msg.value);
        require(tokensOut >= minTokensOut, "slippage exceeded");

        ethReserve   += msg.value;
        tokenReserve -= tokensOut;

        token.transfer(msg.sender, tokensOut);
        emit SwapETHForToken(msg.sender, msg.value, tokensOut);
    }

    // ── Swap Token → ETH ─────────────────────────────────────────────

    function swapTokenForETH(uint256 tokensIn, uint256 minEthOut) external {
        require(tokensIn > 0, "send tokens");
        uint256 ethOut = getEthForTokens(tokensIn);
        require(ethOut >= minEthOut, "slippage exceeded");

        tokenReserve += tokensIn;
        ethReserve   -= ethOut;

        token.transferFrom(msg.sender, address(this), tokensIn);
        payable(msg.sender).transfer(ethOut);
        emit SwapTokenForETH(msg.sender, tokensIn, ethOut);
    }
}
