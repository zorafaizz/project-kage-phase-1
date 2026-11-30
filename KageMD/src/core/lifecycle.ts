import { LifecycleStateMachine, type FailureKind, type LifecycleState } from 'zobaileys';
import type { KageLifecycleState } from './contracts.js';
import { KageError } from './errors.js';

function mapZoBaileysState(inner: LifecycleState, needsPairing: boolean): KageLifecycleState {
  if (needsPairing) return 'NEEDS_PAIRING';
  switch (inner) {
    case 'initial':
      return 'STOPPED';
    case 'connecting':
    case 'authenticating':
      return 'CONNECTING';
    case 'open':
      return 'READY';
    case 'backoff':
      return 'DEGRADED';
    case 'closing':
      return 'STOPPING';
    case 'closed':
      return 'STOPPED';
    case 'fatal':
      return 'FAILED';
  }
}

export interface LifecyclePolicyOptions {
  maxReconnectAttempts?: number;
  baseBackoffMs?: number;
  maxBackoffMs?: number;
  randomFn?: () => number;
}

/**
 * Authoritative single-owner lifecycle FSM managing socket generation IDs,
 * bounded jittered reconnect timers, circuit breaker, and abort propagation.
 */
export class KageLifecycleController {
  private readonly inner: LifecycleStateMachine;
  private state: KageLifecycleState = 'STOPPED';
  private generationId = 0;
  private startInFlight: Promise<void> | null = null;
  private stopInFlight: Promise<void> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private needsPairing = false;
  private reconnectCount = 0;
  private circuitBreakerOpen = false;
  private killSwitchTriggered = false;
  private readonly maxReconnectAttempts: number;
  private readonly baseBackoffMs: number;
  private readonly maxBackoffMs: number;
  private readonly randomFn: () => number;
  private readonly listeners = new Set<(next: KageLifecycleState, prev: KageLifecycleState, gen: number) => void>();

  constructor(sessionId: string, opts: LifecyclePolicyOptions = {}) {
    this.maxReconnectAttempts = opts.maxReconnectAttempts ?? 5;
    this.baseBackoffMs = opts.baseBackoffMs ?? 500;
    this.maxBackoffMs = opts.maxBackoffMs ?? 30_000;
    this.randomFn = opts.randomFn ?? Math.random;
    this.inner = new LifecycleStateMachine(sessionId, {
      baseDelayMs: this.baseBackoffMs,
      maxDelayMs: this.maxBackoffMs,
      maxAttempts: this.maxReconnectAttempts
    });
    this.inner.onChange((snap) => {
      if (snap.state === 'backoff') {
        this.reconnectCount += 1;
      }
      this.setState(mapZoBaileysState(snap.state, this.needsPairing));
    });
  }

  public getState(): KageLifecycleState {
    return this.state;
  }

  public getGenerationId(): number {
    return this.generationId;
  }

  public isCurrentGeneration(gen: number): boolean {
    return gen === this.generationId && !this.killSwitchTriggered;
  }

  public getReconnectCount(): number {
    return this.reconnectCount;
  }

  public isCircuitBreakerOpen(): boolean {
    return this.circuitBreakerOpen;
  }

  public getAbortSignal(): AbortSignal {
    return this.inner.getAbortSignal();
  }

  public subscribe(
    listener: (next: KageLifecycleState, prev: KageLifecycleState, gen: number) => void
  ): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private clearTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  public setState(next: KageLifecycleState): void {
    if (this.state === next) return;
    const prev = this.state;
    this.state = next;
    for (const listener of this.listeners) {
      try {
        listener(next, prev, this.generationId);
      } catch {
        // Isolate observer errors
      }
    }
  }

  public markNeedsPairing(): void {
    this.clearTimer();
    this.needsPairing = true;
    void this.inner.scheduleReconnect('fatal-auth', async () => {});
    this.setState('NEEDS_PAIRING');
  }

  public markPairingInProgress(): void {
    this.needsPairing = true;
    this.setState('PAIRING_IN_PROGRESS');
  }

  public markLoggedOut(): void {
    this.clearTimer();
    this.circuitBreakerOpen = true;
    this.needsPairing = true;
    void this.inner.scheduleReconnect('fatal-auth', async () => {});
    this.setState('LOGGED_OUT');
  }

