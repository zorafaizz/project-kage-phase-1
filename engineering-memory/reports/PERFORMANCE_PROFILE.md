# TypeScript Performance & 3-Worker Soak Profile (`Stage G`)

- **Generated:** 2026-11-29T21:47:37.337Z
- **Environment:** Node `v24.22.3`, `linux 6.8.0-149-generic x64` (`4` CPU)
- **Budget Trigger:** Investigate reproducible `>10%` median latency regression.

## 1. Staged Cold Import Latency (8 validated subprocess samples each)
| Staged Engine | Version | Median (ms) | p95 (ms) | p99 (ms) |
|---|---|---:|---:|---:|
| `upstream` | `7.0.0-rc14` | 200.906 | 229.268 | 229.268 |
| `stable` | `0.0.0-dev.0` | 217.207 | 227.671 | 227.671 |
| `candidate` | `0.0.0-dev.2` | 222.445 | 249.655 | 249.655 |

- **Candidate vs Stable Cold-Import Delta:** `2.41%` (within pre-declared `>10%` threshold).

## 2. Control Plane, SQLite WAL & 3-Worker Simultaneous UDS Soak
- **SQLite WAL Atomic Budget Reserve (100 ops):** median `0.015 ms`, p95 `0.042 ms`.
- **3-Worker UDS IPC Mock Soak (30 ops across `wa-01`, `wa-02`, `wa-03`):** median `0.818 ms`, p95 `4.217 ms`.
- **Controller Memory & Event-Loop Delay:** RSS `77.13 MB`, Heap `8.77 MB`, Event-Loop p95 `10.478 ms`.
