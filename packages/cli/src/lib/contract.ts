import { getContract, type Address, type GetContractReturnType } from "viem";
import { eternaImageNftAbi } from "@nft-minter/shared";
import type { Clients } from "./wallet.js";

export type NftContract = GetContractReturnType<
  typeof eternaImageNftAbi,
  { public: Clients["publicClient"]; wallet: Clients["walletClient"] }
>;

export function getNftContract(address: Address, clients: Clients): NftContract {
  return getContract({
    address,
    abi: eternaImageNftAbi,
    client: { public: clients.publicClient, wallet: clients.walletClient },
  });
}
