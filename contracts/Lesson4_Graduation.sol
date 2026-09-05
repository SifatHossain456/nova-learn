// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

// ══════════════════════════════════════════════════════════════════════
//  LESSON 4 — Graduation: from bonding curve to AMM pool
//
//  The pump.fun pattern, end to end, in ONE contract.
//
//  Phase 1 — CURVE.  A token is born on a linear bonding curve that
//  reuses the exact Lesson 1 math:
//      priceAt(supply) = BASE_PRICE + SLOPE × supply
//      buy cost        = the area under the line (getBuyCost)
//  The contract deploys its own ERC-20 (LaunchToken from Lesson 2) and,
//  because LaunchToken gates mint()/burn() behind onlyFactory, becomes
//  the token's sole issuer — exactly like TokenFactory is for its tokens.
//
//  Phase 2 — GRADUATED.  Once the curve sells out its SUPPLY_CAP it
//  "graduates" and the contract changes personality:
//      · the curve freezes — buy()/sell() against the formula revert
//      · the ETH raised + a freshly minted token reserve seed a pool
//      · the pool trades on the Lesson 3 invariant x × y = k (0.3% fee)
//      · trading continues — swapETHForTokens() / swapTokensForETH()
//
//  Why seed the pool with a token reserve at all?  PRICE CONTINUITY.
//  Early buyers should not wake up after graduation to a crashed price.
//  The reserve is sized so the pool opens at the curve's final price:
//      poolTokens = fullRaise / priceAt(SUPPLY_CAP)
//
//  With BASE=0.001 ETH, SLOPE=0.0001 ETH, SUPPLY_CAP=1000 tokens:
//    1st token costs 0.001 ETH, the 1000th costs 0.101 ETH
//    full raise = 50.95 ETH → pool seeds 50.95 ETH + 504 tokens
//    pool opening price ≈ 50.95 / 504 ≈ 0.101 ETH  (no cliff)
// ══════════════════════════════════════════════════════════════════════

