#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import readline from 'node:readline';
import { z } from 'zod';
import { AccountManager } from '../accounts/manager.js';
import { sanitizeEvidencePayload } from '../evidence/sanitizer.js';
import { callLocalUds } from '../ipc/uds.js';
import { JobOrchestrator } from '../jobs/orchestrator.js';
import { ApprovalAndTargetStore } from '../policy/approval-store.js';
import { PolicyEngine } from '../policy/engine.js';
import { seedFeaturesFromPhase0Registry } from '../registry/features.js';
import { seedScenarios } from '../scenarios/catalog.js';
import { KageLabDb } from '../storage/db.js';

export interface McpToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export const MCP_TOOLS: readonly McpToolDef[] = [
  {
    name: 'list_accounts',
    description: 'Return masked account aliases, roles, lifecycle state and build context',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }
  },
  {
    name: 'list_capabilities',
    description: 'List reconciled ZoBaileys feature capabilities and verification dimensions',
    inputSchema: {
      type: 'object',
      properties: { engine: { type: 'string', enum: ['candidate', 'stable', 'upstream'] } },
      additionalProperties: false
    }
  },
  {
    name: 'list_scenarios',
    description: 'List approved scenario manifests filtered by mode or suite',
    inputSchema: {
      type: 'object',
      properties: {
        mode: { type: 'string', enum: ['offline', 'mock', 'live'] },
        suite: { type: 'string' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'run_feature_test',
    description: 'Execute a pre-reviewed scenario ID inside bounded worker isolation',
    inputSchema: {
      type: 'object',
      required: ['scenarioId', 'mode'],
      properties: {
        scenarioId: { type: 'string' },
        mode: { type: 'string', enum: ['offline', 'mock', 'live'] }
      },
      additionalProperties: false
    }
  },
  {
    name: 'compare_engines',
    description: 'Compare candidate, stable, and upstream engines in isolated child processes',
    inputSchema: {
      type: 'object',
      required: ['scenarioId'],
      properties: {
        scenarioId: { type: 'string' },
        engines: { type: 'array', items: { type: 'string', enum: ['candidate', 'stable', 'upstream'] } },
        mode: { type: 'string', enum: ['offline', 'mock'] }
      },
      additionalProperties: false
    }
  },
  {
    name: 'inspect_test_result',
    description: 'Inspect sanitized job run status by runId',
    inputSchema: {
      type: 'object',
      required: ['runId'],
      properties: { runId: { type: 'string' } },
      additionalProperties: false
    }
  },
  {
    name: 'get_protocol_trace',
    description: 'Fetch sanitized evidence summaries for an existing runId',
    inputSchema: {
      type: 'object',
      required: ['runId'],
      properties: { runId: { type: 'string' } },
      additionalProperties: false
    }
  },
  {
    name: 'get_regression_report',
    description: 'Return aggregate regression and build verification summary',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }
  },
  {
    name: 'request_manual_verification',
    description: 'Create an owner manual-review observation ticket for an existing runId',
    inputSchema: {
      type: 'object',
      required: ['runId'],
      properties: { runId: { type: 'string' } },
      additionalProperties: false
    }
  },
  {
    name: 'stop_all_tests',
    description: 'Trigger persistent emergency kill switch across KageLab',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }
  }
];

export class KageLabMcpServer {
  private readonly db: KageLabDb;
  private readonly stateDir: string;
  private readonly approvals: ApprovalAndTargetStore;
  private readonly policy: PolicyEngine;
  private readonly accounts: AccountManager;
  private readonly orchestrator: JobOrchestrator;

  constructor(dbPath: string, stateDir?: string) {
    this.db = new KageLabDb(dbPath);
    this.stateDir =
      stateDir ??
      (process.env.KAGELAB_STATE_DIR
        ? path.resolve(process.env.KAGELAB_STATE_DIR)
        : dbPath === ':memory:'
          ? path.join(os.tmpdir(), 'kagelab-mcp-state')
          : path.dirname(path.resolve(dbPath)));
    seedFeaturesFromPhase0Registry(this.db);
    seedScenarios(this.db);
    this.approvals = new ApprovalAndTargetStore(this.stateDir);
    this.policy = new PolicyEngine(this.db);
    this.accounts = new AccountManager(this.db);
    this.orchestrator = new JobOrchestrator(this.db, this.policy, undefined, this.stateDir);
  }

