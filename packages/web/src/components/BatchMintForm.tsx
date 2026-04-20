"use client";

import { useState } from "react";
import { useAccount, useReadContract, useWriteContract } from "wagmi";
import type { Hex } from "viem";
import { ConnectButton } from "./ConnectButton";
import { TxStatus } from "./TxStatus";
import { nftContract } from "@/lib/contract";

const defaultChain = (process.env.NEXT_PUBLIC_DEFAULT_CHAIN ?? "sepolia") as "mainnet" | "sepolia";

export function BatchMintForm() {
  const { address, isConnected } = useAccount();
  const [quantity, setQuantity] = useState(10);
  const [txHash, setTxHash] = useState<Hex | undefined>(undefined);
  const { writeContractAsync, isPending } = useWriteContract();
  const { data: mintPrice } = useReadContract({ ...nftContract, functionName: "mintPrice" });

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!address) return;
    const qty = BigInt(quantity);
    const value = mintPrice ? (mintPrice as bigint) * qty : 0n;
    const hash = await writeContractAsync({
      ...nftContract,
      functionName: "mint",
      args: [address, qty],
      value,
    });
    setTxHash(hash);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Batch mint</h1>
        <ConnectButton />
      </div>

      <p className="text-sm text-neutral-400">
        Mint up to 100 tokens in a single transaction. Metadata must already be set via{" "}
        <code className="rounded bg-neutral-900 px-1">setBaseURI</code> on the contract — use the CLI&apos;s{" "}
        <code className="rounded bg-neutral-900 px-1">upload</code> command first, then call{" "}
        <code className="rounded bg-neutral-900 px-1">setBaseURI</code> with the folder CID.
      </p>

      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="block text-sm text-neutral-400 mb-1">Quantity</label>
          <input
            type="number"
            min={1}
            max={100}
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
            className="w-32 rounded-md bg-neutral-900 border border-neutral-800 px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={!isConnected || isPending}
          className="rounded-md bg-emerald-500 px-4 py-2 text-sm font-medium text-neutral-950 hover:bg-emerald-400 disabled:bg-neutral-800 disabled:text-neutral-500"
        >
          {!isConnected
            ? "Connect wallet to mint"
            : isPending
              ? "Confirming…"
              : `Batch mint ${quantity} tokens`}
        </button>
      </form>

      <TxStatus hash={txHash} chain={defaultChain} />
    </div>
  );
}
