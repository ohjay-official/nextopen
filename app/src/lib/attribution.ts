import { Attribution } from "ox/erc8021";
import type { Hex } from "viem";
import { BUILDER_CODE } from "./config";

/** ERC-8021 Builder Code suffix appended to every NextOpen write (Base Dashboard attribution). */
export const DATA_SUFFIX: Hex | undefined = BUILDER_CODE ? (Attribution.toDataSuffix({ codes: [BUILDER_CODE] }) as Hex) : undefined;
