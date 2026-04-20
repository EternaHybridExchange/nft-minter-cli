import { execSync } from "node:child_process";
import { Command } from "commander";
import ora from "ora";
import { parseEther, encodeAbiParameters } from "viem";
import { SUPPORTED_CHAINS, type SupportedChainName } from "@nft-minter/shared";
import { requireEnv } from "../config.js";

interface VerifyOptions {
  address: string;
  network: SupportedChainName;
  name: string;
  symbol: string;
  baseUri: string;
  maxSupply: string;
  price: string;
  owner: string;
}

export const verifyCommand = new Command("verify")
  .description("Verify a deployed contract on Etherscan via `forge verify-contract`.")
  .requiredOption("--address <addr>", "Deployed contract address")
  .option("--network <chain>", `Target chain (${Object.keys(SUPPORTED_CHAINS).join("|")})`, "sepolia")
  .requiredOption("--name <string>", "Constructor arg: name")
  .requiredOption("--symbol <string>", "Constructor arg: symbol")
  .requiredOption("--base-uri <string>", "Constructor arg: baseURI")
  .requiredOption("--max-supply <n>", "Constructor arg: maxSupply")
  .requiredOption("--price <eth>", "Constructor arg: mintPrice in ETH")
  .requiredOption("--owner <addr>", "Constructor arg: owner")
  .action(async (opts: VerifyOptions) => {
    const etherscanKey = requireEnv("ETHERSCAN_API_KEY");

    const constructorArgs = encodeAbiParameters(
      [
        { type: "string" },
        { type: "string" },
        { type: "string" },
        { type: "uint256" },
        { type: "uint256" },
        { type: "address" },
      ],
      [opts.name, opts.symbol, opts.baseUri, BigInt(opts.maxSupply), parseEther(opts.price), opts.owner as `0x${string}`],
    );

    const spinner = ora(`Verifying ${opts.address} on ${opts.network}…`).start();
    try {
      execSync(
        [
          "forge verify-contract",
          opts.address,
          "src/EternaImageNFT.sol:EternaImageNFT",
          `--chain ${opts.network}`,
          `--etherscan-api-key ${JSON.stringify(etherscanKey)}`,
          `--constructor-args ${constructorArgs}`,
          "--watch",
        ].join(" "),
        { cwd: "contracts", stdio: "inherit" },
      );
      spinner.succeed("Verification submitted.");
    } catch (err) {
      spinner.fail("Verification failed.");
      throw err;
    }
  });
