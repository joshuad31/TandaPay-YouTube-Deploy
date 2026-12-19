// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
import {TandaPay} from "../TandaPay.sol";
import {DaiTestToken} from "../test/DaiTestToken.sol";

interface Cheats {
        function parseUint(string calldata) external returns (uint256);
        function envAddress(string calldata) external returns (address);
        function envString(string calldata) external returns (string memory);
        function envOr(string calldata, string calldata) external returns (string memory);
        function toString(uint256) external returns (string memory);
        function readFile(string calldata) external returns (string memory);
        function parseJson(string calldata, string calldata) external returns (bytes memory);
        function parseJsonBytes(string calldata, string calldata) external returns (bytes memory);
        function parseJsonString(string calldata, string calldata) external returns (string memory);
        function parseJsonUint(string calldata, string calldata) external returns (uint256);
        function parseJsonAddress(string calldata, string calldata) external returns (address);
        function parseJsonAddressArray(string calldata, string calldata) external returns (address[] memory);
        function parseJsonUintArray(string calldata, string calldata) external returns (uint256[] memory);
        function parseJsonBytes32Array(string calldata, string calldata) external returns (bytes32[] memory);
        function broadcast() external;
    }

contract DeployerFactory {
    address public immutable owner;

    /// @dev The script broadcasts CREATE and factory calls from the same EOA.
    /// tx.origin is therefore the dedicated deployer, not the script contract.
    constructor() { owner = tx.origin; }

    function create(bytes memory initcode) external returns (address deployed) {
        if (msg.sender != owner) revert("Unauthorized");
        assembly { deployed := create(0, add(initcode, 32), mload(initcode)) }
        if (deployed == address(0)) revert("Contract deployment failed");
    }
}

abstract contract Script {
    address internal constant vm = address(uint160(uint256(keccak256("hevm cheat code"))));
    function startBroadcast(uint256 key) internal { (bool ok,) = vm.call(abi.encodeWithSignature("startBroadcast(uint256)", key)); if (!ok) revert("broadcast"); }
    function stopBroadcast() internal { (bool ok,) = vm.call(abi.encodeWithSignature("stopBroadcast()")); if (!ok) revert("broadcast"); }
    function _addr(uint256 key) internal returns (address a) { (bool ok, bytes memory r) = vm.call(abi.encodeWithSignature("addr(uint256)", key)); if (!ok) revert("addr"); a = abi.decode(r, (address)); }
}

