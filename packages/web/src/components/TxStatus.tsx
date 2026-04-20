"use client";

import type { Hex } from "viem";
import { useWaitForTransactionReceipt } from "wagmi";
import { etherscanBaseUrl, type SupportedChainName } from "@nft-minter/shared";

export function TxStatus({ hash, chain }: { hash: Hex | undefined; chain: SupportedChainName }) {
  const { data, isLoading, isSuccess, isError } = useWaitForTransactionReceipt({ hash });

  if (!hash) return null;

  const explorer = `${etherscanBaseUrl(chain)}/tx/${hash}`;

  return (
    <div className="rounded-md border border-neutral-800 bg-neutral-900 p-4 text-sm space-y-2">
      <div className="font-mono break-all text-xs text-neutral-400">{hash}</div>
      {isLoading && <div className="text-amber-400">Waiting for confirmation…</div>}
      {isSuccess && (
        <div className="text-emerald-400">Confirmed in block {data.blockNumber.toString()}.</div>
      )}
      {isError && <div className="text-red-400">Transaction failed.</div>}
      <a
        href={explorer}
        target="_blank"
        rel="noreferrer"
        className="inline-block text-blue-400 hover:underline"
      >
        View on Etherscan →
      </a>
    </div>
  );
}