contract Graduation {

    // ── The tradable token (LaunchToken lives in Lesson 2) ─────────────
    LaunchToken public token;

    // ── Phase state machine ────────────────────────────────────────────
    enum Phase { Curve, Graduated }
    Phase public phase = Phase.Curve;

    // ── Curve parameters — identical to Lesson 1 ───────────────────────
    uint256 public constant BASE_PRICE = 0.001 ether;   // price at supply 0
    uint256 public constant SLOPE      = 0.0001 ether;  // price increase per token
    uint256 public constant SUPPLY_CAP = 1000;          // tokens the curve sells

    uint256 public curveSupply;       // net curve tokens currently outstanding

    // Precomputed at deploy: 50.95 ETH and 504 tokens (see header)
    uint256 public immutable targetRaise;      // ETH raised when the curve is full
    uint256 public immutable poolTokenAmount;  // tokens minted into the pool

    // ── Internal AMM pool state (used only after graduation) ───────────
    uint256 public poolEthReserve;    // ETH in the pool (wei)
    uint256 public poolTokenReserve;  // tokens in the pool (18-dp base units)
    uint256 public constant FEE_BPS = 30;   // 0.3% fee — same as Lesson 3

    bool private _entered;  // reentrancy guard

    // ── Events ─────────────────────────────────────────────────────────
    event CurveBuy (address indexed buyer,  uint256 tokens, uint256 ethPaid);
    event CurveSell(address indexed seller, uint256 tokens, uint256 ethRefunded);
    event Graduated(uint256 ethRaised, uint256 tokensInPool, uint256 priceAtGraduation);
    event SwapETHForTokens(address indexed buyer,  uint256 ethIn,    uint256 tokensOut);
    event SwapTokensForETH(address indexed seller, uint256 tokensIn, uint256 ethOut);

    // ── Modifiers ──────────────────────────────────────────────────────

    modifier noReentrancy() {
        require(!_entered, "reentrancy");
        _entered = true;
        _;              // external calls happen after state is finalised
        _entered = false;
    }

    modifier onlyCurve()    { require(phase == Phase.Curve,    "curve closed");   _; }
    modifier onlyGraduated(){ require(phase == Phase.Graduated, "not graduated"); _; }

    constructor(string memory _name, string memory _symbol) {
        // Deploy our own ERC-20. msg.sender (the deployer) is recorded as
        // the token's creator; this contract becomes its `factory`, so only
        // the curve itself can mint() and burn() — no outside inflation.
        token = new LaunchToken(_name, _symbol, "", "", msg.sender);

        targetRaise = batchCost(0, SUPPLY_CAP);              // 50.95 ETH
        poolTokenAmount = targetRaise / priceAt(SUPPLY_CAP); // 504 tokens → continuity
    }

    // ── Core curve math (Lesson 1, lines 46–67) ────────────────────────

    /// @notice Price of the next token at a given supply snapshot
    function priceAt(uint256 supply) public pure returns (uint256) {
        return BASE_PRICE + SLOPE * supply;
    }

    /// @notice Area under the curve from token `s` to token `s + n - 1`
    function batchCost(uint256 s, uint256 n) internal pure returns (uint256) {
        return n * BASE_PRICE + SLOPE * n * (2 * s + n - 1) / 2;
    }

    function getBuyCost(uint256 amount) public view returns (uint256) {
        return batchCost(curveSupply, amount);
    }

    function getSellReturn(uint256 amount) public view returns (uint256) {
        require(amount <= curveSupply, "not enough supply");
        return batchCost(curveSupply - amount, amount);
    }

    function currentPrice() external view returns (uint256) {
        return priceAt(curveSupply);
    }

    // ── Graduation view helpers ────────────────────────────────────────

    /// @notice 0–100: how full the curve is (the on-page progress bar)
    function progressPct() external view returns (uint256) {
        return curveSupply * 100 / SUPPLY_CAP;
    }

    /// @notice Tokens still left to buy before graduation unlocks
    function remainingToGraduate() external view returns (uint256) {
        return curveSupply >= SUPPLY_CAP ? 0 : SUPPLY_CAP - curveSupply;
    }

    // ── Phase 1: buy / sell against the curve ──────────────────────────

    /// @notice Buy `amount` tokens on the curve. Send ETH ≥ the cost.
    /// Tokens are minted straight to you — they are real ERC-20s.
    function buy(uint256 amount) external payable noReentrancy onlyCurve {
        require(amount > 0, "amount must be > 0");
        require(curveSupply + amount <= SUPPLY_CAP, "curve full");

        uint256 cost = batchCost(curveSupply, amount);   // area under the line
        require(msg.value >= cost, "insufficient ETH");

        curveSupply += amount;
        token.mint(msg.sender, amount * 1e18);

        // refund any overpayment (the raise is always exactly the cost)
        if (msg.value > cost) {
            payable(msg.sender).transfer(msg.value - cost);
        }
        emit CurveBuy(msg.sender, amount, cost);
    }

    /// @notice Sell `amount` curve tokens back. They are burned and the
    /// curve refunds ETH — same formula as buy, so no spread (Lesson 1).
    function sell(uint256 amount) external noReentrancy onlyCurve {
        require(amount > 0, "amount must be > 0");
        require(amount <= curveSupply, "not enough supply");
        require(token.balanceOf(msg.sender) >= amount * 1e18, "insufficient balance");

        uint256 refund = batchCost(curveSupply - amount, amount);

        curveSupply -= amount;
        token.burn(msg.sender, amount * 1e18);

        payable(msg.sender).transfer(refund);
        emit CurveSell(msg.sender, amount, refund);
    }

    // ── The graduation itself ──────────────────────────────────────────

    /// @notice Anyone may call this once the curve has sold out.
    /// Freezes the curve and seeds the internal AMM pool with the full
    /// ETH raise plus a token reserve sized for price continuity.
    function graduate() external noReentrancy {
        require(phase == Phase.Curve, "already graduated");
        require(curveSupply == SUPPLY_CAP, "curve not full");

        phase = Phase.Graduated;

        // The raise is path-independent: whatever combination of buys and
        // sells reached the cap, the ETH held is exactly targetRaise.
        poolEthReserve = address(this).balance;
        poolTokenReserve = poolTokenAmount * 1e18;
        token.mint(address(this), poolTokenReserve);  // the pool's inventory

        emit Graduated(poolEthReserve, poolTokenReserve, priceAt(SUPPLY_CAP));
    }

    // ── Phase 2: constant-product pool (Lesson 3 math) ─────────────────

    /// @notice Tokens out (base units) for `ethIn` wei — 0.3% fee stays in
    function getTokensForEth(uint256 ethIn) public view onlyGraduated returns (uint256) {
        require(poolEthReserve > 0 && poolTokenReserve > 0, "pool empty");
        uint256 ethInAfterFee = ethIn * (10000 - FEE_BPS) / 10000;
        uint256 k             = poolEthReserve * poolTokenReserve;
        uint256 newEthReserve = poolEthReserve + ethInAfterFee;
        return poolTokenReserve - k / newEthReserve;
    }

    /// @notice ETH out (wei) for `tokensIn` base units of the token
    function getEthForTokens(uint256 tokensIn) public view onlyGraduated returns (uint256) {
        require(poolEthReserve > 0 && poolTokenReserve > 0, "pool empty");
        uint256 tokensInAfterFee = tokensIn * (10000 - FEE_BPS) / 10000;
        uint256 k                = poolEthReserve * poolTokenReserve;
        uint256 newTokenReserve  = poolTokenReserve + tokensInAfterFee;
        return poolEthReserve - k / newTokenReserve;
    }

    /// @notice Pool spot price: ETH per 1e18 tokens (scaled like Lesson 3)
    function poolSpotPrice() external view onlyGraduated returns (uint256) {
        if (poolTokenReserve == 0) return 0;
        return poolEthReserve * 1e18 / poolTokenReserve;
    }

    /// @notice Trade ETH for tokens against the graduated pool.
    /// The pool has no external LPs — the position is locked here forever.
    function swapETHForTokens(uint256 minTokensOut)
        external payable noReentrancy onlyGraduated
    {
        require(msg.value > 0, "send ETH");
        uint256 tokensOut = getTokensForEth(msg.value);
        require(tokensOut >= minTokensOut, "slippage exceeded");

        poolEthReserve   += msg.value;
        poolTokenReserve -= tokensOut;

        token.transfer(msg.sender, tokensOut);
        emit SwapETHForTokens(msg.sender, msg.value, tokensOut);
    }

    /// @notice Trade tokens back for ETH. Tokens join the pool reserve.
    function swapTokensForETH(uint256 tokensIn, uint256 minEthOut)
        external noReentrancy onlyGraduated
    {
        require(tokensIn > 0, "send tokens");
        uint256 ethOut = getEthForTokens(tokensIn);
        require(ethOut >= minEthOut, "slippage exceeded");

        poolTokenReserve += tokensIn;
        poolEthReserve   -= ethOut;

        token.transferFrom(msg.sender, address(this), tokensIn);
        payable(msg.sender).transfer(ethOut);
        emit SwapTokensForETH(msg.sender, tokensIn, ethOut);
    }
}
