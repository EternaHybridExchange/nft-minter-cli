"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAccount, useReadContract, useWriteContract } from "wagmi";
import type { Hex } from "viem";
import { ConnectButton } from "./ConnectButton";
import { TxStatus } from "./TxStatus";
import { nftContract } from "@/lib/contract";

const defaultChain = (process.env.NEXT_PUBLIC_DEFAULT_CHAIN ?? "sepolia") as "mainnet" | "sepolia";

const FormSchema = z.object({
  name: z.string().min(1, "Required"),
  description: z.string().default(""),
  quantity: z.coerce.number().int().min(1).max(50).default(1),
  file: z
    .instanceof(File, { message: "Please select an image" })
    .refine((f) => f.size <= 25 * 1024 * 1024, "Max 25MB"),
});

type FormValues = z.infer<typeof FormSchema>;

export function MintForm() {
  const { address, isConnected } = useAccount();
  const [txHash, setTxHash] = useState<Hex | undefined>(undefined);
  const [uploading, setUploading] = useState(false);
  const { writeContractAsync, isPending: writePending } = useWriteContract();

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(FormSchema),
    defaultValues: { name: "", description: "", quantity: 1 },
  });

  const { data: mintPrice } = useReadContract({ ...nftContract, functionName: "mintPrice" });

  const onSubmit = async (values: FormValues) => {
    if (!address) return;

    setUploading(true);
    const body = new FormData();
    body.append("file", values.file);
    body.append("name", values.name);
    body.append("description", values.description);

    const res = await fetch("/api/upload", { method: "POST", body });
    setUploading(false);
    if (!res.ok) {
      const { error } = (await res.json().catch(() => ({ error: "upload failed" }))) as { error?: string };
      throw new Error(error ?? "upload failed");
    }

    // NOTE: this flow mints against the existing contract baseURI. For per-token metadata
    // you would typically call setBaseURI (owner-only) after uploading all metadata. This
    // form is optimized for "the owner already set a base URI" scenarios + ownerMint.
    const quantity = BigInt(values.quantity);
    const value = mintPrice ? (mintPrice as bigint) * quantity : 0n;

    const hash = await writeContractAsync({
      ...nftContract,
      functionName: "mint",
      args: [address, quantity],
      value,
    });
    setTxHash(hash);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Mint an NFT</h1>
        <ConnectButton />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label className="block text-sm text-neutral-400 mb-1">Image</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) setValue("file", file, { shouldValidate: true });
            }}
            className="block w-full text-sm text-neutral-300 file:mr-3 file:rounded-md file:border-0 file:bg-neutral-800 file:px-3 file:py-2 file:text-sm file:text-neutral-100 hover:file:bg-neutral-700"
          />
          {errors.file && <p className="text-red-400 text-sm mt-1">{errors.file.message}</p>}
        </div>

        <div>
          <label className="block text-sm text-neutral-400 mb-1">Name</label>
          <input
            {...register("name")}
            className="w-full rounded-md bg-neutral-900 border border-neutral-800 px-3 py-2 text-sm"
            placeholder="Token #1"
          />
          {errors.name && <p className="text-red-400 text-sm mt-1">{errors.name.message}</p>}
        </div>

        <div>
          <label className="block text-sm text-neutral-400 mb-1">Description</label>
          <textarea
            {...register("description")}
            rows={3}
            className="w-full rounded-md bg-neutral-900 border border-neutral-800 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-sm text-neutral-400 mb-1">Quantity</label>
          <input
            type="number"
            min={1}
            max={50}
            {...register("quantity")}
            className="w-32 rounded-md bg-neutral-900 border border-neutral-800 px-3 py-2 text-sm"
          />
          {errors.quantity && <p className="text-red-400 text-sm mt-1">{errors.quantity.message}</p>}
        </div>

        <button
          type="submit"
          disabled={!isConnected || isSubmitting || uploading || writePending}
          className="rounded-md bg-emerald-500 px-4 py-2 text-sm font-medium text-neutral-950 hover:bg-emerald-400 disabled:bg-neutral-800 disabled:text-neutral-500"
        >
          {!isConnected
            ? "Connect wallet to mint"
            : uploading
              ? "Uploading to IPFS…"
              : writePending
                ? "Confirming in wallet…"
                : "Mint"}
        </button>
      </form>

      <TxStatus hash={txHash} chain={defaultChain} />
    </div>
  );
}
