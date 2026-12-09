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
    function run() external returns (TandaPay community, address tokenAddress) {
        Cheats c = Cheats(address(vm));
        c.broadcast();
        address deployer = tx.origin;
        bool deployTestToken = (block.chainid == 31337 && keccak256(bytes(c.envOr("TOKEN_ADDRESS", ""))) == keccak256("")) || keccak256(bytes(c.envOr("DEPLOY_TEST_TOKEN", "false"))) == keccak256("true");
        if (deployTestToken) {
            if (block.chainid != 31337 && block.chainid != 84532) revert("TestToken deployment restricted to Anvil/Base Sepolia");
            DaiTestToken t = new DaiTestToken(); tokenAddress = address(t);
        } else {
            tokenAddress = c.envAddress("TOKEN_ADDRESS");
            if (tokenAddress == address(0)) revert("TOKEN_ADDRESS required");
        }
        string memory zone = c.envOr("TIME_ZONE", "UTC");
        bytes32 communityId = _bytes32Env(c, "COMMUNITY_ID", block.chainid == 31337 ? keccak256("tandapay-anvil-community") : bytes32(0));
        bytes32 charterHash = _bytes32Env(c, "CHARTER_HASH", block.chainid == 31337 ? keccak256("tandapay-charter-v1") : bytes32(0));
        if (communityId == bytes32(0) || charterHash == bytes32(0)) revert("Explicit bytes32 COMMUNITY_ID and CHARTER_HASH required");
        community = _deployCommunity(c, tokenAddress, zone, deployer, communityId, charterHash);
        if (keccak256(bytes(c.envOr("INITIALIZE", "false"))) == keccak256("true")) {
            TandaPay.MonthConfig[] memory calendar = _defaultCalendar();
            uint256 cr = 1_200e18;
            address secretary = _addr(1); address advocate = secretary;
            uint256[] memory successors = new uint256[](2); successors[0] = 2; successors[1] = 3;
            TandaPay.MemberConfig[] memory members;
            TandaPay.SubgroupConfig[] memory groups;
            string memory file = c.envOr("INIT_FILE", "");
            TandaPay.TimeZoneRule memory cfgRule = TandaPay.TimeZoneRule(0, 0, false, 0, 0, 0, 0, 0, 0, 0, 0);
            if (bytes(file).length != 0) {
                string memory json = c.readFile(file);
                cr = c.parseJsonUint(json, ".initialCR"); secretary = c.parseJsonAddress(json, ".secretary");
                advocate = c.parseJsonAddress(json, ".advocate"); successors = c.parseJsonUintArray(json, ".successors");
                address[] memory keys = c.parseJsonAddressArray(json, ".memberKeys");
                uint256[] memory subgroupIds = c.parseJsonUintArray(json, ".memberSubgroups");
                bytes32[] memory pledges = c.parseJsonBytes32Array(json, ".memberPledges");
                members = new TandaPay.MemberConfig[](keys.length);
                for (uint256 i; i < keys.length; ++i) members[i] = TandaPay.MemberConfig(keys[i], subgroupIds[i], pledges[i]);
                uint256[] memory leaders = c.parseJsonUintArray(json, ".subgroupLeaders");
                bytes32[] memory metadata = c.parseJsonBytes32Array(json, ".subgroupMetadata");
                groups = new TandaPay.SubgroupConfig[](leaders.length);
                for (uint256 i; i < leaders.length; ++i) groups[i] = TandaPay.SubgroupConfig(leaders[i], metadata[i]);
                uint256[] memory yearValues = c.parseJsonUintArray(json, ".calendarYears");
                uint256[] memory monthValues = c.parseJsonUintArray(json, ".calendarMonths");
                uint256[] memory stage1Values = c.parseJsonUintArray(json, ".calendarStage1Starts");
                uint256[] memory startValues = c.parseJsonUintArray(json, ".calendarStarts");
                uint256[] memory endValues = c.parseJsonUintArray(json, ".calendarEnds");
                uint256[] memory stage3Values = c.parseJsonUintArray(json, ".calendarStage3Ends");
                calendar = new TandaPay.MonthConfig[](yearValues.length);
                for (uint256 i; i < yearValues.length; ++i) calendar[i] = TandaPay.MonthConfig(uint16(yearValues[i]), uint8(monthValues[i]), uint64(stage1Values[i]), uint64(startValues[i]), uint64(endValues[i]), uint64(stage3Values[i]));
                bytes memory ruleBytes = c.parseJson(json, ".timeZoneRule");
                (int32 standardOffset, int32 daylightOffset, bool hasDST, uint8 startMonth, uint8 startWeek, uint8 startWeekday, uint32 startTime, uint8 endMonth, uint8 endWeek, uint8 endWeekday, uint32 endTime) = abi.decode(ruleBytes, (int32, int32, bool, uint8, uint8, uint8, uint32, uint8, uint8, uint8, uint32));
                cfgRule = TandaPay.TimeZoneRule(standardOffset, daylightOffset, hasDST, startMonth, startWeek, startWeekday, startTime, endMonth, endWeek, endWeekday, endTime);
            } else {
                if (block.chainid != 31337) revert("INIT_FILE required outside anvil");
                (members, groups) = _founders();
            }
            TandaPay.InitializeConfig memory cfg;
            cfg.charterHash = charterHash;
            cfg.timeZone = zone; cfg.initialCR = cr; cfg.secretary = secretary; cfg.advocate = advocate;
            cfg.successors = successors; cfg.members = members; cfg.subgroups = groups; cfg.calendar = calendar;
            cfg.initialMonthIndex = _monthIndex(calendar[0].year, calendar[0].month);
            cfg.timeZoneRule = cfgRule;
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
    /// @notice Deploy all linked logic libraries first, verify EIP-170/EIP-3860,
    /// then link and deploy the single community contract used by the UI.
    /// @dev The libraries have cyclic compile-time references, so their CREATE
    /// addresses are predicted from the factory nonce, all artifacts are linked,
    /// and each deployment is checked against its predicted address.
    function _deployCommunity(Cheats c, address tokenAddress, string memory zone, address deployer, bytes32 communityId, bytes32 charterHash) private returns (TandaPay) {
        c.broadcast();
        DeployerFactory factory = new DeployerFactory();
        string memory expectedFactory = c.envOr("EXPECTED_FACTORY", "");
        if (bytes(expectedFactory).length != 0 && address(factory) != c.envAddress("EXPECTED_FACTORY")) revert("Unexpected factory address");
        string memory linkedDir = c.envOr("LINKED_LIB_DIR", "");
        string[7] memory names = [
            "TandaPayLifecycleLib", "TandaPayMemberLib", "TandaPayClaimLib",
            "TandaPaySettlementLib", "TandaPayRoleLib", "TandaPayViewLib", "TandaPayBootstrapLib"
        ];
        address[7] memory libraries;
        // A newly created contract starts at nonce 1 under EIP-161.
        for (uint256 i; i < names.length; ++i) libraries[i] = _createAddress(address(factory), i + 1);

        for (uint256 i; i < names.length; ++i) {
            bytes memory libraryInitcode;
            if (bytes(linkedDir).length != 0) libraryInitcode = _artifactBytecode(c, string.concat(linkedDir, "/", c.toString(i), ".json"));
            else {
                libraryInitcode = _artifactBytecode(c, string.concat("out/TandaPay.sol/", names[i], ".json"));
                for (uint256 j; j < names.length; ++j) libraryInitcode = _link(libraryInitcode, string.concat("contracts/TandaPay.sol:", names[j]), libraries[j], false);
            }
            if (libraryInitcode.length == 0) revert("Empty library initcode");
            if (libraryInitcode.length > 49_152) revert("Library initcode exceeds EIP-3860");
            c.broadcast();
            address deployed = factory.create(libraryInitcode);
            if (deployed != libraries[i]) revert("Unexpected library CREATE address");
            if (deployed.code.length > 24_576) revert("Library runtime exceeds EIP-170");
        }

        bytes memory linkedInitcode;
        string memory communityFile = c.envOr("LINKED_COMMUNITY_FILE", "");
        if (bytes(communityFile).length != 0) linkedInitcode = _artifactBytecode(c, communityFile);
        else {
            bytes memory initcode = _artifactBytecode(c, "out/TandaPay.sol/TandaPay.json");
            for (uint256 i; i < names.length; ++i) initcode = _link(initcode, string.concat("contracts/TandaPay.sol:", names[i]), libraries[i], true);
            if (initcode.length == 0) revert("Empty community initcode");
            bytes memory args = abi.encode(tokenAddress, deployer, zone, communityId, charterHash);
            linkedInitcode = new bytes(initcode.length + args.length);
            for (uint256 i; i < initcode.length; ++i) linkedInitcode[i] = initcode[i];
            for (uint256 i; i < args.length; ++i) linkedInitcode[initcode.length + i] = args[i];
        }
        if (linkedInitcode.length > 49_152) revert("TandaPay initcode exceeds EIP-3860");
        c.broadcast();
        address community = factory.create(linkedInitcode);
        if (community.code.length > 24_576) revert("TandaPay runtime exceeds EIP-170");
        return TandaPay(payable(community));
    }

    function _artifactBytecode(Cheats c, string memory artifact) private returns (bytes memory) {
        return c.parseJsonBytes(c.readFile(artifact), ".bytecode.object");
    }

    function _hexValue(bytes1 character) private pure returns (uint8) {
        uint8 c = uint8(character);
        if (c >= 0x30 && c <= 0x39) return c - 0x30;
        if (c >= 0x41 && c <= 0x46) return c - 0x41 + 10;
        if (c >= 0x61 && c <= 0x66) return c - 0x61 + 10;
        revert("Invalid hex character");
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

    function _link(bytes memory code, string memory fullyQualifiedName, address linkedLibrary, bool required) private pure returns (bytes memory) {
        bytes32 digest = keccak256(bytes(fullyQualifiedName));
        bytes memory marker = new bytes(20);
        marker[0] = bytes1(0x5f); marker[1] = bytes1(0x5f); marker[2] = bytes1(0x24);
        for (uint256 i; i < 17; ++i) {
            uint8 b = uint8(digest[i / 2]);
            marker[3 + i] = bytes1(_hexNibble(i % 2 == 0 ? b >> 4 : b & 0x0f));
        }
        bytes20 encodedLibrary = bytes20(linkedLibrary);
        uint256 found;
        for (uint256 i; i + 20 <= code.length; ++i) {
            bool matched = true;
            for (uint256 j; j < 20; ++j) if (code[i + j] != marker[j]) { matched = false; break; }
            if (matched) {
                for (uint256 j; j < 20; ++j) code[i + j] = encodedLibrary[j];
                ++found;
            }
        }
        if (required && found == 0) revert("Required library link marker not found");
        return code;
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
        members = new TandaPay.MemberConfig[](12); groups = new TandaPay.SubgroupConfig[](3);
        for (uint256 i; i < 12; ++i) {
            members[i] = TandaPay.MemberConfig(_addr(i + 1), i / 4 + 1, keccak256(abi.encode("pledge", i)));
            if (i % 4 == 0) groups[i / 4] = TandaPay.SubgroupConfig(i + 1, keccak256(abi.encode("subgroup", i)));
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
