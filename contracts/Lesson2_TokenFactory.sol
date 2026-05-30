// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

// ══════════════════════════════════════════════════════════════════════
//  LESSON 2 — ERC-20 Token Factory
//
//  Concept: One "factory" contract deploys many token contracts.
//           Each token is independent — has its own address, state, supply.
//
//  This is exactly how pump.fun works:
//    User clicks "Create Token" → Factory deploys a new ERC-20
//    User gets the token address back
//    The new token has its own bonding curve
//
//  Key Solidity concept: `new ContractName(args)` deploys a contract
//  from inside another contract.
// ══════════════════════════════════════════════════════════════════════


// ── The Token contract (deployed by the factory) ──────────────────────

contract LaunchToken {
    // ── ERC-20 storage ──────────────────────────────────────────────
    string  public name;
    string  public symbol;
    uint8   public constant decimals = 18;
    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    // ── Token metadata ──────────────────────────────────────────────
    address public creator;
    address public factory;
    string  public imageUri;
    string  public description;
    uint256 public createdAt;

    // ── ERC-20 events ───────────────────────────────────────────────
    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    // Only the factory can mint (controls supply)
    modifier onlyFactory() {
        require(msg.sender == factory, "only factory");
        _;
    }

    constructor(
        string memory _name,
        string memory _symbol,
        string memory _imageUri,
        string memory _description,
        address _creator
    ) {
        name        = _name;
        symbol      = _symbol;
        imageUri    = _imageUri;
        description = _description;
        creator     = _creator;
        factory     = msg.sender;   // the deploying contract becomes factory
        createdAt   = block.timestamp;
    }

    // ── ERC-20 functions ────────────────────────────────────────────

    function transfer(address to, uint256 amount) external returns (bool) {
        require(balanceOf[msg.sender] >= amount, "insufficient balance");
        balanceOf[msg.sender] -= amount;
        balanceOf[to]         += amount;
        emit Transfer(msg.sender, to, amount);
        return true;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        require(balanceOf[from]             >= amount, "insufficient balance");
        require(allowance[from][msg.sender] >= amount, "insufficient allowance");
        allowance[from][msg.sender] -= amount;
        balanceOf[from]             -= amount;
        balanceOf[to]               += amount;
        emit Transfer(from, to, amount);
        return true;
    }

    // ── Factory-only: mint and burn ──────────────────────────────────

    function mint(address to, uint256 amount) external onlyFactory {
        totalSupply   += amount;
        balanceOf[to] += amount;
        emit Transfer(address(0), to, amount);
    }

    function burn(address from, uint256 amount) external onlyFactory {
        require(balanceOf[from] >= amount, "insufficient balance");
        balanceOf[from] -= amount;
        totalSupply     -= amount;
        emit Transfer(from, address(0), amount);
    }
}


// ── The Factory contract ──────────────────────────────────────────────

contract TokenFactory {

    // ── State ───────────────────────────────────────────────────────
    address public owner;
    uint256 public creationFee = 0.001 ether;   // fee to launch a token

    // All tokens ever created
    address[] public allTokens;

    // Who created which tokens
    mapping(address => address[]) public tokensByCreator;

    // Quick lookup: is this address one of our tokens?
    mapping(address => bool) public isOurToken;

    // ── Events ──────────────────────────────────────────────────────
    event TokenCreated(
        address indexed token,
        address indexed creator,
        string  name,
        string  symbol,
        uint256 timestamp
    );

    modifier onlyOwner() {
        require(msg.sender == owner, "only owner");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    // ── Create a new token ───────────────────────────────────────────

    /// @notice Deploy a new ERC-20 token. Pay `creationFee` in ETH.
    /// @return tokenAddr The address of the newly deployed token contract.
    function createToken(
        string calldata name,
        string calldata symbol,
        string calldata imageUri,
        string calldata description
    ) external payable returns (address tokenAddr) {
        require(msg.value >= creationFee, "pay creation fee");
        require(bytes(name).length   >= 1, "name required");
        require(bytes(symbol).length >= 1, "symbol required");

        // ← This is the key line: `new` deploys a contract on-chain
        LaunchToken token = new LaunchToken(
            name,
            symbol,
            imageUri,
            description,
            msg.sender
        );
        tokenAddr = address(token);

        allTokens.push(tokenAddr);
        tokensByCreator[msg.sender].push(tokenAddr);
        isOurToken[tokenAddr] = true;

        emit TokenCreated(tokenAddr, msg.sender, name, symbol, block.timestamp);

        // Refund excess ETH
        if (msg.value > creationFee) {
            payable(msg.sender).transfer(msg.value - creationFee);
        }
    }

    // ── View helpers ─────────────────────────────────────────────────

    function totalTokens() external view returns (uint256) {
        return allTokens.length;
    }

    function getTokensByCreator(address creator) external view returns (address[] memory) {
        return tokensByCreator[creator];
    }

    // Get paginated list (avoids gas issues for very large arrays)
    function getTokens(uint256 offset, uint256 limit)
        external view returns (address[] memory)
    {
        uint256 end = offset + limit > allTokens.length
            ? allTokens.length
            : offset + limit;
        address[] memory result = new address[](end - offset);
        for (uint256 i = offset; i < end; i++) {
            result[i - offset] = allTokens[i];
        }
        return result;
    }

    // ── Admin ────────────────────────────────────────────────────────

    function setCreationFee(uint256 newFee) external onlyOwner {
        creationFee = newFee;
    }

    function withdraw() external onlyOwner {
        payable(owner).transfer(address(this).balance);
    }
}