/// @notice Agentic deployment. Anvil deploys a labelled 18-decimal tDAI token by
/// default. Testnet requires TOKEN_ADDRESS/RPC_URL/PRIVATE_KEY. INITIALIZE=true
/// uses accounts #1-#12 on anvil, otherwise supply INIT_FILE JSON.
contract Deploy is Script {
    function tokenDeploymentDecision(string memory tokenEnv, string memory deployTokenEnv, uint256 chainId) public pure returns (bool) {
        bool deployTokenFlag = keccak256(bytes(deployTokenEnv)) == keccak256("true");
        bool zeroToken = keccak256(bytes(tokenEnv)) == keccak256("") || keccak256(bytes(tokenEnv)) == keccak256("0x0000000000000000000000000000000000000000");
        if (deployTokenFlag && !zeroToken) revert("TOKEN_ADDRESS conflicts with DEPLOY_TEST_TOKEN");
        return deployTokenFlag || (chainId == 31337 && zeroToken);
    }
    function run() external returns (TandaPay community, address tokenAddress) {
        if (block.gaslimit > 4_000_000) revert("Block gas limit exceeds cap");
        Cheats c = Cheats(address(vm));
        string memory planFile = c.envOr("LINKED_SOLIDITY_PLAN", "");
        if (bytes(planFile).length == 0) revert("LINKED_SOLIDITY_PLAN required");
        string memory planJson = c.readFile(planFile);
        address[] memory planAddresses = c.parseJsonAddressArray(planJson, ".addresses");
        bytes32[] memory planRuntimeHashes = c.parseJsonBytes32Array(planJson, ".runtimeHashes");
        bytes32[] memory planArgsHashes = c.parseJsonBytes32Array(planJson, ".constructorArgsHashes");
        if (planAddresses.length != 20 || planRuntimeHashes.length != 18 || planArgsHashes.length != 1) revert("Bad deployment plan");
        address deployer = tx.origin;
        if (planAddresses[0] != deployer) revert("Unexpected deployer");
        string memory tokenEnv = c.envOr("TOKEN_ADDRESS", "");
        string memory deployTokenEnv = c.envOr("DEPLOY_TEST_TOKEN", "false");
        bool deployTestToken = tokenDeploymentDecision(tokenEnv, deployTokenEnv, block.chainid);
        if (deployTestToken) {
            if (block.chainid != 31337 && block.chainid != 84532) revert("TestToken deployment restricted to Anvil/Base Sepolia");
            c.broadcast();
            DaiTestToken t = new DaiTestToken(); tokenAddress = address(t);
        } else {
            tokenAddress = c.envAddress(tokenEnv);
            if (tokenAddress == address(0)) revert("TOKEN_ADDRESS required");
        }
        if (tokenAddress != planAddresses[2]) revert("Unexpected token address");
        string memory zone = c.envOr("TIME_ZONE", "America/Chicago");
        bytes32 communityId = _bytes32Env(c, "COMMUNITY_ID", block.chainid == 31337 ? keccak256("tandapay-anvil-community") : bytes32(0));
        bytes32 charterHash = _bytes32Env(c, "CHARTER_HASH", block.chainid == 31337 ? keccak256("tandapay-charter-v1") : bytes32(0));
        if (communityId == bytes32(0) || charterHash == bytes32(0)) revert("Explicit bytes32 COMMUNITY_ID and CHARTER_HASH required");
        community = _deployCommunity(c, tokenAddress, zone, deployer, communityId, charterHash, planAddresses, planRuntimeHashes, planArgsHashes[0]);
        if (keccak256(bytes(c.envOr("INITIALIZE", "false"))) == keccak256("true")) {
            string memory file = c.envOr("INIT_FILE", "");
            if (bytes(file).length == 0) revert("INIT_FILE required");
            TandaPay.InitializeConfig memory cfg = _parseInitializeConfig(c, file, zone, charterHash);
            bytes32 digest = community.computeBootstrapDigest(cfg);
            c.broadcast();
            community.beginBootstrap(cfg, digest);
            TandaPay.BootstrapPage[] memory pages = _bootstrapPages(cfg);
            for (uint256 i; i < pages.length; i += 3) {
                uint256 count = _minBootstrap(pages.length - i, 3);
                TandaPay.BootstrapPage[] memory batch = new TandaPay.BootstrapPage[](count);
                for (uint256 j; j < count; ++j) batch[j] = pages[i + j];
                c.broadcast();
                community.applyBootstrapPages(digest, batch);
            }
            c.broadcast();
            community.activateBootstrap(digest);
        }
    }
    function parseInitializeConfig(string calldata file, string calldata zone, bytes32 charterHash) external returns (TandaPay.InitializeConfig memory cfg) {
        return _parseInitializeConfig(Cheats(address(vm)), file, zone, charterHash);
    }
    function _parseInitializeConfig(Cheats c, string memory file, string memory zone, bytes32 charterHash) private returns (TandaPay.InitializeConfig memory cfg) {
        string memory json = c.readFile(file);
        address[] memory keys = c.parseJsonAddressArray(json, ".memberKeys");
        uint256[] memory subgroupIds = c.parseJsonUintArray(json, ".memberSubgroups");
        bytes32[] memory pledges = c.parseJsonBytes32Array(json, ".memberPledges");
        if (keys.length != subgroupIds.length || keys.length != pledges.length) revert("Member array length mismatch");
        cfg.members = new TandaPay.MemberConfig[](keys.length);
        for (uint256 i; i < keys.length; ++i) cfg.members[i] = TandaPay.MemberConfig(keys[i], subgroupIds[i], pledges[i]);
        uint256[] memory leaders = c.parseJsonUintArray(json, ".subgroupLeaders");
        bytes32[] memory metadata = c.parseJsonBytes32Array(json, ".subgroupMetadata");
        if (leaders.length != metadata.length) revert("Subgroup array length mismatch");
        cfg.subgroups = new TandaPay.SubgroupConfig[](leaders.length);
        for (uint256 i; i < leaders.length; ++i) cfg.subgroups[i] = TandaPay.SubgroupConfig(leaders[i], metadata[i]);
        uint256[] memory yearValues = c.parseJsonUintArray(json, ".calendarYears");
        uint256[] memory months = c.parseJsonUintArray(json, ".calendarMonths");
        uint256[] memory stage1 = c.parseJsonUintArray(json, ".calendarStage1Starts");
        uint256[] memory starts = c.parseJsonUintArray(json, ".calendarStarts");
        uint256[] memory ends = c.parseJsonUintArray(json, ".calendarEnds");
        uint256[] memory stage3 = c.parseJsonUintArray(json, ".calendarStage3Ends");
        if (yearValues.length == 0 || yearValues.length != months.length || yearValues.length != stage1.length || yearValues.length != starts.length || yearValues.length != ends.length || yearValues.length != stage3.length) revert("Calendar array length mismatch");
        cfg.calendar = new TandaPay.MonthConfig[](yearValues.length);
        for (uint256 i; i < yearValues.length; ++i) cfg.calendar[i] = TandaPay.MonthConfig(uint16(yearValues[i]), uint8(months[i]), uint64(stage1[i]), uint64(starts[i]), uint64(ends[i]), uint64(stage3[i]));
        cfg.charterHash = charterHash;
        cfg.timeZone = zone;
        cfg.initialCR = c.parseJsonUint(json, ".initialCR");
        cfg.secretary = c.parseJsonAddress(json, ".secretary");
        cfg.advocate = c.parseJsonAddress(json, ".advocate");
        cfg.successors = c.parseJsonUintArray(json, ".successors");
        cfg.initialMonthIndex = _monthIndex(cfg.calendar[0].year, cfg.calendar[0].month);
        cfg.timeZoneRule = TandaPay.TimeZoneRule(
            abi.decode(c.parseJson(json, ".timeZoneRule.standardOffset"), (int32)),
            abi.decode(c.parseJson(json, ".timeZoneRule.daylightOffset"), (int32)),
            abi.decode(c.parseJson(json, ".timeZoneRule.hasDST"), (bool)),
            abi.decode(c.parseJson(json, ".timeZoneRule.startMonth"), (uint8)),
            abi.decode(c.parseJson(json, ".timeZoneRule.startWeek"), (uint8)),
            abi.decode(c.parseJson(json, ".timeZoneRule.startWeekday"), (uint8)),
            abi.decode(c.parseJson(json, ".timeZoneRule.startTime"), (uint32)),
            abi.decode(c.parseJson(json, ".timeZoneRule.endMonth"), (uint8)),
            abi.decode(c.parseJson(json, ".timeZoneRule.endWeek"), (uint8)),
            abi.decode(c.parseJson(json, ".timeZoneRule.endWeekday"), (uint8)),
            abi.decode(c.parseJson(json, ".timeZoneRule.endTime"), (uint32))
        );
    }
    function _minBootstrap(uint256 a, uint256 b) private pure returns (uint256) { return a < b ? a : b; }
    function _bootstrapPages(TandaPay.InitializeConfig memory cfg) private pure returns (TandaPay.BootstrapPage[] memory pages) {
        uint256 calPages = (cfg.calendar.length + 3) / 4;
        uint256 groupPages = (cfg.subgroups.length + 3) / 4;
        uint256 founderPages = (cfg.members.length + 3) / 4;
        uint256 successorPages = (cfg.successors.length + 7) / 8;
        pages = new TandaPay.BootstrapPage[](calPages + groupPages + founderPages + successorPages);
        uint256 pageIndex;
        for (uint256 first; first < cfg.calendar.length; first += 4) {
            uint256 count = _minBootstrap(cfg.calendar.length - first, 4);
            TandaPay.MonthConfig[] memory records = new TandaPay.MonthConfig[](count);
            for (uint256 j; j < count; ++j) records[j] = cfg.calendar[first + j];
            pages[pageIndex] = TandaPay.BootstrapPage(0, uint32(pageIndex), abi.encode(records)); ++pageIndex;
        }
        for (uint256 first; first < cfg.subgroups.length; first += 4) {
            uint256 count = _minBootstrap(cfg.subgroups.length - first, 4);
            TandaPay.SubgroupConfig[] memory records = new TandaPay.SubgroupConfig[](count);
            for (uint256 j; j < count; ++j) records[j] = cfg.subgroups[first + j];
            pages[pageIndex] = TandaPay.BootstrapPage(1, uint32(pageIndex), abi.encode(records)); ++pageIndex;
        }
        for (uint256 first; first < cfg.members.length; first += 4) {
            uint256 count = _minBootstrap(cfg.members.length - first, 4);
            TandaPay.MemberConfig[] memory records = new TandaPay.MemberConfig[](count);
            for (uint256 j; j < count; ++j) records[j] = cfg.members[first + j];
            pages[pageIndex] = TandaPay.BootstrapPage(2, uint32(pageIndex), abi.encode(records)); ++pageIndex;
        }
        for (uint256 first; first < cfg.successors.length; first += 8) {
            uint256 count = _minBootstrap(cfg.successors.length - first, 8);
            uint256[] memory records = new uint256[](count);
            for (uint256 j; j < count; ++j) records[j] = cfg.successors[first + j];
            pages[pageIndex] = TandaPay.BootstrapPage(3, uint32(pageIndex), abi.encode(records)); ++pageIndex;
        }
    }
    /// @notice Deploy the reviewed 16-library graph from verified prelinked files.
    /// @dev Cyclic links are resolved offline before this script runs. The plan
    /// carries every predicted address and post-deployment runtime hash,
    /// including factory-owner and library self-address immutables.
    function _deployCommunity(
        Cheats c,
        address tokenAddress,
        string memory zone,
        address deployer,
        bytes32 communityId,
        bytes32 charterHash,
        address[] memory planAddresses,
        bytes32[] memory planRuntimeHashes,
        bytes32 planArgsHash
    ) private returns (TandaPay) {
        if (block.gaslimit > 4_000_000) revert("Block gas limit exceeds cap");
        string memory linkedDir = c.envOr("LINKED_LIB_DIR", "");
        string memory communityFile = c.envOr("LINKED_COMMUNITY_FILE", "");
        if (bytes(linkedDir).length == 0 || bytes(communityFile).length == 0) revert("Verified prelinked files required");
        string[16] memory names = [
            "TandaPayCalendarLib", "TandaPayLedgerLib", "TandaPayMaintenanceLib", "TandaPayPremiumLib",
            "TandaPayRosterLib", "TandaPayRefundLib", "TandaPayClaimLib", "TandaPayCoverageLib",
            "TandaPayShortfallLib", "TandaPayCureLib", "TandaPayStage3Lib", "TandaPayTerminalLib",
            "TandaPayReadCodecLib", "TandaPayRoleLib", "TandaPayViewLib", "TandaPayBootstrapLib"
        ];
        c.broadcast();
        DeployerFactory factory = new DeployerFactory();
        if (address(factory) != planAddresses[1]) revert("Unexpected factory address");
        if (factory.owner() != deployer) revert("Factory owner immutable mismatch");
        if (address(factory).code.length == 0 || address(factory).code.length > 17_000) revert("Bad factory runtime size");
        if (address(factory).codehash != planRuntimeHashes[0]) revert("Factory runtime hash mismatch");

        address[16] memory libraries;
        for (uint256 i; i < names.length; ++i) {
            libraries[i] = _createAddress(address(factory), i + 1);
            if (libraries[i] != planAddresses[4 + i]) revert("Unexpected library address");
        }
        for (uint256 i; i < names.length; ++i) {
            bytes memory libraryInitcode = _artifactBytecode(c, string.concat(linkedDir, "/", c.toString(i + 1), ".json"));
            if (libraryInitcode.length == 0 || libraryInitcode.length > 49_152) revert("Bad library initcode size");
            c.broadcast();
            address deployed = factory.create(libraryInitcode);
            if (deployed != libraries[i]) revert("Unexpected library CREATE address");
            if (deployed.code.length == 0 || deployed.code.length > 17_000) revert("Bad library runtime size");
            if (deployed.codehash != planRuntimeHashes[i + 1]) revert("Library runtime hash mismatch");
        }

        bytes memory initcode = _artifactBytecode(c, communityFile);
        if (initcode.length == 0 || initcode.length > 49_152) revert("Bad community initcode size");
        bytes memory args = abi.encode(tokenAddress, deployer, zone, communityId, charterHash);
        if (keccak256(bytes(zone)) == keccak256("America/Chicago") && args.length != 224) revert("Bad Chicago constructor args");
        if (keccak256(args) != planArgsHash) revert("Constructor arguments mismatch");
        bytes memory linkedInitcode = new bytes(initcode.length + args.length);
        for (uint256 i; i < initcode.length; ++i) linkedInitcode[i] = initcode[i];
        for (uint256 i; i < args.length; ++i) linkedInitcode[initcode.length + i] = args[i];
        if (linkedInitcode.length > 49_152) revert("TandaPay initcode exceeds EIP-3860");
        c.broadcast();
        address community = factory.create(linkedInitcode);
        if (community != planAddresses[3] || community != _createAddress(address(factory), 17)) revert("Unexpected TandaPay CREATE address");
        if (community.code.length == 0 || community.code.length > 17_000) revert("Bad TandaPay runtime size");
        if (community.codehash != planRuntimeHashes[17]) revert("TandaPay runtime hash mismatch");
        return TandaPay(payable(community));
    }

    function _artifactBytecode(Cheats c, string memory artifact) private returns (bytes memory) {
        return c.parseJsonBytes(c.readFile(artifact), ".bytecode.object");
    }

    function _createAddress(address deployer, uint256 nonce) private pure returns (address) {
        bytes memory encodedNonce = _rlpNonce(nonce);
        bytes memory payload = new bytes(21 + encodedNonce.length);
        payload[0] = bytes1(0x94);
        bytes20 account = bytes20(deployer);
        for (uint256 i; i < 20; ++i) payload[1 + i] = account[i];
        for (uint256 i; i < encodedNonce.length; ++i) payload[21 + i] = encodedNonce[i];
        bytes memory rlp = new bytes(payload.length + 1);
        rlp[0] = bytes1(uint8(0xc0) + uint8(payload.length));
        for (uint256 i; i < payload.length; ++i) rlp[1 + i] = payload[i];
        return address(uint160(uint256(keccak256(rlp))));
    }

    function _rlpNonce(uint256 nonce) private pure returns (bytes memory encoded) {
        if (nonce < 0x80) {
            encoded = new bytes(1); encoded[0] = bytes1(uint8(nonce));
        } else {
            uint256 length; uint256 value = nonce;
            while (value != 0) { ++length; value >>= 8; }
            encoded = new bytes(length + 1);
            encoded[0] = bytes1(uint8(0x80) + uint8(length));
            for (uint256 i; i < length; ++i) encoded[length - i] = bytes1(uint8(nonce >> (8 * i)));
        }
    }

    function _hexDigit(uint8 c) private pure returns (uint8) {
        if (c >= 0x30 && c <= 0x39) return c - 0x30;
        if (c >= 0x41 && c <= 0x46) return c - 0x41 + 10;
        if (c >= 0x61 && c <= 0x66) return c - 0x61 + 10;
        revert("Invalid hex");
    }
    function _bytes32Env(Cheats c, string memory name, bytes32 defaultValue) private returns (bytes32 value) {
        string memory raw = c.envOr(name, "");
        if (bytes(raw).length == 0) return defaultValue;
        if (bytes(raw).length != 66 || bytes(raw)[0] != 0x30 || bytes(raw)[1] != 0x78) revert("Hash must be exact bytes32 hex");
        for (uint256 i; i < 32; ++i) {
            uint8 hi = _hexDigit(uint8(bytes(raw)[2 + i * 2])); uint8 lo = _hexDigit(uint8(bytes(raw)[3 + i * 2]));
            value |= bytes32(uint256(hi * 16 + lo)) << (8 * (31 - i));
        }
    }
    function _hexNibble(uint8 n) private pure returns (uint8) {
        return n < 10 ? uint8(0x30 + n) : uint8(0x57 + n);
    }

    function _founders() private returns (TandaPay.MemberConfig[] memory members, TandaPay.SubgroupConfig[] memory groups) {
        uint256[9] memory sizes = [uint256(4), 4, 4, 4, 5, 5, 5, 6, 7];
        members = new TandaPay.MemberConfig[](44);
        groups = new TandaPay.SubgroupConfig[](9);
        uint256 memberId = 1;
        for (uint256 group; group < sizes.length; ++group) {
            groups[group] = TandaPay.SubgroupConfig(memberId, keccak256(abi.encode("subgroup", group)));
            for (uint256 j; j < sizes[group]; ++j) {
                members[memberId - 1] = TandaPay.MemberConfig(_addr(memberId), group + 1, keccak256(abi.encode("pledge", memberId - 1)));
                ++memberId;
            }
        }
    }
    function _monthIndex(uint16 y, uint8 m) private pure returns (uint256) { return uint256(y) * 12 + m - 1; }
    function _defaultCalendar() private view returns (TandaPay.MonthConfig[] memory c) {
        uint256 z = block.timestamp / 1 days + 719468;
        uint256 era = z / 146097;
        uint256 doe = z - era * 146097;
        uint256 yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
        uint256 y = yoe + era * 400;
        uint256 doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
        uint256 mp = (5 * doy + 2) / 153;
        uint256 m = mp < 10 ? mp + 3 : mp - 9;
        y += m <= 2 ? 1 : 0;
        c = new TandaPay.MonthConfig[](24);
        for (uint256 i; i < 24; ++i) {
            uint256 start = _fromCivil(y, m, 1);
            uint256 ny = y; uint256 nm = m + 1;
            if (nm == 13) { nm = 1; ++ny; }
            uint256 end = _fromCivil(ny, nm, 1);
            c[i] = TandaPay.MonthConfig(uint16(y), uint8(m), uint64(start - 3 days), uint64(start), uint64(end), uint64(end + 3 days));
            y = ny; m = nm;
        }
    }
    function _fromCivil(uint256 y, uint256 m, uint256 d) private pure returns (uint256) {
        y -= m <= 2 ? 1 : 0;
        uint256 era = y / 400;
        uint256 yoe = y - era * 400;
        uint256 mp = m > 2 ? m - 3 : m + 9;
        uint256 doy = (153 * mp + 2) / 5 + d - 1;
        uint256 doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
        return (era * 146097 + doe - 719468) * 1 days;
    }
}
