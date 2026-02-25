/**
 * Unit tests for settleAndProve: memo is built correctly, assertNetwork before commit, providerKey default.
 * Provider is mocked; no network.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { getAddress } from "ethers";
import { settleAndProve } from "../settle_and_prove.js";
import { makeMemoV1 } from "../memo.js";
import type { PreparedSettlement } from "../types.js";
import { createSettlementProvider } from "../factory.js";

const mockAssertNetwork = vi.fn();
const mockPrepare = vi.fn();
const mockCommit = vi.fn();
const mockConfirm = vi.fn();

vi.mock("../factory.js", () => ({
  createSettlementProvider: vi.fn(() => ({
    assertNetwork: mockAssertNetwork,
    prepare: mockPrepare,
    commit: mockCommit,
    confirm: mockConfirm,
  })),
}));

const TO = "0x0000000000000000000000000000000000000002";
const FAKE_PREPARED: PreparedSettlement = {
  to: getAddress(TO),
  amountWei: 1000n,
  memo: "",
  chainId: 662532,
  contractAddress: "0x42a885d0b99ca98e0a324e3cd259222271bd1570",
  intentId: "i1",
  attemptId: "a1",
};
const FAKE_TX_HASH = "0xfedcba9876543210";
const FAKE_ARTIFACT = {
  kind: "noble_evm_settlement" as const,
  chain_id: 662532,
  settlement_contract: FAKE_PREPARED.contractAddress,
  tx_hash: FAKE_TX_HASH,
  block_number: 1,
  block_timestamp: 1700000000,
  log_index: 0,
  from: "0x0000000000000000000000000000000000000001",
  to: FAKE_PREPARED.to,
  amount_wei: "1000",
  memo: "",
};

describe("settleAndProve", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAssertNetwork.mockResolvedValue(undefined);
    mockPrepare.mockImplementation((input: { memo: string }) => ({
      ...FAKE_PREPARED,
      memo: input.memo,
    }));
    mockCommit.mockResolvedValue(FAKE_TX_HASH);
    mockConfirm.mockImplementation((_prepared: PreparedSettlement, txHash: string) =>
      Promise.resolve({ ...FAKE_ARTIFACT, tx_hash: txHash })
    );
  });

  it("defaults providerKey to noble_devnet when omitted", async () => {
    await settleAndProve({
      config: {},
      intentId: "i",
      attemptId: "a",
      to: TO,
      amountWei: 1000n,
    });
    expect(createSettlementProvider).toHaveBeenCalledWith("noble_devnet", {});
  });

  it("calls assertNetwork() before prepare/commit (fail fast on wrong chain)", async () => {
    mockAssertNetwork.mockRejectedValueOnce(new Error("wrong network"));
    await expect(
      settleAndProve({
        config: {},
        intentId: "i",
        attemptId: "a",
        to: TO,
        amountWei: 1000n,
      })
    ).rejects.toThrow("wrong network");
    expect(mockPrepare).not.toHaveBeenCalled();
    expect(mockCommit).not.toHaveBeenCalled();
  });

  it("builds memo via makeMemoV1 and calls assertNetwork → prepare → commit → confirm in order", async () => {
    const intentId = "intent-1";
    const attemptId = "attempt-1";
    const transcriptRootHashShort = "deadbeef";

    const artifact = await settleAndProve({
      providerKey: "noble_devnet",
      config: {},
      intentId,
      attemptId,
      to: TO,
      amountWei: 1000n,
      transcriptRootHashShort,
    });

    const expectedMemo = makeMemoV1({ intentId, attemptId, transcriptRootHashShort });
    expect(mockAssertNetwork).toHaveBeenCalledTimes(1);
    expect(mockPrepare).toHaveBeenCalledTimes(1);
    expect(mockPrepare).toHaveBeenCalledWith(
      expect.objectContaining({
        intentId,
        attemptId,
        to: getAddress(TO),
        amountWei: 1000n,
        memo: expectedMemo,
      })
    );

    const prepared = mockPrepare.mock.results[0].value;
    expect(mockCommit).toHaveBeenCalledTimes(1);
    expect(mockCommit).toHaveBeenCalledWith(prepared, { attemptId });

    expect(mockConfirm).toHaveBeenCalledTimes(1);
    expect(mockConfirm).toHaveBeenCalledWith(prepared, FAKE_TX_HASH);

    expect(artifact).toEqual(expect.objectContaining({ kind: "noble_evm_settlement", tx_hash: FAKE_TX_HASH }));
  });

  it("omits transcriptRootHashShort from memo when not provided", async () => {
    const intentId = "i2";
    const attemptId = "a2";

    await settleAndProve({
      providerKey: "noble_devnet",
      config: {},
      intentId,
      attemptId,
      to: TO,
      amountWei: 500n,
    });

    const expectedMemo = makeMemoV1({ intentId, attemptId });
    expect(mockPrepare).toHaveBeenCalledWith(
      expect.objectContaining({ memo: expectedMemo })
    );
    expect(expectedMemo).not.toMatch(/;h=/);
  });
});
