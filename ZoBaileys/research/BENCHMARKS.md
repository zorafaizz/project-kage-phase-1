# Controlled Local Benchmarks (`research/BENCHMARKS.md`)

**Date:** 2026-11-29  
**Script:** [benchmark.mjs](file:///root/projects/whatsapp/ZoBaileys/scripts/benchmark.mjs)  
**Machine:** Linux `6.8.0-149-generic` `x64`, 4 CPUs, Node.js `v24.22.3`  
**Methodology:** Warmup iterations followed by measured loops over identical synthetic inputs; reports median, p95 latency, throughput (ops/sec), and heap delta. These are local CPU/memory measurements only, not real WhatsApp network latency.

## Cold Package Import

- **Cold ESM import (`import('./lib/index.js')` across 5 subprocess runs):**
  - Median: **192.75 ms**
  - P95: **223.23 ms**

## Workload Throughput & Latency

| Workload | Warmup | Iterations | Median (ms) | P95 (ms) | Ops/sec | Heap Delta (KB) |
|---|---:|---:|---:|---:|---:|---:|
| `upstream.generateWAMessageContent(text)` | 50 | 500 | 0.0046 | 0.0078 | 95,915 | -3,259.6 |
| `zobaileys.buildNativeFlowButtonsMessage(3 btns + roundTrip)` | 50 | 500 | 0.0068 | 0.0340 | 94,680 | +4,247.1 |
| `zobaileys.buildCarouselMessage(3 cards + roundTrip)` | 30 | 300 | 0.0115 | 0.0381 | 52,192 | -3,170.3 |
| `WAProto.Message.encode+decode` (19 B payload) | 100 | 2,000 | 0.0012 | 0.0022 | 823,242 | +2,173.1 |
| `EventDeduplicator.seenOrRecord` | 200 | 5,000 | 0.0004 | 0.0010 | 1,620,377 | -2,570.6 |

## Observations

- `buildNativeFlowButtonsMessage` performs full schema validation AND `WAProto.Message.encode` + `decode` round-trip verification at **94,680 ops/sec** (within ~1.3% of plain-text `generateWAMessageContent` throughput).
- `EventDeduplicator` handles **1.62M checks/sec** with `0.0004 ms` median latency under bounded 5,000-entry LRU/TTL management.