  public tripKillSwitch(): void {
    this.killSwitchTriggered = true;
    this.circuitBreakerOpen = true;
    this.clearTimer();
    this.setState('STOPPING');
  }

  public markConnected(): void {
    this.needsPairing = false;
    this.circuitBreakerOpen = false;
    this.reconnectCount = 0;
    const innerState = this.inner.getState();
    if (innerState === 'initial' || innerState === 'closed' || innerState === 'backoff') {
      this.inner.beginConnect();
    }
    if (this.inner.getState() === 'connecting') {
      this.inner.markAuthenticating();
    }
    if (this.inner.getState() === 'authenticating') {
      this.inner.markOpen();
    }
    this.setState('READY');
  }

  public markDegraded(): void {
    if (this.state !== 'STOPPED' && this.state !== 'LOGGED_OUT') {
      this.setState('DEGRADED');
    }
  }

  /**
   * Computes bounded jittered delay and schedules at most one reconnect timer for the active generation.
   */
  public scheduleBoundedReconnect(
    expectedGeneration: number,
    failureKind: FailureKind,
    reconnectFn: () => Promise<void>
  ): boolean {
    if (!this.isCurrentGeneration(expectedGeneration)) return false;
    if (this.stopInFlight || this.state === 'STOPPING' || this.state === 'STOPPED') return false;
    if (failureKind === 'fatal-auth' || failureKind === 'invalid-creds' || failureKind === 'intentional-shutdown') {
      this.circuitBreakerOpen = true;
      return false;
    }
    if (this.reconnectCount >= this.maxReconnectAttempts) {
      this.circuitBreakerOpen = true;
      this.setState('FAILED');
      return false;
    }
    if (this.reconnectTimer) {
      return false; // Already a single active reconnect timer
    }

    const exp = Math.min(this.maxBackoffMs, this.baseBackoffMs * Math.pow(2, this.reconnectCount));
    const jitter = exp * 0.2 * this.randomFn();
    const delayMs = Math.round(exp + jitter);
    this.reconnectCount += 1;
    this.setState('RECONNECTING');

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.isCurrentGeneration(expectedGeneration)) return;
      if (this.stopInFlight || this.state === 'STOPPED' || this.state === 'LOGGED_OUT') return;
      void reconnectFn().catch(() => {
        this.markDegraded();
      });
    }, delayMs);

    return true;
  }

  public async singleFlightStart(connectFn: (signal: AbortSignal, generationId: number) => Promise<void>): Promise<void> {
    if (this.startInFlight) return this.startInFlight;
    if (this.state === 'READY' || this.state === 'CONNECTED') return;
    if (this.state === 'STOPPING' || this.killSwitchTriggered) {
      throw new KageError('Cannot start while stopping or kill switch active', 'ERR_LIFECYCLE_INVALID');
    }

    this.clearTimer();
    this.generationId += 1;
    const gen = this.generationId;
    this.needsPairing = false;
    this.circuitBreakerOpen = false;
    this.setState('STARTING');
    const signal = this.inner.beginConnect();

    this.startInFlight = (async () => {
      try {
        await connectFn(signal, gen);
        if (!this.isCurrentGeneration(gen) || signal.aborted) {
          throw new KageError('Lifecycle aborted during startup', 'ERR_LIFECYCLE_INVALID');
        }
        this.markConnected();
      } catch (err) {
        this.clearTimer();
        if (this.state !== 'LOGGED_OUT' && this.state !== 'NEEDS_PAIRING') {
          await this.inner.scheduleReconnect('fatal-auth', async () => {});
          this.setState('FAILED');
        }
        throw err;
      } finally {
        this.startInFlight = null;
      }
    })();

    return this.startInFlight;
  }

  public async singleFlightStop(disconnectFn: () => Promise<void>): Promise<void> {
    if (this.stopInFlight) return this.stopInFlight;
    this.clearTimer();
    if (this.state === 'STOPPED') {
      await disconnectFn().catch(() => {});
      return;
    }

    // Advance generation immediately so stale late callbacks from previous socket drop cleanly
    this.generationId += 1;
    this.setState('STOPPING');
    this.stopInFlight = (async () => {
      try {
        await this.inner.shutdown();
        await disconnectFn();
        this.setState('STOPPED');
      } finally {
        this.stopInFlight = null;
      }
    })();

    return this.stopInFlight;
  }
}
