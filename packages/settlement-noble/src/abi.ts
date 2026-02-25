/**
 * PactSettlement contract ABI and event topic0 for Noble devnet.
 * Contract: settle(address to, string memo) payable
 * Event: PactSettled(address indexed from, address indexed to, uint256 amount, string memo)
 */

import { id } from "ethers";

export const PACT_SETTLEMENT_ABI = [
  "function settle(address to, string memo) payable",
  "event PactSettled(address indexed from, address indexed to, uint256 amount, string memo)",
] as const;

/** topic0 = keccak256("PactSettled(address,address,uint256,string)") */
export const PACT_SETTLED_TOPIC0 = id("PactSettled(address,address,uint256,string)");
