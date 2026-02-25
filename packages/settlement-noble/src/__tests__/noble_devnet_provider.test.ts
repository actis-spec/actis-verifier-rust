/**
 * Unit tests for Noble devnet settlement: PactSettled topic0, decode, and verification.
 * No network; uses decodePactSettledFromReceipt with synthetic logs from ethers Interface.encodeEventLog.
 */

import { describe, it, expect } from "vitest";
import { Interface, getAddress } from "ethers";
import { PACT_SETTLEMENT_ABI, PACT_SETTLED_TOPIC0 } from "../abi.js";
import {
  decodePactSettledFromReceipt,
  parseAndVerifyPactSettled,
  prepare,
  prepareFromConfig,
} from "../noble_devnet_provider.js";
import { toNobleSettlementArtifactV1 } from "../artifact_canonical.js";
import type { NobleSettlementArtifact, PreparedSettlement, ReceiptLogLike } from "../types.js";

const iface = new Interface(PACT_SETTLEMENT_ABI);

const CONTRACT = "0x42a885d0b99ca98e0a324e3cd259222271bd1570";
const FROM = "0x0000000000000000000000000000000000000001";
const TO = "0x0000000000000000000000000000000000000002";
const AMOUNT = BigInt(1e14);
const MEMO = "pact/v1/intent-1/attempt-1/root-abc";

/**
 * Build synthetic receiptLogs (one PactSettled log) using ethers Interface.encodeEventLog.
 * Used to test decodePactSettledFromReceipt without a full receipt or network.
 */
function mockReceiptLogs(
  contractAddress: string,
  from: string,
  to: string,
  amountWei: bigint,
  memo: string,
  logIndex: number = 0
): ReceiptLogLike[] {
  const encoded = iface.encodeEventLog(
    iface.getEvent("PactSettled")!,
    [from, to, amountWei, memo]
  );
  return [
    {
      address: contractAddress,
      topics: encoded.topics as string[],
      data: encoded.data,
      index: logIndex,
    },
  ];
}

function makePrepared(overrides: Partial<PreparedSettlement> = {}): PreparedSettlement {
  return {
    to: getAddress(TO),
    amountWei: AMOUNT,
    memo: MEMO,
    chainId: 662532,
    contractAddress: getAddress(CONTRACT),
    ...overrides,
  };
}

describe("PactSettled topic0", () => {
  it("matches ethers Interface EventFragment topicHash for PactSettled", () => {
    const fragment = iface.getEvent("PactSettled");
    expect(fragment).toBeDefined();
    expect(fragment!.topicHash).toBe(PACT_SETTLED_TOPIC0);
  });

  it("matches first topic from encodeEventLog", () => {
    const encoded = iface.encodeEventLog(
      iface.getEvent("PactSettled")!,
      [FROM, TO, AMOUNT, MEMO]
    );
    expect(encoded.topics[0]).toBe(PACT_SETTLED_TOPIC0);
  });
});

describe("decodePactSettledFromReceipt", () => {
  it("happy path: returns decoded from, to, amountWei, memo, logIndex", () => {
    const receiptLogs = mockReceiptLogs(CONTRACT, FROM, TO, AMOUNT, MEMO, 5);
    const prepared = makePrepared();
    const result = decodePactSettledFromReceipt({
      receiptLogs,
      settlementContract: CONTRACT,
      prepared,
    });
    expect(result.from).toBe(getAddress(FROM));
    expect(result.to).toBe(getAddress(TO));
    expect(result.amountWei).toBe(AMOUNT);
    expect(result.memo).toBe(MEMO);
    expect(result.logIndex).toBe(5);
  });

  it("accepts checksummed prepared and normalizes decoded addresses", () => {
    const receiptLogs = mockReceiptLogs(
      CONTRACT.toLowerCase(),
      FROM.toLowerCase(),
      TO.toLowerCase(),
      AMOUNT,
      MEMO
    );
    const prepared = makePrepared();
    const result = decodePactSettledFromReceipt({
      receiptLogs,
      settlementContract: prepared.contractAddress,
      prepared,
    });
    expect(result.from).toBe(getAddress(FROM));
    expect(result.to).toBe(getAddress(TO));
  });

  it("wrong contract address => throws", () => {
    const wrongContract = "0x0000000000000000000000000000000000000999";
    const receiptLogs = mockReceiptLogs(wrongContract, FROM, TO, AMOUNT, MEMO);
    const prepared = makePrepared();
    expect(() =>
      decodePactSettledFromReceipt({
        receiptLogs,
        settlementContract: getAddress(CONTRACT),
        prepared,
      })
    ).toThrow(/No PactSettled log found/);
  });

  it("missing log => throws", () => {
    const prepared = makePrepared();
    expect(() =>
      decodePactSettledFromReceipt({
        receiptLogs: [],
        settlementContract: CONTRACT,
        prepared,
      })
    ).toThrow(/No PactSettled log found/);
  });

  it("wrong memo => throws", () => {
    const receiptLogs = mockReceiptLogs(CONTRACT, FROM, TO, AMOUNT, "wrong-memo");
    const prepared = makePrepared();
    expect(() =>
      decodePactSettledFromReceipt({
        receiptLogs,
        settlementContract: CONTRACT,
        prepared,
      })
    ).toThrow(/PactSettled memo mismatch/);
  });

  it("wrong amount => throws", () => {
    const receiptLogs = mockReceiptLogs(CONTRACT, FROM, TO, AMOUNT + 1n, MEMO);
    const prepared = makePrepared();
    expect(() =>
      decodePactSettledFromReceipt({
        receiptLogs,
        settlementContract: CONTRACT,
        prepared,
      })
    ).toThrow(/PactSettled amount mismatch/);
  });

  it("wrong recipient (to) => throws", () => {
    const otherTo = "0x0000000000000000000000000000000000000003";
    const receiptLogs = mockReceiptLogs(CONTRACT, FROM, otherTo, AMOUNT, MEMO);
    const prepared = makePrepared();
    expect(() =>
      decodePactSettledFromReceipt({
        receiptLogs,
        settlementContract: CONTRACT,
        prepared,
      })
    ).toThrow(/PactSettled to mismatch/);
  });
});

