# Kage MD — API, Architecture & Plugin SDK

## 1. Architecture Overview
`KageMD` consumes the locally staged `zobaileys` package (`file:../artifacts/zobaileys-stable-0.0.0-dev.0.tgz`) strictly through its public API:
- **Lifecycle:** `KageLifecycleController` delegates state transitions to `ZoBaileys` `LifecycleStateMachine`, enforces single-flight `start()` / `stop()`, and surfaces `STOPPED`, `STARTING`, `CONNECTING`, `READY`, `DEGRADED`, `STOPPING`, `FAILED`, `NEEDS_PAIRING`.
- **Single-Process Custody:** `acquireSessionCustodyLock` uses atomic `O_EXCL` (`wx`, `0o600`) lock files so two concurrent instances cannot bind the same session directory.
- **Typed Event Bus:** `TypedEventBus` uses `ZoBaileys`'s `EventDeduplicator`, enforces bounded queue depth, serializes handlers per chat JID, and isolates handler throws.
- **Permissions & Middleware:** `RolePermissionService` enforces `owner > operator > admin > user` with fail-closed denial on unrecognized senders. `MiddlewarePipeline` enforces `AbortSignal` and bounded timeouts.
- **Storage Separation:** `MetadataSqliteStore` uses Node `v24.22.3` built-in `node:sqlite` (WAL mode) for command audit and plugin/runtime metadata only. Auth credentials live strictly in isolated `AuthStorageAdapter` directories.
- **Lab Separation:** Normal mode runs without `KageLab`, `ZPIL`, or test harness dependencies. Setting `mode: 'lab'` suppresses unsolicited command auto-replies.

## 2. Plugin SDK Contract
Every plugin exports a `KagePlugin` object with a Zod-validated `manifest` (`id`, `version`, `entrypoint`, `requiredCapabilities`, `subscribedEvents`, `commands`) plus `onLoad(ctx)` and optional `onUnload()`. Pin allowed plugin IDs via `KageConfig.pinnedPluginIds`. Plugin failures during `onLoad`, event handling, or `onUnload` are caught, recorded in `plugin_states`, and isolated from the core runtime.
