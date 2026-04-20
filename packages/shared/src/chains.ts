import { mainnet, sepolia } from "viem/chains";
import type { Chain } from "viem";

export type SupportedChainName = "mainnet" | "sepolia";

export const SUPPORTED_CHAINS = { mainnet, sepolia } as const satisfies Record<
  SupportedChainName,
  Chain
>;

export function resolveChain(name: string): Chain {
  if (name in SUPPORTED_CHAINS) {
    return SUPPORTED_CHAINS[name as SupportedChainName];
  }
  throw new Error(
    `Unsupported chain: "${name}". Use one of: ${Object.keys(SUPPORTED_CHAINS).join(", ")}`,
  );
}

export function etherscanBaseUrl(chainName: SupportedChainName): string {
  return chainName === "mainnet" ? "https://etherscan.io" : "https://sepolia.etherscan.io";
}

export function openseaUrl(
  chainName: SupportedChainName,
  contract: string,
  tokenId: bigint | number,
): string {
  const prefix = chainName === "mainnet" ? "ethereum" : "sepolia";
  return `https://opensea.io/assets/${prefix}/${contract.toLowerCase()}/${tokenId.toString()}`;
}
