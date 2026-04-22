import { Command } from "commander";
import ora from "ora";
import { parseEther, type Address, type Hex } from "viem";
import {
  etherscanBaseUrl,
  SUPPORTED_CHAINS,
  type SupportedChainName,
} from "@nft-minter/shared";
import { createClients } from "../lib/wallet.js";
import { getNftContract } from "../lib/contract.js";
import { parseMintedTokenIds } from "../lib/events.js";

interface MintOptions {
  contract: string;
  to: string;
  quantity: string;
  network: SupportedChainName;
  valueEth?: string;
  json: boolean;
}

export const mintCommand = new Command("mint")
  .description("Mint tokens from the deployed contract to an address.")
  .requiredOption("--contract <address>", "Deployed contract address")
  .requiredOption("--to <address>", "Recipient address")
  .option("--quantity <n>", "Number of tokens to mint", "1")
  .option("--network <chain>", `Target chain (${Object.keys(SUPPORTED_CHAINS).join("|")})`, "sepolia")
  .option("--value-eth <eth>", "Override msg.value in ETH (defaults to mintPrice * quantity)")
  .option("--json", "Emit a machine-readable JSON result (silences human-friendly output)", false)
  .action(async (opts: MintOptions) => {
    const clients = createClients(opts.network);
    const contractAddr = opts.contract as Address;
    const contract = getNftContract(contractAddr, clients);
    const quantity = BigInt(opts.quantity);

    const value =
      opts.valueEth !== undefined
        ? parseEther(opts.valueEth)
        : (await contract.read.mintPrice()) * quantity;

    if (!opts.json) {
      console.log(`Network: ${opts.network}`);
      console.log(`Contract: ${opts.contract}`);
      console.log(`Recipient: ${opts.to}`);
      console.log(`Quantity: ${quantity.toString()}`);
      console.log(`Value: ${value.toString()} wei`);
    }

    const spinner = opts.json ? null : ora("Submitting mint tx…").start();
    const hash: Hex = await contract.write.mint([opts.to as Address, quantity], { value });
    if (spinner) spinner.text = `Waiting for confirmation… ${hash}`;
    const receipt = await clients.publicClient.waitForTransactionReceipt({ hash });
    const tokenIds = parseMintedTokenIds(receipt, contractAddr);

    if (opts.json) {
      process.stdout.write(
        JSON.stringify({
          txHash: hash,
          blockNumber: receipt.blockNumber.toString(),
          contract: contractAddr,
          recipient: opts.to,
          quantity: quantity.toString(),
          tokenIds: tokenIds.map((id) => id.toString()),
          network: opts.network,
        }) + "\n",
      );
      return;
    }

    spinner?.succeed(`Mint confirmed in block ${receipt.blockNumber}.`);
    console.log(`Minted tokenIds: ${tokenIds.map((id) => id.toString()).join(", ")}`);
    console.log(`Explorer: ${etherscanBaseUrl(opts.network)}/tx/${hash}`);
  });
