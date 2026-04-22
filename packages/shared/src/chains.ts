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
  if (chainName !== "mainnet") {
    throw new Error(`OpenSea no longer supports testnets — use nftViewerUrl() instead.`);
  }
  return `https://opensea.io/assets/ethereum/${contract.toLowerCase()}/${tokenId.toString()}`;
}

/// Returns a URL where the user can preview the minted NFT.
/// - mainnet → OpenSea
/// - testnets (e.g. sepolia) → Etherscan's built-in NFT viewer, since OpenSea
///   discontinued testnet support in 2025.
export function nftViewerUrl(
  chainName: SupportedChainName,
  contract: string,
  tokenId: bigint | number,
): { name: string; url: string } {
  if (chainName === "mainnet") {
    return { name: "OpenSea", url: openseaUrl(chainName, contract, tokenId) };
  }
  return {
    name: "Etherscan NFT",
    url: `${etherscanBaseUrl(chainName)}/nft/${contract.toLowerCase()}/${tokenId.toString()}`,
  };
}