describe("parseAndVerifyPactSettled", () => {
  it("delegates to decodePactSettledFromReceipt with receipt.logs", () => {
    const receiptLogs = mockReceiptLogs(CONTRACT, FROM, TO, AMOUNT, MEMO, 3);
    const prepared = makePrepared();
    const receipt = {
      logs: receiptLogs,
      blockNumber: 1,
      hash: "0xdead",
      status: 1,
    } as Parameters<typeof parseAndVerifyPactSettled>[0];
    const result = parseAndVerifyPactSettled(receipt, prepared);
    expect(result.from).toBe(getAddress(FROM));
    expect(result.to).toBe(getAddress(TO));
    expect(result.amountWei).toBe(AMOUNT);
    expect(result.memo).toBe(MEMO);
    expect(result.logIndex).toBe(3);
  });

  it("wrong topic0: no matching log", () => {
    const receiptLogs = mockReceiptLogs(CONTRACT, FROM, TO, AMOUNT, MEMO);
    receiptLogs[0].topics[0] =
      "0x0000000000000000000000000000000000000000000000000000000000000000";
    const prepared = makePrepared();
    const receipt = { logs: receiptLogs } as Parameters<typeof parseAndVerifyPactSettled>[0];
    expect(() => parseAndVerifyPactSettled(receipt, prepared)).toThrow(
      /No PactSettled log found/
    );
  });
});

describe("prepare + decodePactSettledFromReceipt", () => {
  it("prepared from prepareFromConfig() matches synthetic log from encodeEventLog", () => {
    const prepared = prepareFromConfig(
      { to: TO, amountWei: AMOUNT, memo: MEMO },
      { chainId: 662532, contractAddress: CONTRACT }
    );
    const receiptLogs = mockReceiptLogs(CONTRACT, FROM, TO, AMOUNT, MEMO);
    const result = decodePactSettledFromReceipt({
      receiptLogs,
      settlementContract: CONTRACT,
      prepared,
    });
    expect(result.to).toBe(prepared.to);
    expect(result.amountWei).toBe(prepared.amountWei);
    expect(result.memo).toBe(prepared.memo);
  });
});

describe("canonical artifact total_fee_wei", () => {
  function minimalArtifact(overrides: Partial<NobleSettlementArtifact> = {}): NobleSettlementArtifact {
    return {
      chainId: 662532,
      contractAddress: getAddress(CONTRACT),
      txHash: "0xabc",
      blockNumber: 1,
      blockTimestamp: 1700000000,
      from: getAddress(FROM),
      to: getAddress(TO),
      amountWei: AMOUNT.toString(),
      memo: MEMO,
      logIndex: 0,
      ...overrides,
    };
  }

  it("includes total_fee_wei when gas_used and effective_gas_price_wei exist", () => {
    const gasUsed = "21000";
    const effectiveGasPriceWei = "1000000000";
    const artifact = minimalArtifact({ gasUsed, effectiveGasPriceWei });
    const v1 = toNobleSettlementArtifactV1(artifact);
    expect(v1.gas_used).toBe(gasUsed);
    expect(v1.effective_gas_price_wei).toBe(effectiveGasPriceWei);
    expect(v1.total_fee_wei).toBeDefined();
    expect(v1.total_fee_wei).toBe(
      (BigInt(gasUsed) * BigInt(effectiveGasPriceWei)).toString()
    );
    expect(v1.total_fee_wei).toBe("21000000000000");
  });

  it("omits total_fee_wei when gas_used is missing", () => {
    const artifact = minimalArtifact({ effectiveGasPriceWei: "1000000000" });
    const v1 = toNobleSettlementArtifactV1(artifact);
    expect(v1.gas_used).toBeUndefined();
    expect(v1.total_fee_wei).toBeUndefined();
  });

  it("omits total_fee_wei when effective_gas_price_wei is missing", () => {
    const artifact = minimalArtifact({ gasUsed: "21000" });
    const v1 = toNobleSettlementArtifactV1(artifact);
    expect(v1.effective_gas_price_wei).toBeUndefined();
    expect(v1.total_fee_wei).toBeUndefined();
  });
});
