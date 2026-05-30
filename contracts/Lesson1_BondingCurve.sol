// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

// ══════════════════════════════════════════════════════════════════════
//  LESSON 1 — Linear Bonding Curve
//
//  Concept: price rises as more tokens are bought.
//           No external market maker needed — the contract IS the market.
//
//  Formula: price(supply) = BASE + SLOPE × supply
//
//  Example with BASE=0.001 ETH, SLOPE=0.0001 ETH:
//    1st token costs  0.001 ETH
//    100th token costs  0.011 ETH
//    1000th token costs 0.101 ETH
// ══════════════════════════════════════════════════════════════════════

contract BondingCurve {

    // ── State ───────────────────────────────────────────────────────────
    string  public name;
    string  public symbol;
    address public creator;

    uint256 public totalSupply;                         // tokens sold so far
    mapping(address => uint256) public balanceOf;

    // ── Curve parameters ───────────────────────────────────────────────
    uint256 public constant BASE_PRICE = 0.001 ether;  // price at supply = 0
    uint256 public constant SLOPE      = 0.0001 ether; // price increase per token

    // ── Events ─────────────────────────────────────────────────────────
    event Buy (address indexed buyer,  uint256 tokens, uint256 ethPaid);
    event Sell(address indexed seller, uint256 tokens, uint256 ethReceived);

    constructor(string memory _name, string memory _symbol) {
        name    = _name;
        symbol  = _symbol;
        creator = msg.sender;
    }

    // ── Core math ──────────────────────────────────────────────────────

    /// @notice Price of the n-th token (0-indexed from current supply)
    /// price = BASE + SLOPE × (totalSupply + n)
    function priceAt(uint256 supplySnapshot) public pure returns (uint256) {
        return BASE_PRICE + SLOPE * supplySnapshot;
    }

    /// @notice Cost to buy `amount` tokens starting from current totalSupply.
    /// Uses the area under the curve (sum of arithmetic series):
    ///   cost = amount × BASE + SLOPE × amount × (2×supply + amount - 1) / 2
    function getBuyCost(uint256 amount) public view returns (uint256) {
        // sum of prices from supply to supply+amount-1
        // = amount×BASE + SLOPE × (supply + supply+1 + ... + supply+amount-1)
        // = amount×BASE + SLOPE × amount×(2×supply + amount - 1) / 2
        uint256 s = totalSupply;
        return amount * BASE_PRICE + SLOPE * amount * (2 * s + amount - 1) / 2;
    }

    /// @notice ETH refunded when selling `amount` tokens.
    /// Same formula but going down from totalSupply.
    function getSellReturn(uint256 amount) public view returns (uint256) {
        require(amount <= totalSupply, "not enough supply");
        uint256 s = totalSupply;
        // prices from (supply-amount) to (supply-1)
        return amount * BASE_PRICE + SLOPE * amount * (2 * (s - amount) + amount - 1) / 2;
    }

    // ── Buy ────────────────────────────────────────────────────────────

    /// @notice Buy `amount` tokens. Send ETH to cover the cost.
    function buy(uint256 amount) external payable {
        require(amount > 0, "amount must be > 0");

        uint256 cost = getBuyCost(amount);
        require(msg.value >= cost, "insufficient ETH");

        totalSupply        += amount;
        balanceOf[msg.sender] += amount;

        // refund excess ETH
        if (msg.value > cost) {
            payable(msg.sender).transfer(msg.value - cost);
        }

        emit Buy(msg.sender, amount, cost);
    }

    // ── Sell ───────────────────────────────────────────────────────────

    /// @notice Sell `amount` tokens back to the curve for ETH.
    function sell(uint256 amount) external {
        require(amount > 0, "amount must be > 0");
        require(balanceOf[msg.sender] >= amount, "insufficient balance");

        uint256 refund = getSellReturn(amount);

        balanceOf[msg.sender] -= amount;
        totalSupply            -= amount;

        payable(msg.sender).transfer(refund);

        emit Sell(msg.sender, amount, refund);
    }

    // ── View helpers ───────────────────────────────────────────────────

    /// @notice Current price of the next token
    function currentPrice() external view returns (uint256) {
        return priceAt(totalSupply);
    }

    /// @notice ETH held by the contract (its reserve)
    function reserve() external view returns (uint256) {
        return address(this).balance;
    }
}
