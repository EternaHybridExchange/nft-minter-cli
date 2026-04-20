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

interface MintOptions {
  contract: string;
  to: string;
  quantity: string;
  network: SupportedChainName;
  valueEth?: string;
}

export const mintCommand = new Command("mint")
  .description("Mint tokens from the deployed contract to an address.")
  .requiredOption("--contract <address>", "Deployed contract address")
  .requiredOption("--to <address>", "Recipient address")
  .option("--quantity <n>", "Number of tokens to mint", "1")
  .option("--network <chain>", `Target chain (${Object.keys(SUPPORTED_CHAINS).join("|")})`, "sepolia")
  .option("--value-eth <eth>", "Override msg.value in ETH (defaults to mintPrice * quantity)")
  .action(async (opts: MintOptions) => {
    const clients = createClients(opts.network);
    const contract = getNftContract(opts.contract as Address, clients);
    const quantity = BigInt(opts.quantity);

    const value =
      opts.valueEth !== undefined
        ? parseEther(opts.valueEth)
        : (await contract.read.mintPrice()) * quantity;

    console.log(`Network: ${opts.network}`);
    console.log(`Contract: ${opts.contract}`);
    console.log(`Recipient: ${opts.to}`);
    console.log(`Quantity: ${quantity.toString()}`);
    console.log(`Value: ${value.toString()} wei`);

    const spinner = ora("Submitting mint tx…").start();
    const hash: Hex = await contract.write.mint([opts.to as Address, quantity], { value });
    spinner.text = `Waiting for confirmation… ${hash}`;
    const receipt = await clients.publicClient.waitForTransactionReceipt({ hash });
    spinner.succeed(`Mint confirmed in block ${receipt.blockNumber}.`);
    console.log(`Explorer: ${etherscanBaseUrl(opts.network)}/tx/${hash}`);
  });
