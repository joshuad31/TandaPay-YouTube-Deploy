// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @notice Minimal conventional ERC-20 helper. False returns and malformed
/// responses revert; callers separately enforce exact balance deltas.
library SafeERC20 {
    error TokenCallFailed();
    error TokenReturnedFalse();

    function code(address token) internal view returns (bool) {
        return token.code.length != 0;
    }

    function decimals(address token) internal view returns (uint8) {
        (bool ok, bytes memory data) = token.staticcall(abi.encodeWithSignature("decimals()"));
        if (!ok || data.length != 32) revert TokenCallFailed();
        return abi.decode(data, (uint8));
    }

    function balanceOf(address token, address owner) internal view returns (uint256) {
        (bool ok, bytes memory data) = token.staticcall(abi.encodeWithSignature("balanceOf(address)", owner));
        if (!ok || data.length != 32) revert TokenCallFailed();
        return abi.decode(data, (uint256));
    }

    function transfer(address token, address to, uint256 value) internal {
        _call(token, abi.encodeWithSignature("transfer(address,uint256)", to, value));
    }

    function transferFrom(address token, address from, address to, uint256 value) internal {
        _call(token, abi.encodeWithSignature("transferFrom(address,address,uint256)", from, to, value));
    }

    function _call(address token, bytes memory data) private {
        (bool ok, bytes memory result) = token.call(data);
        if (!ok) revert TokenCallFailed();
        if (result.length != 0 && !abi.decode(result, (bool))) revert TokenReturnedFalse();
    }
}
