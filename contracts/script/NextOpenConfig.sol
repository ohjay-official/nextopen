// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {NextOpen} from "../src/NextOpen.sol";

/// @notice Launch configuration, verified onchain 27 Nov 2026 (spec §4). Ids 0-11 enabled, 12 (COIN)
///         pre-wired but disabled (token has zero supply).
library NextOpenConfig {
    uint32 internal constant OPEN_OFFSET_EST = 52200; // 14:30 UTC = 9:30 AM New York (EST)

    address internal constant CREATE2_DEPLOYER = 0x4e59b44847b379578588920cA78FbF26c0B4956C;

    function mainnetStocks() internal pure returns (NextOpen.Stock[] memory s) {
        s = new NextOpen.Stock[](13);
        s[0] = NextOpen.Stock(0x04689a41629776563E6822F76f2e57D148d28513, 0xb20000000000000000000078ee7ce2fE4908108C, true, "NVDA");
        s[1] = NextOpen.Stock(0xFaf869185383a24F8cb00e27BdA6b63B9905DCb4, 0xb2000000000000000000001e800a7f5189430cD0, true, "TSLA");
        s[2] = NextOpen.Stock(0x787f13dEa48Db0897CbCDD985de77809D837F988, 0xb200000000000000000000C2e324d24d7eEcd1fb, true, "AAPL");
        s[3] = NextOpen.Stock(0x5bF49E0ffA937CE2FfF033c739aD7C634c4D34F2, 0xb2000000000000000000002D0BA3164cc74f58B7, true, "GOOGL");
        s[4] = NextOpen.Stock(0x06A8E4b3aBB3B7543d8396FB2B763d22820cB295, 0xb200000000000000000000d9192b6B456483C2E8, true, "AMZN");
        s[5] = NextOpen.Stock(0x6526aE6797A76123638b863AeE4dD27Ba4E4b27D, 0xb2000000000000000000008bC8786B856E61707C, true, "META");
        s[6] = NextOpen.Stock(0xeB10A6c9aa7E537aEd766C08c35Dae35B321b18c, 0xB200000000000000000000Ab99cFa739E253872B, true, "MSFT");
        s[7] = NextOpen.Stock(0xB3cE282CD188b35DA0E38D8Bc7d58e33173D202a, 0xb2000000000000000000004884b426556b92883d, true, "MSTR");
        s[8] = NextOpen.Stock(0x0231cF2635D1E17bB5c2462cc7504Ba1fBd61f33, 0xB20000000000000000000019f6E7C675b73C2e4D, true, "CRCL");
        s[9] = NextOpen.Stock(0xAB657C39bac0D5886250D70849e2E3E008F2EECB, 0xB2000000000000000000004AFF16039bA04bdFBc, true, "INTC");
        s[10] = NextOpen.Stock(0x388b0dC46C0Fb05A74BeE0994fa5b02c6Fcca2eA, 0xb200000000000000000000397293Cb8cda9a10c5, true, "SNDK");
        s[11] = NextOpen.Stock(0x6A634B235903C4ad6376892180d6fF8612e3Fa68, 0xb2000000000000000000007b9fcbd005511aCBd5, true, "SPCX");
        s[12] = NextOpen.Stock(0x408e44f504A7371a345F03a73dDC96A4b48e8aa7, 0xb200000000000000000000c85a31389D71F3ecfb, false, "COIN");
    }

    /// @notice NYSE full-day closures (nyse.com, checked 27 Nov 2026) as UTC day indexes.
    function holidays() internal pure returns (uint32[] memory h) {
        h = new uint32[](5);
        h[0] = 20812; // Fri 25 Dec 2026, Christmas
        h[1] = 20819; // Fri 1 Jan 2027, New Year's Day
        h[2] = 20836; // Mon 18 Jan 2027, Martin Luther King Jr. Day
        h[3] = 20864; // Mon 15 Feb 2027, Washington's Birthday
        h[4] = 20903; // Fri 26 Mar 2027, Good Friday
    }

    function symbols() internal pure returns (string[13] memory s) {
        s = ["NVDA", "TSLA", "AAPL", "GOOGL", "AMZN", "META", "MSFT", "MSTR", "CRCL", "INTC", "SNDK", "SPCX", "COIN"];
    }

    /// @notice Last prices read 27 Nov 2026 (spec §4.1), used to seed the Sepolia mock feeds.
    function seedPricesE8() internal pure returns (int256[13] memory p) {
        p = [
            int256(14961140000), 39877700000, 35832870000, 27602910000, 25445400000, 62881730000,
            49239530000, 8206000000, 4955000000, 5697010000, 68100000000, 13310000000, 30000000000
        ];
    }
}
