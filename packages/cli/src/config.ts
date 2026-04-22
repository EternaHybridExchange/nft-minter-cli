import "dotenv/config";
import { z } from "zod";
import type { SupportedChainName } from "@nft-minter/shared";

const HexPrivateKey = z.string().regex(/^0x[0-9a-fA-F]{64}$/, "must be 0x-prefixed 32-byte hex");
const HexAddress = z.string().regex(/^0x[0-9a-fA-F]{40}$/, "must be 0x-prefixed 20-byte hex");

const KeySchemas = {
  PRIVATE_KEY: HexPrivateKey,
  RPC_URL_MAINNET: z.string().url(),
  RPC_URL_SEPOLIA: z.string().url(),
  ETHERSCAN_API_KEY: z.string().min(1),
  PINATA_JWT: z.string().min(1),
  NFT_CONTRACT_ADDRESS: HexAddress,
} as const;

export type EnvKey = keyof typeof KeySchemas;

export function requireEnv<K extends EnvKey>(key: K): z.infer<(typeof KeySchemas)[K]> {
  const raw = process.env[key];
  if (raw === undefined || raw === "") {
    throw new Error(`Missing required env var: ${key}`);
  }
  const result = KeySchemas[key].safeParse(raw);
  if (!result.success) {
    const message = result.error.issues.map((i) => i.message).join("; ");
    throw new Error(`Invalid ${key}: ${message}`);
  }
  return result.data as z.infer<(typeof KeySchemas)[K]>;
}

export function rpcUrlFor(chain: SupportedChainName): string {
  return requireEnv(chain === "mainnet" ? "RPC_URL_MAINNET" : "RPC_URL_SEPOLIA");
}
