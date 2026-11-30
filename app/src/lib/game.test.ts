import { describe, expect, it } from "vitest";
import { encodeAbiParameters, keccak256, concat, type Address } from "viem";
import { badgeWinners, playerSummary, resultOf, sessionKey, streakOf, weeklyBoard, type RawCall, type RawSession } from "./game";
import { badgeTree, proofFor } from "./merkle";
import { openTime, targetDay, weekNumber, prevTradingDay, isTradingDay, mondayOf } from "./time";

const A = "0x00000000000000000000000000000000000000a1" as Address;
const B = "0x00000000000000000000000000000000000000b2" as Address;
const C = "0x00000000000000000000000000000000000000c3" as Address;
const MON = 20787; // Mon 30 Nov 2026

let nextId = 0;
const call = (player: Address, stockId: number, day: number, up: boolean, ref: number, holder = false, calledAt = day * 86400): RawCall => ({
  id: nextId++, player, stockId, day, up, holder, calledAt, refRoundId: "1", refPrice: String(ref),
});
const sess = (stockId: number, day: number, status: number, price: number, first = 100): RawSession => ({
  stockId, day, status, voidReason: status === 4 ? 1 : 0, callCount: 1, settleRoundId: "2", settleUpdatedAt: 0, settlePrice: String(price), firstRefPrice: String(first),
});

describe("time model mirrors the contract", () => {
  it("bell at 14:30 UTC, next session rules", () => {
    expect(openTime(MON)).toBe(MON * 86400 + 52200);
    expect(targetDay(openTime(MON) - 1)).toBe(MON);
    expect(targetDay(openTime(MON))).toBe(MON + 1);
    expect(targetDay(openTime(MON + 4) + 1)).toBe(MON + 7); // Friday after bell -> Monday
    expect(targetDay(openTime(20811) + 1)).toBe(20815); // Thu 24 Dec -> Mon 28 Dec (25th is a holiday)
  });
  it("weeks and trading days", () => {
    expect(mondayOf(MON + 4)).toBe(MON);
    expect(weekNumber(MON + 3, MON)).toBe(1);
    expect(weekNumber(MON + 7, MON)).toBe(2);
    expect(isTradingDay(MON - 1)).toBe(false);
    expect(prevTradingDay(MON)).toBe(MON - 3);
  });
});

describe("results and boards", () => {
  it("resultOf uses each call's own ref price", () => {
    const s = sess(0, MON, 1, 152);
    expect(resultOf(call(A, 0, MON, true, 150), s)).toBe("win");
    expect(resultOf(call(A, 0, MON, true, 155), s)).toBe("loss");
    expect(resultOf(call(A, 0, MON, false, 155), s)).toBe("win");
    expect(resultOf(call(A, 0, MON, false, 152), s)).toBe("flat");
    expect(resultOf(call(A, 0, MON, false, 152), sess(0, MON, 4, 0))).toBe("void");
    expect(resultOf(call(A, 0, MON, false, 152), undefined)).toBe("pending");
  });

  it("weekly board: +1/-1, holders board only counts holder calls, deterministic ties", () => {
    const calls = [
      call(A, 0, MON, true, 100, true, 10), call(A, 1, MON, true, 100, true, 11), call(A, 2, MON, true, 100, false, 12),
      call(B, 0, MON, true, 100, false, 5), call(B, 1, MON, false, 100, false, 6), call(B, 2, MON, true, 100, false, 7),
      call(C, 0, MON + 7, true, 100), // next week: ignored
    ];
    const sessions = new Map<string, RawSession>([
      [sessionKey(0, MON), sess(0, MON, 1, 110)],
      [sessionKey(1, MON), sess(1, MON, 1, 110)],
      [sessionKey(2, MON), sess(2, MON, 2, 90)],
    ]);
    const open = weeklyBoard(calls, sessions, 1, MON, "open");
    expect(open.map((r) => [r.player, r.score])).toEqual([[A, 1], [B, -1]]);
    const holders = weeklyBoard(calls, sessions, 1, MON, "holders");
    expect(holders.map((r) => [r.player, r.score])).toEqual([[A, 2]]);
    expect(badgeWinners(open).map((r) => r.player)).toEqual([A]); // 3 settled calls, score 1
  });

  it("badge rule: >= 3 settled calls and score > 0, top 10", () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({
      player: (`0x${(i + 1).toString(16).padStart(40, "0")}`) as Address, score: 20 - i, wins: 20 - i, losses: 0, flats: 0, settled: 20 - i, pending: 0, voids: 0, firstCallAt: i, calls: 20 - i,
    }));
    rows[0].wins = 2; rows[0].settled = 2; // only 2 settled calls: not eligible even with top score
    const w = badgeWinners(rows);
    expect(w.length).toBe(10);
    expect(w[0].player).toBe(rows[1].player);
    expect(badgeWinners([{ ...rows[5], score: 0 }])).toEqual([]);
  });

  it("streak skips weekends and survives until the next bell", () => {
    const calls = [call(A, 0, MON - 3, true, 1), call(A, 0, MON, true, 1), call(A, 0, MON + 1, true, 1)]; // Fri, Mon, Tue
    expect(streakOf(A, calls, MON + 2)).toBe(3); // Wed not called yet -> counts back from Tue
    expect(streakOf(A, calls, MON + 1)).toBe(3);
    expect(streakOf(A, calls, MON + 3)).toBe(0); // missed Wed
    expect(streakOf(B, calls, MON + 2)).toBe(0);
  });

  it("player summary", () => {
    const calls = [call(A, 0, MON, true, 100, true), call(A, 1, MON, false, 100, true)];
    const sessions = new Map<string, RawSession>([[sessionKey(0, MON), sess(0, MON, 1, 101)], [sessionKey(1, MON), sess(1, MON, 3, 100)]]);
    const s = playerSummary(A, calls, sessions, MON + 1, 1, MON);
    expect(s.weekScore).toBe(1);
    expect(s.hits).toBe(1);
    expect(s.settled).toBe(2);
    expect(s.weekRankHolders).toBe(1);
    expect(s.streak).toBe(1);
    expect(s.recent[0].result).toBe("flat");
  });
});

describe("badge merkle tree matches NextOpenBadge.claim", () => {
  it("leaf = keccak(keccak(abi.encode(account, id)))", () => {
    const tree = badgeTree([A, B, C], 11);
    const inner = keccak256(encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [A, 11n]));
    const leaf = keccak256(concat([inner]));
    expect(tree.leafHash([A, 11n])).toBe(leaf);
    const proof = proofFor(tree, B)!;
    expect(tree.verify([B, 11n], proof)).toBe(true);
    expect(proofFor(tree, "0x0000000000000000000000000000000000000001")).toBeNull();
  });
});
