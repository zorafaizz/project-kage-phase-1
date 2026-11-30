import { z } from 'zod';
import type { CapabilityResult, OperationResult } from '../core/contracts.js';
import type { KageRole } from '../permissions/rbac.js';

export interface CommandContext {
  readonly correlationId: string;
  readonly chatJid: string;
  readonly senderJid: string;
  readonly senderRole: KageRole;
  readonly commandName: string;
  readonly args: readonly string[];
  readonly rawArgs: string;
  readonly signal: AbortSignal;
  readonly capabilities: readonly CapabilityResult[];
  replyText(text: string): Promise<OperationResult>;
  getHealth(): Record<string, unknown>;
}

export interface CommandDefinition {
  readonly name: string;
  readonly aliases?: readonly string[];
  readonly description: string;
  readonly requiredRole: KageRole;
  readonly argsSchema?: z.ZodType<readonly string[]>;
  execute(ctx: CommandContext): Promise<string | void>;
}

export interface ParsedCommandInvocation {
  name: string;
  args: string[];
  rawArgs: string;
}

export function parsePrefixedCommand(text: string | undefined, prefix: string): ParsedCommandInvocation | null {
  if (!text) return null;
  const trimmed = text.trim();
  if (!trimmed.startsWith(prefix)) return null;
  const withoutPrefix = trimmed.slice(prefix.length).trim();
  if (!withoutPrefix) return null;
  const parts = withoutPrefix.split(/\s+/);
  const name = parts[0]?.toLowerCase();
  if (!name) return null;
  const args = parts.slice(1);
  const rawArgs = withoutPrefix.slice(name.length).trim();
  return { name, args, rawArgs };
}

export class CommandRegistry {
  private readonly commands = new Map<string, CommandDefinition>();
  private readonly aliases = new Map<string, string>();

  public register(def: CommandDefinition): void {
    const key = def.name.toLowerCase();
    this.commands.set(key, def);
    for (const alias of def.aliases ?? []) {
      this.aliases.set(alias.toLowerCase(), key);
    }
  }

  public unregister(name: string): void {
    const key = name.toLowerCase();
    const def = this.commands.get(key);
    if (!def) return;
    this.commands.delete(key);
    for (const alias of def.aliases ?? []) {
      this.aliases.delete(alias.toLowerCase());
    }
  }

  public resolve(nameOrAlias: string): CommandDefinition | undefined {
    const lower = nameOrAlias.toLowerCase();
    const canonical = this.aliases.get(lower) ?? lower;
    return this.commands.get(canonical);
  }

  public list(): CommandDefinition[] {
    return [...this.commands.values()];
  }
}

export function registerBuiltinCommands(registry: CommandRegistry): void {
  registry.register({
    name: 'help',
    aliases: ['h'],
    description: 'List registered Kage MD commands available to your role',
    requiredRole: 'user',
    async execute(ctx) {
      const names = registry.list().map((c) => `${c.name} (${c.requiredRole})`);
      await ctx.replyText(`Commands: ${names.join(', ')}`);
      return 'ok';
    }
  });

  registry.register({
    name: 'status',
    description: 'Report sanitized runtime health and lifecycle state',
    requiredRole: 'operator',
    async execute(ctx) {
      const health = ctx.getHealth();
      await ctx.replyText(
        `Status: state=${String(health.lifecycleState)} engine=${String(health.engineVersion)} reconnects=${String(health.reconnectCount)}`
      );
      return 'ok';
    }
  });

  registry.register({
    name: 'echo',
    description: 'Echo a bounded string back to the authorized chat',
    requiredRole: 'user',
    argsSchema: z.array(z.string().min(1).max(200)).min(1).max(16),
    async execute(ctx) {
      await ctx.replyText(`Echo: ${ctx.args.join(' ')}`);
      return 'ok';
    }
  });
}
