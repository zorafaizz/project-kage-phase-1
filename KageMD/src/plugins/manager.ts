import { z } from 'zod';
import type { NormalizedEvent, NormalizedEventKind } from '../core/contracts.js';
import { KageError } from '../core/errors.js';
import type { CommandDefinition, CommandRegistry } from '../commands/registry.js';
import type { MetadataSqliteStore } from '../storage/sqlite-store.js';

export const PluginManifestSchema = z.object({
  id: z.string().min(2).max(64).regex(/^[a-z0-9-]+$/),
  version: z.string().min(1).max(32),
  entrypoint: z.string().min(1).max(128),
  requiredCapabilities: z.array(z.string()).default([]),
  subscribedEvents: z
    .array(z.enum(['lifecycle.changed', 'message.received', 'message.sent', 'message.ack', 'error.isolated']))
    .default([]),
  commands: z.array(z.string()).default([])
});
export type PluginManifest = z.infer<typeof PluginManifestSchema>;

export interface PluginContext {
  readonly pluginId: string;
  registerCommand(def: CommandDefinition): void;
  subscribeEvent(kind: NormalizedEventKind, handler: (event: NormalizedEvent) => Promise<void> | void): () => void;
  logInfo(msg: string, meta?: Record<string, unknown>): void;
}

export interface KagePlugin {
  readonly manifest: PluginManifest;
  onLoad(ctx: PluginContext): Promise<void> | void;
  onUnload?(): Promise<void> | void;
}

export interface LoadedPluginRecord {
  manifest: PluginManifest;
  status: 'active' | 'failed' | 'unloaded';
  errorCount: number;
  lastError?: string;
}

/**
 * Loads pinned trusted local plugins after Zod manifest validation and isolates plugin faults.
 */
export class PluginManager {
  private readonly records = new Map<string, LoadedPluginRecord>();
  private readonly loadedPlugins = new Map<string, KagePlugin>();
  private readonly unsubscribers = new Map<string, Array<() => void>>();

  constructor(
    private readonly pinnedAllowlist: ReadonlySet<string>,
    private readonly commandRegistry: CommandRegistry,
    private readonly subscribeBus: (
      kind: NormalizedEventKind,
      handler: (ev: NormalizedEvent) => Promise<void> | void
    ) => () => void,
    private readonly store: MetadataSqliteStore,
    private readonly log: (level: 'info' | 'warn' | 'error', msg: string, meta?: Record<string, unknown>) => void
  ) {}

  public async loadPlugin(plugin: KagePlugin): Promise<LoadedPluginRecord> {
    const parsed = PluginManifestSchema.safeParse(plugin.manifest);
    if (!parsed.success) {
      throw new KageError(`Invalid plugin manifest: ${parsed.error.message}`, 'ERR_PLUGIN_MANIFEST');
    }
    const manifest = parsed.data;

    if (this.pinnedAllowlist.size > 0 && !this.pinnedAllowlist.has(manifest.id)) {
      throw new KageError(`Plugin ${manifest.id} is not in pinnedPluginIds allowlist`, 'ERR_PLUGIN_MANIFEST');
    }

    const pluginUnsubs: Array<() => void> = [];
    const registeredCmds: string[] = [];

    const ctx: PluginContext = {
      pluginId: manifest.id,
      registerCommand: (def) => {
        this.commandRegistry.register(def);
        registeredCmds.push(def.name);
      },
      subscribeEvent: (kind, handler) => {
        const unsub = this.subscribeBus(kind, async (event) => {
          try {
            await handler(event);
          } catch (err) {
            const rec = this.records.get(manifest.id);
            if (rec) {
              rec.errorCount += 1;
              rec.lastError = err instanceof Error ? err.message : String(err);
            }
            this.log('error', 'Isolated plugin event handler error', {
              pluginId: manifest.id,
              error: err instanceof Error ? err.message : String(err)
            });
          }
        });
        pluginUnsubs.push(unsub);
        return unsub;
      },
      logInfo: (msg, meta) => this.log('info', `[plugin:${manifest.id}] ${msg}`, meta)
    };

    try {
      await plugin.onLoad(ctx);
      this.loadedPlugins.set(manifest.id, plugin);
      this.unsubscribers.set(manifest.id, pluginUnsubs);
      const record: LoadedPluginRecord = { manifest, status: 'active', errorCount: 0 };
      this.records.set(manifest.id, record);
      this.store.upsertPluginState(manifest.id, manifest.version, 'active');
      return record;
    } catch (err) {
      for (const unsub of pluginUnsubs) unsub();
      for (const cmd of registeredCmds) this.commandRegistry.unregister(cmd);
      const msg = err instanceof Error ? err.message : String(err);
      const failedRecord: LoadedPluginRecord = {
        manifest,
        status: 'failed',
        errorCount: 1,
        lastError: msg
      };
      this.records.set(manifest.id, failedRecord);
      this.store.upsertPluginState(manifest.id, manifest.version, 'failed');
      this.log('warn', 'Isolated failing plugin during onLoad; core runtime unaffected', {
        pluginId: manifest.id,
        error: msg
      });
      return failedRecord;
    }
  }

  public async unloadAll(): Promise<void> {
    for (const [id, plugin] of this.loadedPlugins.entries()) {
      for (const unsub of this.unsubscribers.get(id) ?? []) {
        unsub();
      }
      for (const cmd of plugin.manifest.commands) {
        this.commandRegistry.unregister(cmd);
      }
      try {
        await plugin.onUnload?.();
      } catch (err) {
        this.log('warn', 'Isolated plugin error during onUnload', {
          pluginId: id,
          error: err instanceof Error ? err.message : String(err)
        });
      }
      const rec = this.records.get(id);
      if (rec) {
        rec.status = 'unloaded';
        this.store.upsertPluginState(id, rec.manifest.version, 'unloaded');
      }
    }
    this.loadedPlugins.clear();
    this.unsubscribers.clear();
  }

  public listRecords(): LoadedPluginRecord[] {
    return [...this.records.values()];
  }
}
