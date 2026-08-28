import {
  Client,
  PrivateKey,
  TokenMintTransaction,
} from "@hashgraph/sdk";

function getClient() {
  const client = Client.forTestnet();
  const key = PrivateKey.fromStringECDSA(process.env.HEDERA_PRIVATE_KEY);
  client.setOperator(process.env.HEDERA_ACCOUNT_ID, key);
  return client;
}

// Mints one NFT serial under the pre-created Memento collection.
// `pointer` is a short string (URL or id) — HTS NFT metadata is capped at 100 bytes.
export async function mintMemoryNft(pointer) {
  const tokenId = process.env.HEDERA_TOKEN_ID;
  if (!tokenId) {
    throw new Error("HEDERA_TOKEN_ID not set — run scripts/createCollection.js first");
  }
  const client = getClient();
  const metadata = Buffer.from(String(pointer).slice(0, 100));

  const tx = await new TokenMintTransaction()
    .setTokenId(tokenId)
    .setMetadata([metadata])
    .execute(client);

  const receipt = await tx.getReceipt(client);
  const serial = receipt.serials[0]?.toString();

  return {
    tokenId,
    serial,
    txId: tx.transactionId.toString(),
  };
}
