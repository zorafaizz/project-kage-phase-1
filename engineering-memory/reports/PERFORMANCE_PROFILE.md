# TypeScript Performance & 3-Worker Soak Profile (`Stage G`)

- **Generated:** 2026-12-05T04:29:41.551Z
- **Environment:** Node `v22.23.4`, `linux 7.0.0-1014-aws x64` (`2` CPU)
- **Budget Trigger:** Investigate reproducible `>10%` median latency regression.

## 1. Staged Cold Import Latency (8 validated subprocess samples each)
| Staged Engine | Version | Median (ms) | p95 (ms) | p99 (ms) |
|---|---|---:|---:|---:|
| `upstream` | `7.0.0-rc14` | 443.736 | 510.731 | 510.731 |
| `stable` | `0.0.0-dev.0` | 441.069 | 459.866 | 459.866 |
| `candidate` | `0.0.0-dev.2` | 474.097 | 492.04 | 492.04 |

- **Candidate vs Stable Cold-Import Delta:** `7.49%` (within pre-declared `>10%` threshold).

## 2. Control Plane, SQLite WAL & 3-Worker Simultaneous UDS Soak
- **SQLite WAL Atomic Budget Reserve (100 ops):** median `0.044 ms`, p95 `0.075 ms`.
- **3-Worker UDS IPC Mock Soak (30 ops across `wa-01`, `wa-02`, `wa-03`):** median `12.883 ms`, p95 `18.985 ms`.
- **Controller Memory & Event-Loop Delay:** RSS `81.8 MB`, Heap `7.44 MB`, Event-Loop p95 `13.697 ms`.
