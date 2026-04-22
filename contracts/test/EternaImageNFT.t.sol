// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import { Test } from "forge-std/Test.sol";
import { EternaImageNFT } from "../src/EternaImageNFT.sol";

contract EternaImageNFTTest is Test {
    EternaImageNFT internal nft;

    address internal owner = makeAddr("owner");
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");

    string internal constant BASE_URI = "ipfs://QmTestCid/";
    uint256 internal constant MAX_SUPPLY = 100;
    uint256 internal constant MINT_PRICE = 0.01 ether;

    function setUp() public {
        nft = new EternaImageNFT("Eterna", "ETI", BASE_URI, MAX_SUPPLY, MINT_PRICE, owner);
        vm.deal(alice, 10 ether);
        vm.deal(bob, 10 ether);
    }

    function test_Constructor_SetsMetadata() public view {
        assertEq(nft.name(), "Eterna");
        assertEq(nft.symbol(), "ETI");
        assertEq(nft.owner(), owner);
        assertEq(nft.MAX_SUPPLY(), MAX_SUPPLY);
        assertEq(nft.mintPrice(), MINT_PRICE);
    }

    function test_SingleMint_Succeeds() public {
        vm.prank(alice);
        nft.mint{ value: MINT_PRICE }(alice, 1);
        assertEq(nft.balanceOf(alice), 1);
        assertEq(nft.ownerOf(1), alice);
        assertEq(nft.tokenURI(1), string.concat(BASE_URI, "1"));
    }

    function test_BatchMint_Succeeds() public {
        uint256 qty = 10;
        vm.prank(alice);
        nft.mint{ value: MINT_PRICE * qty }(alice, qty);
        assertEq(nft.balanceOf(alice), qty);
        assertEq(nft.totalMinted(), qty);
        for (uint256 i = 1; i <= qty; i++) {
            assertEq(nft.ownerOf(i), alice);
        }
    }

    function test_BatchMint_IsCheaperThanLooping() public {
        uint256 qty = 20;

        vm.prank(alice);
        uint256 gasBatch = gasleft();
        nft.mint{ value: MINT_PRICE * qty }(alice, qty);
        gasBatch = gasBatch - gasleft();

        vm.startPrank(bob);
        uint256 gasLoop = gasleft();
        for (uint256 i = 0; i < qty; i++) {
            nft.mint{ value: MINT_PRICE }(bob, 1);
        }
        gasLoop = gasLoop - gasleft();
        vm.stopPrank();

        assertLt(gasBatch, gasLoop, "batch mint should use less gas than loop");
    }

    function test_Mint_Reverts_IfInsufficientPayment() public {
        vm.prank(alice);
        vm.expectRevert(EternaImageNFT.InsufficientPayment.selector);
        nft.mint{ value: MINT_PRICE - 1 }(alice, 1);
    }

    function test_Mint_Reverts_IfZeroQuantity() public {
        vm.prank(alice);
        vm.expectRevert(EternaImageNFT.ZeroQuantity.selector);
        nft.mint{ value: 0 }(alice, 0);
    }

    function test_Mint_Reverts_IfExceedsSupply() public {
        vm.prank(alice);
        vm.expectRevert(EternaImageNFT.SoldOut.selector);
        nft.mint{ value: MINT_PRICE * (MAX_SUPPLY + 1) }(alice, MAX_SUPPLY + 1);
    }

    function test_OwnerMint_Succeeds_Free() public {
        vm.prank(owner);
        nft.ownerMint(alice, 5);
        assertEq(nft.balanceOf(alice), 5);
    }

    function test_OwnerMint_Reverts_IfNotOwner() public {
        vm.prank(alice);
        vm.expectRevert();
        nft.ownerMint(alice, 1);
    }

    function test_SetBaseURI_OnlyOwner() public {
        vm.prank(owner);
        nft.setBaseURI("ipfs://NewCid/");

        vm.prank(alice);
        nft.mint{ value: MINT_PRICE }(alice, 1);
        assertEq(nft.tokenURI(1), "ipfs://NewCid/1");

        vm.prank(alice);
        vm.expectRevert();
        nft.setBaseURI("bad");
    }

    function test_SetMintPrice_OnlyOwner() public {
        vm.prank(owner);
        nft.setMintPrice(0.05 ether);
        assertEq(nft.mintPrice(), 0.05 ether);
    }

    function test_Withdraw_SendsBalanceToOwner() public {
        vm.prank(alice);
        nft.mint{ value: MINT_PRICE * 3 }(alice, 3);

        uint256 before = owner.balance;
        vm.prank(owner);
        nft.withdraw();
        assertEq(owner.balance - before, MINT_PRICE * 3);
        assertEq(address(nft).balance, 0);
    }

    function test_Withdraw_OnlyOwner() public {
        vm.prank(alice);
        vm.expectRevert();
        nft.withdraw();
    }
}
