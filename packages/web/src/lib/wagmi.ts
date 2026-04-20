import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { mainnet, sepolia } from "wagmi/chains";

const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ?? "";

if (!projectId) {
  // Surface in dev but don't crash prod builds that may set it at runtime.
  // eslint-disable-next-line no-console
  console.warn("NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID is not set. WalletConnect connectors will be disabled.");
}

export const wagmiConfig = getDefaultConfig({
  appName: "Eterna NFT Minter",
  projectId: projectId || "placeholder",
  chains: [mainnet, sepolia],
  ssr: true,
});
