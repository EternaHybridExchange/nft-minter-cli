import { parseEventLogs, zeroAddress, type Address, type TransactionReceipt } from "viem";
import { eternaImageNftAbi } from "@nft-minter/shared";

/// Extracts the tokenIds newly minted in a transaction by filtering `Transfer`
/// events whose `from == 0x00…00` and originating from the given contract.
/// IDs are returned in ascending order.
export function parseMintedTokenIds(
  receipt: TransactionReceipt,
  contract: Address,
): bigint[] {
  const normalized = contract.toLowerCase();
  const logs = parseEventLogs({
    abi: eternaImageNftAbi,
    eventName: "Transfer",
    logs: receipt.logs,
  });
  return logs
    .filter(
      (log) =>
        log.address.toLowerCase() === normalized &&
        log.args.from.toLowerCase() === zeroAddress,
    )
    .map((log) => log.args.tokenId)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/// Extracts tokenIds that were transferred (non-mint) in a transaction.
/// Useful for confirming a `transferNft` call.
export function parseTransferredTokenIds(
  receipt: TransactionReceipt,
  contract: Address,
): bigint[] {
  const normalized = contract.toLowerCase();
  const logs = parseEventLogs({
    abi: eternaImageNftAbi,
    eventName: "Transfer",
    logs: receipt.logs,
  });
  return logs
    .filter(
      (log) =>
        log.address.toLowerCase() === normalized &&
        log.args.from.toLowerCase() !== zeroAddress,
    )
    .map((log) => log.args.tokenId)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}
