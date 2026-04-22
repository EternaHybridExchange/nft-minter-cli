import { Command } from "commander";
import ora from "ora";
import { parseEther, type Address, type Hex } from "viem";
import {
  etherscanBaseUrl,
  SUPPORTED_CHAINS,
  type SupportedChainName,
} from "@nft-minter/shared";
import { loadManifest } from "../lib/manifest.js";
import { createClients } from "../lib/wallet.js";
import { getNftContract } from "../lib/contract.js";
import { parseMintedTokenIds } from "../lib/events.js";

interface BatchMintOptions {
  contract: string;
  to?: string;
  manifest: string;
  network: SupportedChainName;
  valueEth?: string;
  owner: boolean;
  json: boolean;
}

/// Batch mint — issues a single `mint(to, quantity)` tx where quantity = manifest.tokens.length.
/// ERC721A's _mint is O(1) regardless of quantity, so one tx mints the whole batch cheaply.
export const batchMintCommand = new Command("batch-mint")
  .description("Batch-mint an entire manifest in a single transaction.")
  .requiredOption("--contract <address>", "Deployed contract address")
  .option("--to <address>", "Recipient address (defaults to deployer)")
  .requiredOption("--manifest <file>", "Manifest JSON file")
  .option("--network <chain>", `Target chain (${Object.keys(SUPPORTED_CHAINS).join("|")})`, "sepolia")
  .option("--value-eth <eth>", "Override msg.value in ETH (defaults to mintPrice * quantity)")
  .option("--owner", "Use ownerMint (free, owner-only) instead of public mint", false)
  .option("--json", "Emit a machine-readable JSON result (silences human-friendly output)", false)
  .action(async (opts: BatchMintOptions) => {
    const { manifest } = await loadManifest(opts.manifest);
    const clients = createClients(opts.network);
    const contractAddr = opts.contract as Address;
    const contract = getNftContract(contractAddr, clients);

    const quantity = BigInt(manifest.tokens.length);
    const recipient = (opts.to ?? clients.address) as Address;

    if (!opts.json) {
      console.log(`Manifest: ${opts.manifest} (${manifest.name})`);
      console.log(`Network: ${opts.network}`);
      console.log(`Contract: ${opts.contract}`);
      console.log(`Recipient: ${recipient}`);
      console.log(`Quantity: ${quantity.toString()}`);
      console.log(`Path: ${opts.owner ? "ownerMint (free)" : "mint (paid)"}`);
    }

    const spinner = opts.json ? null : ora("Submitting batch mint tx…").start();
    let hash: Hex;
    if (opts.owner) {
      hash = await contract.write.ownerMint([recipient, quantity]);
    } else {
      const value =
        opts.valueEth !== undefined
          ? parseEther(opts.valueEth)
          : (await contract.read.mintPrice()) * quantity;
      hash = await contract.write.mint([recipient, quantity], { value });
    }

    if (spinner) spinner.text = `Waiting for confirmation… ${hash}`;
    const receipt = await clients.publicClient.waitForTransactionReceipt({ hash });
    const tokenIds = parseMintedTokenIds(receipt, contractAddr);

    if (opts.json) {
      process.stdout.write(
        JSON.stringify({
          txHash: hash,
          blockNumber: receipt.blockNumber.toString(),
          contract: contractAddr,
          recipient,
          quantity: quantity.toString(),
          tokenIds: tokenIds.map((id) => id.toString()),
          network: opts.network,
        }) + "\n",
      );
      return;
    }

    spinner?.succeed(`Batch mint confirmed in block ${receipt.blockNumber}.`);
    console.log(`Minted tokenIds: ${tokenIds.map((id) => id.toString()).join(", ")}`);
    console.log(`Explorer: ${etherscanBaseUrl(opts.network)}/tx/${hash}`);
  });
