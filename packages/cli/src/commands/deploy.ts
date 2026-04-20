import { execSync } from "node:child_process";
import { Command } from "commander";
import ora from "ora";
import { parseEther } from "viem";
import { SUPPORTED_CHAINS, type SupportedChainName } from "@nft-minter/shared";
import { requireEnv, rpcUrlFor } from "../config.js";

interface DeployOptions {
  name: string;
  symbol: string;
  baseUri: string;
  maxSupply: string;
  price: string;
  network: SupportedChainName;
  owner?: string;
  verify: boolean;
}

export const deployCommand = new Command("deploy")
  .description("Deploy the EternaImageNFT contract via `forge script`.")
  .requiredOption("--name <string>", "Collection name")
  .requiredOption("--symbol <string>", "Collection symbol")
  .option("--base-uri <string>", "Base URI (e.g. ipfs://<cid>/)", "")
  .requiredOption("--max-supply <number>", "Maximum token supply")
  .option("--price <eth>", "Mint price in ETH (e.g. 0.01)", "0")
  .option("--network <chain>", `Target chain (${Object.keys(SUPPORTED_CHAINS).join("|")})`, "sepolia")
  .option("--owner <address>", "Owner address (defaults to deployer)")
  .option("--no-verify", "Skip Etherscan verification")
  .action(async (opts: DeployOptions) => {
    if (!(opts.network in SUPPORTED_CHAINS)) {
      throw new Error(`Unsupported network: ${opts.network}`);
    }
    const priceWei = parseEther(opts.price).toString();
    const rpcUrl = rpcUrlFor(opts.network);
    const privateKey = requireEnv("PRIVATE_KEY");

    const env = {
      ...process.env,
      NFT_NAME: opts.name,
      NFT_SYMBOL: opts.symbol,
      NFT_BASE_URI: opts.baseUri,
      NFT_MAX_SUPPLY: opts.maxSupply,
      NFT_MINT_PRICE_WEI: priceWei,
      ...(opts.owner ? { NFT_OWNER: opts.owner } : {}),
    };

    const args = [
      "script",
      "script/Deploy.s.sol",
      "--rpc-url",
      rpcUrl,
      "--private-key",
      privateKey,
      "--broadcast",
    ];
    if (opts.verify) {
      args.push("--verify");
    }

    const spinner = ora(`Deploying to ${opts.network}…`).start();
    try {
      execSync(`forge ${args.map((a) => JSON.stringify(a)).join(" ")}`, {
        cwd: "contracts",
        env,
        stdio: "inherit",
      });
      spinner.succeed("Deployment complete. Check the broadcast output above for the contract address.");
    } catch (err) {
      spinner.fail("Deployment failed.");
      throw err;
    }
  });
