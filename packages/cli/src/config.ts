import "dotenv/config";
import { z } from "zod";
import type { SupportedChainName } from "@nft-minter/shared";

const HexPrivateKey = z.string().regex(/^0x[0-9a-fA-F]{64}$/, "PRIVATE_KEY must be 0x-prefixed 32-byte hex");
const HexAddress = z.string().regex(/^0x[0-9a-fA-F]{40}$/, "must be 0x-prefixed 20-byte hex");

const EnvSchema = z.object({
  PRIVATE_KEY: HexPrivateKey.optional(),
  RPC_URL_MAINNET: z.string().url().optional(),
  RPC_URL_SEPOLIA: z.string().url().optional(),
  ETHERSCAN_API_KEY: z.string().min(1).optional(),
  PINATA_JWT: z.string().min(1).optional(),
  NFT_CONTRACT_ADDRESS: HexAddress.optional(),
});

export type Env = z.infer<typeof EnvSchema>;

let cached: Env | null = null;

export function loadEnv(): Env {
  if (cached) return cached;
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment:\n${issues}`);
  }
  cached = parsed.data;
  return cached;
}

export function requireEnv<K extends keyof Env>(key: K): NonNullable<Env[K]> {
  const env = loadEnv();
  const value = env[key];
  if (value === undefined || value === null || value === "") {
    throw new Error(`Missing required env var: ${String(key)}`);
  }
  return value as NonNullable<Env[K]>;
}

export function rpcUrlFor(chain: SupportedChainName): string {
  const env = loadEnv();
  const url = chain === "mainnet" ? env.RPC_URL_MAINNET : env.RPC_URL_SEPOLIA;
  if (!url) throw new Error(`Missing RPC URL for ${chain}. Set RPC_URL_${chain.toUpperCase()} in .env`);
  return url;
}
