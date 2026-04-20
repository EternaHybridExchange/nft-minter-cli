import type { Address } from "viem";
import { eternaImageNftAbi } from "@nft-minter/shared";

export const contractAddress = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS ?? "0x") as Address;

export const nftContract = {
  address: contractAddress,
  abi: eternaImageNftAbi,
} as const;
