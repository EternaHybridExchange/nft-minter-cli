import { Command } from "commander";
import { initCommand } from "./commands/init.js";
import { dropCommand } from "./commands/drop.js";
import { deployCommand } from "./commands/deploy.js";
import { uploadCommand } from "./commands/upload.js";
import { mintCommand } from "./commands/mint.js";
import { batchMintCommand } from "./commands/batch-mint.js";
import { verifyCommand } from "./commands/verify.js";

const program = new Command();

program
  .name("nft-mint")
  .description(
    "Open-source NFT image minter for Ethereum (ERC-721A).\n\n" +
      "Fastest path:  nft-mint init my-drop  →  add images  →  nft-mint drop --manifest my-drop/manifest.json --network sepolia --mint",
  )
  .version("0.1.0");

// Order matters for --help readability: high-level flows first, low-level primitives after.
program.addCommand(initCommand);
program.addCommand(dropCommand);
program.addCommand(uploadCommand);
program.addCommand(deployCommand);
program.addCommand(batchMintCommand);
program.addCommand(mintCommand);
program.addCommand(verifyCommand);

program.parseAsync(process.argv).catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`\n[error] ${message}`);
  process.exit(1);
});
