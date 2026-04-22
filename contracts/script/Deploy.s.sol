// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import { Script, console } from "forge-std/Script.sol";
import { EternaImageNFT } from "../src/EternaImageNFT.sol";

/// @notice Deploys EternaImageNFT. Reads config from env.
///
/// Usage:
///   forge script script/Deploy.s.sol \
///     --rpc-url sepolia --broadcast --verify \
///     --private-key $PRIVATE_KEY
///
/// Required env:
///   NFT_NAME, NFT_SYMBOL, NFT_BASE_URI, NFT_MAX_SUPPLY, NFT_MINT_PRICE_WEI
contract Deploy is Script {
    function run() external returns (EternaImageNFT nft) {
        string memory name = vm.envString("NFT_NAME");
        string memory symbol = vm.envString("NFT_SYMBOL");
        string memory baseURI = vm.envString("NFT_BASE_URI");
        uint256 maxSupply = vm.envUint("NFT_MAX_SUPPLY");
        uint256 mintPrice = vm.envUint("NFT_MINT_PRICE_WEI");
        address owner = vm.envOr("NFT_OWNER", msg.sender);

        vm.startBroadcast();
        nft = new EternaImageNFT(name, symbol, baseURI, maxSupply, mintPrice, owner);
        vm.stopBroadcast();

        console.log("EternaImageNFT deployed at:", address(nft));
        console.log("Owner:", owner);
        console.log("Max supply:", maxSupply);
        console.log("Mint price (wei):", mintPrice);
    }
}
