# Comparative Benchmarks (`U01` / `0.0.0-dev.0` vs `0.0.0-dev.1`)

- **Environment:** `v24.22.3`, `Linux 6.8.0-149-generic x64` (4 CPU)
- **Pre-declared Trigger:** Investigate reproducible `>10%` median regression.
- **Cold Import (`0.0.0-dev.0`):** median `214.5 ms` (p95 `222.9 ms`)
- **Cold Import (`0.0.0-dev.1`):** median `223.05 ms` (p95 `230.6 ms`)

| Workload | `0.0.0-dev.0` ops/s (median ms) | `0.0.0-dev.1` ops/s (median ms) |
|---|---|---|
| `upstream.U01.generateWAMessageContent(text)` | 172411 (0.0046 ms) | 119291 (0.0024 ms) |
| `buildNativeFlowButtonsMessage(3 btns)` | 82317 (0.0103 ms) | 83698 (0.0079 ms) |
| `WAProto.Message.encode+decode` | 411057 (0.0022 ms) | 392221 (0.0018 ms) |
| `EventDeduplicator.seenOrRecord` | 1335328 (0.0006 ms) | 1554167 (0.0004 ms) |
