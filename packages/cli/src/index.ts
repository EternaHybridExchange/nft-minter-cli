import { Command } from "commander";
import { deployCommand } from "./commands/deploy.js";
import { uploadCommand } from "./commands/upload.js";
import { mintCommand } from "./commands/mint.js";
import { batchMintCommand } from "./commands/batch-mint.js";
import { verifyCommand } from "./commands/verify.js";

const program = new Command();

program
  .name("nft-mint")
  .description("Open-source NFT image minter CLI for Ethereum (ERC-721A).")
  .version("0.1.0");

program.addCommand(deployCommand);
program.addCommand(uploadCommand);
program.addCommand(mintCommand);
program.addCommand(batchMintCommand);
program.addCommand(verifyCommand);

program.parseAsync(process.argv).catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`\n[error] ${message}`);
  process.exit(1);
});
