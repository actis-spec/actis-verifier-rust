/**
 * Unit tests for createSettlementProvider: network check and adapter behavior.
 * Mocks ethers JsonRpcProvider.getNetwork to avoid network; verifies mismatch throws before broadcast.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getAddress } from "ethers";
import type { PreparedSettlement } from "../types.js";

const mockGetNetwork = vi.fn();

vi.mock("ethers", async (importOriginal) => {
  const orig = await importOriginal<typeof import("ethers")>();
  return {
    ...orig,
    JsonRpcProvider: vi.fn().mockImplementation(() => ({
      getNetwork: mockGetNetwork,
    })),
  };
});

const TO = "0x0000000000000000000000000000000000000002";
const EXPECTED_CHAIN_ID = 662532;
const RPC_URL = "https://rpc.example.com";

describe("createSettlementProvider network check", () => {
  const envKey = "NOBLE_DEVNET_PRIVATE_KEY";

  beforeEach(() => {
    vi.clearAllMocks();
    process.env[envKey] =
      "0x0000000000000000000000000000000000000000000000000000000000000001";
  });

  afterEach(() => {
    delete process.env[envKey];
  });

  it("commit throws on chainId mismatch (before broadcasting)", async () => {
    mockGetNetwork.mockResolvedValue({ chainId: 1n });

    const { createSettlementProvider } = await import("../factory.js");
    const provider = createSettlementProvider("noble_devnet", {
      rpcUrl: RPC_URL,
      chainId: EXPECTED_CHAIN_ID,
      confirmations: 0,
    });

    const prepared: PreparedSettlement = {
      to: getAddress(TO),
      amountWei: 1000n,
      memo: "PACT:v4;intent=i;attempt=a",
      chainId: EXPECTED_CHAIN_ID,
      contractAddress: "0x42a885d0b99ca98e0a324e3cd259222271bd1570",
      intentId: "i",
      attemptId: "a",
    };

    await expect(provider.commit(prepared, { attemptId: "a" })).rejects.toThrow(
      new RegExp(
        `Network mismatch: expected chainId ${EXPECTED_CHAIN_ID}, got 1 \\(rpcUrl: ${RPC_URL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\)`
      )
    );

    expect(mockGetNetwork).toHaveBeenCalledTimes(1);
  });

  it("assertNetwork() throws with expected chainId, actual chainId, and rpcUrl", async () => {
    const actualChainId = 137;
    mockGetNetwork.mockResolvedValue({ chainId: BigInt(actualChainId) });

    const { createSettlementProvider } = await import("../factory.js");
    const provider = createSettlementProvider("noble_devnet", {
      rpcUrl: RPC_URL,
      chainId: EXPECTED_CHAIN_ID,
      confirmations: 0,
    });

    await expect(provider.assertNetwork()).rejects.toThrow(
      `Network mismatch: expected chainId ${EXPECTED_CHAIN_ID}, got ${actualChainId} (rpcUrl: ${RPC_URL})`
    );
  });
});
