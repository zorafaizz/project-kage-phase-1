import { describe, expect, it } from 'vitest';
import { KageLifecycleController } from '../../src/index.js';

describe('Authoritative Lifecycle Controller & Generation Isolation', () => {
  it('enforces bounded jittered reconnects, circuit breaker, and generation rejection on stop/logout', async () => {
    const lc = new KageLifecycleController('life-test', {
      maxReconnectAttempts: 2,
      baseBackoffMs: 10,
      maxBackoffMs: 25,
      randomFn: () => 0.5
    });

    await lc.singleFlightStart(async () => {});
    const gen1 = lc.getGenerationId();
    expect(lc.getState()).toBe('READY');
    expect(lc.isCurrentGeneration(gen1)).toBe(true);

    // Duplicate timer while active is suppressed (single timer invariant)
    let reconnectCalls = 0;
    const sched1 = lc.scheduleBoundedReconnect(gen1, 'retryable-network', async () => {
      reconnectCalls += 1;
      lc.markConnected();
    });
    const schedDup = lc.scheduleBoundedReconnect(gen1, 'retryable-network', async () => {
      reconnectCalls += 1;
    });
    expect(sched1).toBe(true);
    expect(schedDup).toBe(false);

    // Stopping cancels timer cleanly & bumps generation so late callbacks never run
    await lc.singleFlightStop(async () => {});
    expect(lc.getState()).toBe('STOPPED');
    expect(lc.isCurrentGeneration(gen1)).toBe(false);
    await new Promise((r) => setTimeout(r, 40));
    expect(reconnectCalls).toBe(0);

    // Circuit breaker opens after maxReconnectAttempts
    await lc.singleFlightStart(async () => {});
    const gen2 = lc.getGenerationId();
    expect(lc.scheduleBoundedReconnect(gen2, 'retryable-network', async () => {})).toBe(true);
    await new Promise((r) => setTimeout(r, 35));
    expect(lc.scheduleBoundedReconnect(gen2, 'retryable-network', async () => {})).toBe(true);
    await new Promise((r) => setTimeout(r, 35));
    expect(lc.scheduleBoundedReconnect(gen2, 'retryable-network', async () => {})).toBe(false);
    expect(lc.isCircuitBreakerOpen()).toBe(true);
    expect(lc.getState()).toBe('FAILED');

    // LoggedOut permanently halts reconnect scheduling
    lc.markLoggedOut();
    expect(lc.getState()).toBe('LOGGED_OUT');
    expect(lc.scheduleBoundedReconnect(lc.getGenerationId(), 'retryable-network', async () => {})).toBe(false);
  });
});
