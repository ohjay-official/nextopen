import { concat, encodeDeployData, getContractAddress, keccak256, pad, stringToHex, type Address, type Hex } from "viem";
import { nextOpenAbi, nextOpenBadgeAbi, nextOpenBytecode, nextOpenBadgeBytecode } from "./abi";
import { CREATE2_DEPLOYER, HOLIDAYS, MAINNET_STOCKS, OPEN_OFFSET_EST } from "./config";

/** Same salt as contracts/script/DeployMainnet.s.sol: bytes32("nextopen-v1"). */
export const DEFAULT_SALT: Hex = pad(stringToHex("nextopen-v1"), { dir: "right", size: 32 });

/** Mainnet deploy through the canonical CREATE2 deployer, so the browser and the Foundry script land on the same addresses. */
export function mainnetDeployPlan(owner: Address, salt: Hex = DEFAULT_SALT) {
  const stocks = MAINNET_STOCKS.map((s) => ({ feed: s.feed, token: s.token, enabled: s.enabled, symbol: s.symbol }));
  const noInit = encodeDeployData({ abi: nextOpenAbi, bytecode: nextOpenBytecode, args: [owner, stocks, HOLIDAYS, OPEN_OFFSET_EST] });
  const badgeInit = encodeDeployData({ abi: nextOpenBadgeAbi, bytecode: nextOpenBadgeBytecode, args: [owner] });
  const predict = (init: Hex) => getContractAddress({ opcode: "CREATE2", from: CREATE2_DEPLOYER, salt, bytecodeHash: keccak256(init) });
  return {
    nextOpen: predict(noInit),
    badge: predict(badgeInit),
    calls: [
      { to: CREATE2_DEPLOYER, data: concat([salt, noInit]) },
      { to: CREATE2_DEPLOYER, data: concat([salt, badgeInit]) },
    ] as { to: Address; data: Hex }[],
  };
}

