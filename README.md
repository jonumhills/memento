# Memento

Turn experiences into memories.

Built in a single session for DevFest DC 2026.

## What is the product

Memento is a small web app that turns a photo from an event into a saved digital memory card. You take or upload a photo, the app pulls the location and time from it (or asks you, or falls back to the DevFest DC 2026 event), you add a short note, and it saves a finished card with the photo, event details, and note, while also saving the memory as an NFT etched into the Hedera blockchain so it has a permanent, verifiable record outside the app itself.

## What is an NFT

An NFT is a unique record on a blockchain that says a specific thing exists and belongs to something. It does not have to hold the actual file, most of the time it just holds a small pointer and a serial number that anyone can check.

In Memento, each saved memory can get one NFT minted on the Hedera testnet. The NFT does not store the photo. It stores a short link back to the photo (served by this app) and a serial number you can look up on HashScan, Hedera's public block explorer. The photo, note, and event details all live in the app's own database. The NFT is just a small stamped receipt proving the memory was minted at a point in time.

## How it works

1. Tap an NFC tag at the event to check in, or skip that step.
2. Take a photo with the webcam, upload one, or use the phone camera.
3. The app reads GPS and timestamp from the photo when available, asks for the location when it is not, or falls back to the seeded DevFest DC 2026 event.
4. Write a short note about what you want to remember, or skip it.
5. The app generates a decorated memory card and saves it instantly in the browser.
6. In the background, it uploads the photo and details to Supabase and mints an NFT receipt on the Hedera testnet.
7. Every memory from every device shows up together in one shared gallery on the home page.

## Architecture

```mermaid
graph TB
    subgraph "Capture in the Browser"
        NFC[NFC Tag Check In<br/>Web NFC reader]
        CAM[Webcam or Photo Upload]
        EXIF[Read GPS and Timestamp<br/>or ask, or fall back to seed]
        DEC[Draw Memory Card<br/>canvas overlay of title, event, location]
        LS[(localStorage<br/>instant local save)]
    end

    subgraph "Next.js App on Vercel"
        HOME[Home and Gallery Page]
        API1[Save and List Memories<br/>/api/memories]
        API2[Serve Photo<br/>/api/image/id]
        API3[Mint NFT<br/>/api/mint]
    end

    subgraph "Supabase Postgres"
        DB[(memories table<br/>photo, note, event,<br/>location, hedera fields)]
    end

    subgraph "Hedera Testnet"
        TOKEN[Memento NFT Collection<br/>Hedera Token Service]
        MINT[Mint one NFT per memory]
        HASH[HashScan<br/>public NFT record]
    end

    NFC --> CAM --> EXIF --> DEC --> LS
    LS --> API1 --> DB
    DB --> API2
    API1 --> API3 --> TOKEN --> MINT
    MINT --> DB
    MINT --> HASH
    HOME --> API1
    HOME --> API2

    style TOKEN fill:#33e667,color:#06170b
    style MINT fill:#33e667,color:#06170b
    style HASH fill:#33e667,color:#06170b
    style DB fill:#3ecf8e,color:#06170b
```

## Tech stack

- Next.js App Router and Tailwind CSS
- Web NFC, getUserMedia, EXIF parsing with exifr, and the Geolocation API in the browser
- Supabase Postgres for storing memories and photos
- Hedera Testnet and the Hedera Token Service for minting one NFT per saved memory
- HashScan as the public explorer link for each minted NFT

## Running locally

```
npm install
```

Copy your own values into a `.env.local` file at the project root. It needs:

```
DATABASE_URL
HEDERA_NETWORK
HEDERA_ACCOUNT_ID
HEDERA_PRIVATE_KEY
HEDERA_TOKEN_ID
```

Two one time setup scripts create the database table and the NFT collection:

```
node --env-file=.env.local scripts/setupDb.js
node --env-file=.env.local scripts/createCollection.js
```

The second script prints a token id. Put it in `.env.local` as `HEDERA_TOKEN_ID`, then start the app:

```
npm run dev
```

## Deploying

The app deploys as a normal Next.js project on Vercel. Add the same environment variables listed above in the Vercel project settings, then redeploy.

Use Supabase's connection pooler for `DATABASE_URL`, not the direct database host. Vercel's serverless functions do not have IPv6 egress, and Supabase's direct host on many projects only resolves over IPv6. The pooler host is IPv4 compatible and avoids that failure.
