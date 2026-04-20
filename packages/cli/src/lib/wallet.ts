import { createPublicClient, createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import type { Hex, PublicClient, WalletClient } from "viem";
import { resolveChain, type SupportedChainName } from "@nft-minter/shared";
import { requireEnv, rpcUrlFor } from "../config.js";

export interface Clients {
  publicClient: PublicClient;
  walletClient: WalletClient;
  address: Hex;
  chainName: SupportedChainName;
}

export function createClients(chainName: SupportedChainName): Clients {
  const chain = resolveChain(chainName);
  const transport = http(rpcUrlFor(chainName));
  const privateKey = requireEnv("PRIVATE_KEY") as Hex;
  const account = privateKeyToAccount(privateKey);

  const publicClient = createPublicClient({ chain, transport });
  const walletClient = createWalletClient({ account, chain, transport });

  return {
    publicClient,
    walletClient,
    address: account.address,
    chainName,
  };
}