  public async handleRpcRequest(rawReq: unknown): Promise<Record<string, unknown> | null> {
    const req = z
      .object({
        jsonrpc: z.literal('2.0'),
        id: z.union([z.string(), z.number(), z.null()]).optional(),
        method: z.string(),
        params: z.record(z.unknown()).optional()
      })
      .parse(rawReq);

    if (req.id === undefined) return null; // Notification

    if (req.method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id: req.id,
        result: {
          protocolVersion: '2024-11-05',
          capabilities: { tools: {} },
          serverInfo: { name: 'kagelab-mcp', version: '0.1.0' }
        }
      };
    }

    if (req.method === 'tools/list') {
      return {
        jsonrpc: '2.0',
        id: req.id,
        result: { tools: MCP_TOOLS }
      };
    }

    if (req.method === 'tools/call') {
      const name = String(req.params?.name ?? '');
      const args = (req.params?.arguments ?? {}) as Record<string, unknown>;
      const data = await this.dispatchTool(name, args);
      return {
        jsonrpc: '2.0',
        id: req.id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
          isError: false
        }
      };
    }

    return {
      jsonrpc: '2.0',
      id: req.id,
      error: { code: -32601, message: `Method not found: ${req.method}` }
    };
  }

  private async dispatchTool(name: string, args: Record<string, unknown>): Promise<unknown> {
    switch (name) {
      case 'list_accounts':
        return this.accounts.getStatus();
      case 'list_capabilities':
        return this.db.db.prepare('SELECT * FROM features ORDER BY feature_id').all();
      case 'list_scenarios':
        return this.orchestrator.listScenarios(
          args.mode ? String(args.mode) : undefined,
          args.suite ? String(args.suite) : undefined
        );
      case 'run_feature_test':
        return this.orchestrator.runScenario({
          scenarioId: z.string().min(1).parse(args.scenarioId),
          mode: z.enum(['offline', 'mock', 'live']).parse(args.mode)
        });
      case 'compare_engines':
        return this.orchestrator.compareEngines({
          scenarioId: z.string().min(1).parse(args.scenarioId),
          engines: z
            .array(z.enum(['candidate', 'stable', 'upstream']))
            .default(['candidate', 'stable', 'upstream'])
            .parse(args.engines),
          mode: z.enum(['offline', 'mock']).default('mock').parse(args.mode)
        });
      case 'inspect_test_result':
        return this.orchestrator.inspectRun(z.string().min(1).parse(args.runId)) ?? null;
      case 'get_protocol_trace':
        return this.orchestrator.inspectEvidence(z.string().min(1).parse(args.runId));
      case 'get_regression_report':
        return {
          ...this.orchestrator.generateReportSummary(),
          approvalManifest: this.approvals.getSanitizedView()
        };
      case 'request_manual_verification':
        return { ticketId: this.orchestrator.requestManualReview(z.string().min(1).parse(args.runId), 'wa-04') };
      case 'stop_all_tests': {
        const stopId = this.db.activateKillSwitch('mcp', 'stop_all_tests');
        const sockPath = path.join(this.stateDir, 'locks/control.sock');
        if (fs.existsSync(sockPath)) {
          await callLocalUds(sockPath, {
            schemaVersion: 1,
            requestId: 'mcp-kill-stop',
            method: 'controller.stop',
            params: {}
          }).catch(() => {});
        }
        return { killSwitchActive: true, stopId };
      }
      default:
        throw new Error(`Disallowed or unknown MCP tool: ${name}`);
    }
  }

  public close(): void {
    this.db.close();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const stateDir = process.env.KAGELAB_STATE_DIR
    ? path.resolve(process.env.KAGELAB_STATE_DIR)
    : path.resolve(import.meta.dirname, '../../state');
  const dbPath = process.env.KAGELAB_DB_PATH ?? path.join(stateDir, 'kagelab.sqlite');
  const server = new KageLabMcpServer(dbPath, stateDir);
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', async (line) => {
    if (!line.trim()) return;
    try {
      const resp = await server.handleRpcRequest(JSON.parse(line));
      if (resp) process.stdout.write(`${JSON.stringify(resp)}\n`);
    } catch (err) {
      const safe = sanitizeEvidencePayload({ message: err instanceof Error ? err.message : String(err) });
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32603, message: (safe.sanitized as { message: string }).message } })}\n`
      );
    }
  });
  rl.on('close', () => {
    server.close();
  });
}
