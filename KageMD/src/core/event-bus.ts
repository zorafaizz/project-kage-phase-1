import { EventDeduplicator } from 'zobaileys';
import type { NormalizedEvent, NormalizedEventKind } from './contracts.js';

export type EventHandler = (event: NormalizedEvent) => Promise<void> | void;

export interface EventBusStats {
  enqueued: number;
  deduplicated: number;
  droppedOverflow: number;
  handlerErrors: number;
  pendingDepth: number;
}

/**
 * Bounded typed event bus with EventDeduplicator, per-chat serialization,
 * and strict handler fault isolation.
 */
export class TypedEventBus {
  private readonly handlers = new Map<NormalizedEventKind | '*', Set<EventHandler>>();
  private readonly deduplicator: EventDeduplicator;
  private readonly maxQueueSize: number;
  private readonly chatQueues = new Map<string, Promise<void>>();
  private pendingDepth = 0;
  private stats: Omit<EventBusStats, 'pendingDepth'> = {
    enqueued: 0,
    deduplicated: 0,
    droppedOverflow: 0,
    handlerErrors: 0
  };

  constructor(options: { sessionId?: string; maxQueueSize?: number; dedupTtlMs?: number; dedupMaxEntries?: number } = {}) {
    this.maxQueueSize = options.maxQueueSize ?? 512;
    this.deduplicator = new EventDeduplicator(options.sessionId ?? 'kagemd-default', {
      ttlMs: options.dedupTtlMs ?? 300_000,
      maxEntries: options.dedupMaxEntries ?? 4096
    });
  }

  public subscribe(kind: NormalizedEventKind | '*', handler: EventHandler): () => void {
    let set = this.handlers.get(kind);
    if (!set) {
      set = new Set();
      this.handlers.set(kind, set);
    }
    set.add(handler);
    return () => {
      set?.delete(handler);
    };
  }

  public getStats(): EventBusStats {
    return { ...this.stats, pendingDepth: this.pendingDepth };
  }

  public async publish(event: NormalizedEvent): Promise<boolean> {
    if (this.deduplicator.seenOrRecord(event.kind, event.eventId)) {
      this.stats.deduplicated += 1;
      return false;
    }

    if (this.pendingDepth >= this.maxQueueSize) {
      this.stats.droppedOverflow += 1;
      return false;
    }

    this.stats.enqueued += 1;
    this.pendingDepth += 1;

    const chatKey = event.chatRawJid ?? '__global__';
    const prev = this.chatQueues.get(chatKey) ?? Promise.resolve();

    const nextTask = prev.then(async () => {
      try {
        const targets = [
          ...(this.handlers.get(event.kind) ?? []),
          ...(this.handlers.get('*') ?? [])
        ];
        for (const handler of targets) {
          try {
            await handler(event);
          } catch {
            this.stats.handlerErrors += 1;
          }
        }
      } finally {
        this.pendingDepth = Math.max(0, this.pendingDepth - 1);
      }
    });

    this.chatQueues.set(chatKey, nextTask);
    await nextTask;
    if (this.chatQueues.get(chatKey) === nextTask) {
      this.chatQueues.delete(chatKey);
    }
    return true;
  }

  public clear(): void {
    this.handlers.clear();
    this.chatQueues.clear();
    this.deduplicator.clear();
    this.pendingDepth = 0;
  }
}
