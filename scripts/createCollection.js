// One-time setup: creates the "Memento" NFT collection (HTS token) on Hedera
// testnet. Run once, then paste the printed HEDERA_TOKEN_ID into .env.local.
//
//   node --env-file=.env.local scripts/createCollection.js
//
import {
  Client,
  PrivateKey,
  TokenCreateTransaction,
  TokenType,
  TokenSupplyType,
} from "@hashgraph/sdk";

async function main() {
  const accountId = process.env.HEDERA_ACCOUNT_ID;
  const key = PrivateKey.fromStringECDSA(process.env.HEDERA_PRIVATE_KEY);

  const client = Client.forTestnet().setOperator(accountId, key);

  const tx = await new TokenCreateTransaction()
    .setTokenName("Memento")
    .setTokenSymbol("MEMO")
    .setTokenType(TokenType.NonFungibleUnique)
    .setSupplyType(TokenSupplyType.Infinite)
    .setTreasuryAccountId(accountId)
    .setSupplyKey(key)
    .freezeWith(client)
    .sign(key);

  const submit = await tx.execute(client);
  const receipt = await submit.getReceipt(client);

  console.log("\nCollection created ✔");
  console.log("HEDERA_TOKEN_ID=" + receipt.tokenId.toString());
  console.log("\nPaste that line into .env.local, then restart the dev server.\n");

  process.exit(0);
}

main().catch((err) => {
  console.error("Failed to create collection:", err);
  process.exit(1);
});
