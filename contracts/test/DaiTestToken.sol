// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @notice Disposable local 18-decimal DAI-profile token. This is tDAI, not genuine DAI.
/// @dev Preserves the adversarial modes used by the historical six-decimal TestToken.
contract DaiTestToken {
    string public constant name = "TandaPay Test DAI";
    string public constant symbol = "tDAI";
    uint8 public constant decimals = 18;
    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    uint8 public mode; // 0 normal, 1 false return, 2 fee on transfer, 3 recipient rejects, 4 reentry
    address public rejectedRecipient;
    address public reentryTarget;
    bool public reentrySucceeded;
    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    function mint(address to, uint256 amount) external { balanceOf[to] += amount; totalSupply += amount; emit Transfer(address(0), to, amount); }
    function setMode(uint8 mode_, address rejected) external { mode = mode_; rejectedRecipient = rejected; }
    function setReentryTarget(address target) external { reentryTarget = target; }
    function approve(address spender, uint256 amount) external returns (bool) { allowance[msg.sender][spender] = amount; emit Approval(msg.sender, spender, amount); return true; }
    function transfer(address to, uint256 amount) external returns (bool) {
        if (mode == 1) return false;
        if (mode == 3 && to == rejectedRecipient) revert("reject");
        if (mode == 4 && reentryTarget != address(0)) (reentrySucceeded,) = reentryTarget.call(abi.encodeWithSignature("syncTime()"));
        _move(msg.sender, to, amount); return true;
    }
    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        if (mode == 1) return false;
        if (mode == 3 && to == rejectedRecipient) revert("reject");
        uint256 allowed = allowance[from][msg.sender]; require(allowed >= amount, "allowance");
        allowance[from][msg.sender] = allowed - amount; _move(from, to, amount); return true;
    }
    function _move(address from, address to, uint256 amount) private {
        require(balanceOf[from] >= amount, "balance");
        balanceOf[from] -= amount;
        uint256 received = mode == 2 ? amount - 1 : amount;
        balanceOf[to] += received; emit Transfer(from, to, received);
    }
}
