# Schema Generation & Governance (`docs/SCHEMA_GENERATION.md`)

## 1. Canonical Schema Source

- Canonical `.proto`: `WAProto/WAProto.proto` (from `WhiskeySockets/Baileys@bb0a87e0326ca8f882fe716c7ee42da362f73fc0`).
- Generated artifacts: `WAProto/index.js` and `WAProto/index.d.ts`.
- Generator tools: `protobufjs@7.5.6`, `protobufjs-cli@1.1.3`, plus `WAProto/fix-imports.js` (ESM import rewrite and BigInt `longToString`/`longToNumber` fast paths).

## 2. Audited Generation Commands

Do NOT edit `WAProto/index.js` or `WAProto/index.d.ts` by hand. From the `WAProto/` directory (or using updated `GenerateStatics.sh` with `cd "$(dirname "$0")"`):

```bash
cd WAProto
../node_modules/.bin/pbjs -t static-module --no-beautify -w es6 --no-bundle --no-delimited --no-verify --no-comments -o ./index.js ./WAProto.proto
../node_modules/.bin/pbjs -t static-module --no-beautify -w es6 --no-bundle --no-delimited --no-verify ./WAProto.proto | ../node_modules/.bin/pbts --no-comments -o ./index.d.ts -
node ./fix-imports.js
```

## 3. Schema Verification & Diffing

Run local AST schema verification and drift checks with:

```bash
node scripts/schema-diff.mjs
```

## 4. Upstream Extraction (`proto-extract/`, `U03`) Policy

`proto-extract/index.js` fetches `https://web.whatsapp.com/sw.js` and parses WhatsApp Web client bundle JS via `acorn`. Per Phase 0 security policy, `proto-extract/` is **audited statically only and NOT executed** during Phase 0. Any schema updates must enter via reviewed upstream updates or verified offline snapshots.
