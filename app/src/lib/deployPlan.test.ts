import { describe, expect, it } from "vitest";
import { mainnetDeployPlan } from "./deployPlan";

describe("browser mainnet deploy", () => {
  it("lands on the same CREATE2 addresses as contracts/script/DeployMainnet.s.sol", () => {
    // Values printed by: OWNER_ADDRESS=0x…dEaD forge script script/DeployMainnet.s.sol --fork-url https://mainnet.base.org
    const p = mainnetDeployPlan("0x000000000000000000000000000000000000dEaD");
    expect(p.nextOpen).toBe("0x13CD931ccB76C89d2C8010E4645E31D240954bf6");
    expect(p.badge).toBe("0x228Ae071AEcd0598f5551cFFe8609d6E83050764");
    expect(p.calls).toHaveLength(2);
  });
});
