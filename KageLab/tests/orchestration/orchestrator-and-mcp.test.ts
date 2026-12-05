import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  AccountManager,
  JobOrchestrator,
  KageLabDb,
  KageLabMcpServer,
  PolicyEngine,
  seedFeaturesFromPhase0Registry,
  seedScenarios
} from '../../src/index.js';

const tempDirs: string[] = [];

async function makeTempDb(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kagelab-orch-'));
  tempDirs.push(dir);
  return path.join(dir, 'lab.sqlite');
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('KageLab Orchestrator, Workers, Schema & MCP', () => {
  it('initializes all 15+ Spec 05 tables and reconciles 42 Phase 0 features accurately', async () => {
    const db = new KageLabDb(await makeTempDb());
    const tables = db.listTables();
    for (const required of [
      'builds',
      'accounts_aliases',
      'features',
      'scenarios',
      'runs',
      'steps',
      'assertions',
      'evidence',
      'capability_contexts',
      'manual_reviews',
      'hypotheses',
      'decisions',
      'benchmarks',
      'approvals_audit',
      'stop_events'
    ]) {
      expect(tables).toContain(required);
    }

    const seeded = seedFeaturesFromPhase0Registry(db);
    expect(seeded).toHaveLength(42);
    const broadcast = seeded.find((f) => f.featureId === 'MSG-BROADCAST-RELAY');
    expect(broadcast?.exposure).toBe('NOT_EXPORTED');
    const rej = seeded.find((f) => f.featureId === 'REJ-ABUSE-WASM-VOIP');
    expect(rej?.offlineStatus).toBe('EXCLUDED_VERIFIED');
    db.close();
  });

  it('spawns isolated child worker PIDs, fails closed on build digest mismatch, and compares 3 engines', async () => {
    const db = new KageLabDb(await makeTempDb());
    seedFeaturesFromPhase0Registry(db);
    seedScenarios(db);
    const policy = new PolicyEngine(db);
    const accounts = new AccountManager(db);
    accounts.setupAccounts('hybrid');
    const orch = new JobOrchestrator(db, policy);

    const single = await orch.runScenario({ scenarioId: 'MSG-TEXT-001', mode: 'mock' });
    expect(single.status).toBe('SUCCEEDED');
    expect(single.workerPid).toBeDefined();
    expect(single.workerPid).not.toBe(process.pid);

    const mismatch = await orch.runScenario({
      scenarioId: 'MSG-TEXT-001',
      mode: 'mock',
      overrideDigest: 'deadbeefdeadbeefdeadbeef'
    });
    expect(mismatch.status).toBe('FAILED');
    expect(mismatch.reason).toContain('build-digest-mismatch');

    const cmp = await orch.compareEngines({
      scenarioId: 'MSG-TEXT-001',
      engines: ['candidate', 'stable', 'upstream'],
      mode: 'mock'
    });
    expect(cmp.results).toHaveLength(3);
    expect(cmp.uniqueWorkerPids).toBe(3);
    expect(cmp.results.every((r) => r.status === 'SUCCEEDED')).toBe(true);

    // Crash recovery & manual review ticket
    db.db
      .prepare(
        `INSERT INTO runs (run_id, case_id, mode, engine_role, account_alias, build_commit, build_digest, status, idempotency_key, created_at, updated_at)
         VALUES ('run-crashed', 'MSG-TEXT-001', 'mock', 'candidate', 'wa-01', 'c1', 'd1', 'RUNNING', 'k-crash', ?, ?)`
      )
      .run(new Date().toISOString(), new Date().toISOString());
    expect(db.recoverInterruptedRuns()).toBe(1);
    expect(orch.inspectRun('run-crashed')?.status).toBe('INCONCLUSIVE');

    const ticket = orch.requestManualReview(single.runId, 'wa-04');
    expect(ticket).toMatch(/^mr-/);
    expect(orch.listManualReviews()).toHaveLength(1);
    db.close();
  });

  it('serves exactly 10 restricted MCP tools and blocks disallowed shell/file operations', async () => {
    const mcp = new KageLabMcpServer(await makeTempDb());
    const init = (await mcp.handleRpcRequest({ jsonrpc: '2.0', id: 1, method: 'initialize' })) as {
      result: { serverInfo: { name: string } };
    };
    expect(init.result.serverInfo.name).toBe('kagelab-mcp');

    const listed = (await mcp.handleRpcRequest({ jsonrpc: '2.0', id: 2, method: 'tools/list' })) as {
      result: { tools: Array<{ name: string }> };
    };
    expect(listed.result.tools).toHaveLength(10);

    const scenariosResp = (await mcp.handleRpcRequest({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'list_scenarios', arguments: { mode: 'mock' } }
    })) as { result: { content: Array<{ text: string }> } };
    expect(scenariosResp.result.content[0]?.text).toContain('MSG-TEXT-001');

    const runResp = (await mcp.handleRpcRequest({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'run_feature_test', arguments: { scenarioId: 'MSG-TEXT-001', mode: 'mock' } }
    })) as { result: { content: Array<{ text: string }> } };
    expect(runResp.result.content[0]?.text).toContain('SUCCEEDED');

    const liveBlockedResp = (await mcp.handleRpcRequest({
      jsonrpc: '2.0',
      id: 41,
      method: 'tools/call',
      params: { name: 'run_feature_test', arguments: { scenarioId: 'MSG-TEXT-001', mode: 'live' } }
    })) as { result: { content: Array<{ text: string }> } };
    expect(JSON.parse(liveBlockedResp.result.content[0]!.text).status).toBe('BLOCKED');

    await expect(
      mcp.handleRpcRequest({
        jsonrpc: '2.0',
        id: 42,
        method: 'tools/call',
        params: { name: 'run_feature_test', arguments: { scenarioId: '', mode: 'invalid' } }
      })
    ).rejects.toThrow();

    await expect(
      mcp.handleRpcRequest({
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: { name: 'exec_shell', arguments: { cmd: 'id' } }
      })
    ).rejects.toThrow(/Disallowed/);

    const stopResp = (await mcp.handleRpcRequest({
      jsonrpc: '2.0',
      id: 6,
      method: 'tools/call',
      params: { name: 'stop_all_tests', arguments: {} }
    })) as { result: { content: Array<{ text: string }> } };
    expect(stopResp.result.content[0]?.text).toContain('"killSwitchActive": true');

    const blockedAfterStop = (await mcp.handleRpcRequest({
      jsonrpc: '2.0',
      id: 7,
      method: 'tools/call',
      params: { name: 'run_feature_test', arguments: { scenarioId: 'MSG-TEXT-001', mode: 'mock' } }
    })) as { result: { content: Array<{ text: string }> } };
    expect(JSON.parse(blockedAfterStop.result.content[0]!.text)).toMatchObject({
      status: 'BLOCKED',
      reason: 'kill-switch-active'
    });

    mcp.close();
  });
});
