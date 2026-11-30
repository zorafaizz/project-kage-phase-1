import { z } from 'zod';

export const KageConfigSchema = z.object({
  sessionId: z.string().min(1).max(64).regex(/^[a-zA-Z0-9._-]+$/),
  mode: z.enum(['normal', 'lab']).default('normal'),
  transportMode: z.enum(['mock', 'live']).default('mock'),
  allowLive: z.boolean().default(false),
  liveGateToken: z.string().optional(),
  authDir: z.string().min(1),
  metadataDbPath: z.string().min(1),
  commandPrefix: z.string().min(1).max(4).default('!'),
  defaultCommandTimeoutMs: z.number().int().min(100).max(30_000).default(5000),
  maxEventQueueSize: z.number().int().min(16).max(10_000).default(512),
  dedupTtlMs: z.number().int().min(1000).max(3_600_000).default(300_000),
  dedupMaxEntries: z.number().int().min(64).max(100_000).default(4096),
  pinnedPluginIds: z.array(z.string()).default([]),
  logLevel: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info')
});

export type KageConfigInput = z.input<typeof KageConfigSchema>;
export type KageConfig = z.output<typeof KageConfigSchema>;

export function parseKageConfig(input: KageConfigInput): KageConfig {
  return KageConfigSchema.parse(input);
}
