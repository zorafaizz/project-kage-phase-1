import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export interface ZpilWireField {
  readonly fieldNumber: number;
  readonly wireType: 0 | 1 | 2 | 5;
  readonly rawChunk: Uint8Array;
  readonly valueBytes: Uint8Array;
}

export type ZpilScanRawWireFieldsFn = (
  bytes: Uint8Array,
  options?: { maxBytes?: number; maxFields?: number }
) => ZpilWireField[];

export interface EngineProtoMessageCodec {
  encode(message: Record<string, unknown>): { finish(): Uint8Array };
  decode?(bytes: Uint8Array): Record<string, unknown>;
  toObject?(msg: Record<string, unknown>, opts?: Record<string, unknown>): Record<string, unknown>;
  fields?: Record<string, { id?: number }>;
  fieldsById?: Record<number | string, unknown>;
  fieldsArray?: Array<{ id: number }>;
}

export interface ProtoWireFieldSummary {
  readonly fieldNumber: number;
  readonly wireType: 0 | 1 | 2 | 5;
  readonly byteLength: number;
}

export interface ProtoInspectionSummary {
  readonly primaryType: string;
  readonly topLevelTypes: readonly string[];
  readonly nestedStructureKeys: readonly string[];
  readonly encodedBytes: number;
  readonly wireSha256Prefix: string;
  readonly wireFieldCount: number;
  readonly wireFields: readonly ProtoWireFieldSummary[];
  readonly wireFieldNumbers: readonly number[];
  readonly unknownFieldNumbers: readonly number[];
  readonly protocolMessageType?: number;
  readonly pollOptionsCount?: number;
  readonly interactiveButtonsCount?: number;
  readonly hasContextInfo: boolean;
  readonly hasQuotedStanza: boolean;
  readonly encodeError?: string;
}

export interface EngineProtoObservation {
  readonly alias: string;
  readonly engineRole: string;
  readonly detectedAt: string;
  readonly inspection: ProtoInspectionSummary;
}

export interface ProtoDiffReport {
  readonly parity: 'SINGLE_OBSERVER' | 'MATCH' | 'DIFF';
  readonly observerCount: number;
  readonly enginesCompared: readonly string[];
  readonly differences: readonly string[];
  readonly discoveredWireTags: readonly number[];
  readonly unknownWireTags: readonly number[];
}

const scannerCache = new Map<string, Promise<ZpilScanRawWireFieldsFn>>();

export async function loadZpilWireScanner(
  workspaceRoot: string = path.resolve(import.meta.dirname, '../../..')
): Promise<ZpilScanRawWireFieldsFn> {
  const resolvedRoot = path.resolve(workspaceRoot);
  const existing = scannerCache.get(resolvedRoot);
  if (existing) {
    return existing;
  }

  const loader = (async () => {
    const zpilDistPath = path.join(resolvedRoot, 'ZPIL/dist/index.js');
    if (!fs.existsSync(zpilDistPath)) {
      throw new Error(`ZPIL dist bundle missing at ${zpilDistPath}; run npm run build in ZPIL first`);
    }
    const mod = (await import(pathToFileURL(zpilDistPath).href)) as {
      scanRawWireFields?: ZpilScanRawWireFieldsFn;
    };
    if (typeof mod.scanRawWireFields !== 'function') {
      throw new Error('ZPIL/dist/index.js does not export scanRawWireFields');
    }
    return mod.scanRawWireFields;
  })();

  scannerCache.set(resolvedRoot, loader);
  return loader;
}

function collectNestedStructureKeys(
  obj: Record<string, unknown> | undefined,
  maxDepth = 5,
  maxPaths = 40
): { paths: string[]; hasContextInfo: boolean; hasQuotedStanza: boolean } {
  const paths: string[] = [];
  let hasContextInfo = false;
  let hasQuotedStanza = false;

  const walk = (node: unknown, prefix: string, depth: number): void => {
    if (paths.length >= maxPaths || depth > maxDepth || !node || typeof node !== 'object') {
      return;
    }
    if (Array.isArray(node)) {
      if (node.length > 0 && typeof node[0] === 'object' && node[0] !== null) {
        walk(node[0], `${prefix}[]`, depth + 1);
      }
      return;
    }
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      if (v === undefined || v === null) continue;
      if (k === 'contextInfo') hasContextInfo = true;
      if (k === 'stanzaId' || k === 'quotedMessage') hasQuotedStanza = true;
      const fullPath = prefix ? `${prefix}.${k}` : k;
      paths.push(fullPath);
      if (paths.length >= maxPaths) return;
      if (typeof v === 'object' && !(v instanceof Uint8Array) && !Buffer.isBuffer(v)) {
        walk(v, fullPath, depth + 1);
      }
    }
  };

  walk(obj, '', 0);
  return { paths, hasContextInfo, hasQuotedStanza };
}

function resolveKnownFieldNumberSet(codec?: EngineProtoMessageCodec): Set<number> | null {
  if (!codec) return null;
  const ids = new Set<number>();
  if (Array.isArray(codec.fieldsArray)) {
    for (const f of codec.fieldsArray) {
      if (typeof f?.id === 'number') ids.add(f.id);
    }
  }
  if (codec.fieldsById && typeof codec.fieldsById === 'object') {
    for (const k of Object.keys(codec.fieldsById)) {
      const n = Number(k);
      if (Number.isInteger(n) && n > 0) ids.add(n);
    }
  }
  if (codec.fields && typeof codec.fields === 'object') {
    for (const v of Object.values(codec.fields)) {
      if (typeof v?.id === 'number') ids.add(v.id);
    }
  }
  return ids.size > 0 ? ids : null;
}

function extractSafeStructuredCounts(messageObj: Record<string, unknown> | undefined): {
  protocolMessageType?: number;
  pollOptionsCount?: number;
  interactiveButtonsCount?: number;
} {
  if (!messageObj || typeof messageObj !== 'object') {
    return {};
  }
  const protoMsg = messageObj.protocolMessage as Record<string, unknown> | undefined;
  const protocolMessageType =
    protoMsg && typeof protoMsg.type === 'number' ? protoMsg.type : undefined;

  const pollMsg =
    (messageObj.pollCreationMessage as Record<string, unknown> | undefined) ??
    (messageObj.pollCreationMessageV3 as Record<string, unknown> | undefined) ??
    (messageObj.pollCreationMessageV2 as Record<string, unknown> | undefined);
  const pollOptionsCount =
    pollMsg && Array.isArray(pollMsg.options) ? pollMsg.options.length : undefined;

  const viewOnceInner = (
    (messageObj.viewOnceMessage as Record<string, unknown> | undefined)?.message ??
    (messageObj.viewOnceMessageV2 as Record<string, unknown> | undefined)?.message
  ) as Record<string, unknown> | undefined;
  const interactiveMsg =
    (messageObj.interactiveMessage as Record<string, unknown> | undefined) ??
    (viewOnceInner?.interactiveMessage as Record<string, unknown> | undefined);
  const nf = interactiveMsg?.nativeFlowMessage as Record<string, unknown> | undefined;
  const interactiveButtonsCount =
    nf && Array.isArray(nf.buttons) ? nf.buttons.length : undefined;

  return { protocolMessageType, pollOptionsCount, interactiveButtonsCount };
}

/**
 * Inspects a WhatsApp WAProto.Message object and its encoded wire bytes using ZPIL's bounded
 * raw protobuf scanner without persisting raw text captions, PII, keys, or user content.
 */
export function inspectProtoMessage(params: {
  messageObj?: Record<string, unknown> | null;
  rawWireBytes?: Uint8Array;
  engineProtoMessage?: EngineProtoMessageCodec;
  scanRawWireFieldsFn?: ZpilScanRawWireFieldsFn;
  knownFieldNumbers?: readonly number[];
}): ProtoInspectionSummary {
  const msgObj = params.messageObj ?? undefined;
  const topLevelTypes = msgObj
    ? Object.entries(msgObj)
        .filter(([, v]) => v !== undefined && v !== null)
        .map(([k]) => k)
    : [];
  const primaryType =
    topLevelTypes.find((k) => k !== 'messageContextInfo') ?? topLevelTypes[0] ?? 'empty';

  const nested = collectNestedStructureKeys(msgObj);
  const counts = extractSafeStructuredCounts(msgObj);

  let wireBytes: Uint8Array | undefined = params.rawWireBytes;
  let encodeError: string | undefined;

  if (!wireBytes && msgObj && params.engineProtoMessage && typeof params.engineProtoMessage.encode === 'function') {
    try {
      wireBytes = params.engineProtoMessage.encode(msgObj).finish();
    } catch (err) {
      encodeError = err instanceof Error ? err.message : String(err);
    }
  }

  let wireFields: ProtoWireFieldSummary[] = [];
  let wireFieldCount = 0;
  let unknownFieldNumbers: number[] = [];

  if (wireBytes && wireBytes.byteLength > 0 && typeof params.scanRawWireFieldsFn === 'function') {
    try {
      const scanned = params.scanRawWireFieldsFn(wireBytes, { maxBytes: 256 * 1024, maxFields: 512 });
      wireFieldCount = scanned.length;
      wireFields = scanned.slice(0, 64).map((f) => ({
        fieldNumber: f.fieldNumber,
        wireType: f.wireType,
        byteLength: f.rawChunk.byteLength
      }));

      let knownSet = params.knownFieldNumbers ? new Set(params.knownFieldNumbers) : resolveKnownFieldNumberSet(params.engineProtoMessage);
      if (
        !knownSet &&
        params.rawWireBytes &&
        params.engineProtoMessage &&
        typeof params.engineProtoMessage.decode === 'function' &&
        typeof params.engineProtoMessage.encode === 'function'
      ) {
        const decoded = params.engineProtoMessage.decode(params.rawWireBytes);
        const reencoded = params.engineProtoMessage.encode(decoded).finish();
        const knownScanned = params.scanRawWireFieldsFn(reencoded, { maxBytes: 256 * 1024, maxFields: 512 });
        knownSet = new Set(knownScanned.map((f) => f.fieldNumber));
      }

      if (knownSet) {
        const uniqUnknown = new Set<number>();
        for (const f of scanned) {
          if (!knownSet.has(f.fieldNumber)) {
            uniqUnknown.add(f.fieldNumber);
          }
        }
        unknownFieldNumbers = [...uniqUnknown].sort((a, b) => a - b);
      }
    } catch (err) {
      encodeError = encodeError ?? (err instanceof Error ? err.message : String(err));
    }
  }

  const wireFieldNumbers = [...new Set(wireFields.map((f) => f.fieldNumber))].sort((a, b) => a - b);
  const encodedBytes = wireBytes ? wireBytes.byteLength : 0;
  const wireSha256Prefix = wireBytes
    ? crypto.createHash('sha256').update(wireBytes).digest('hex').slice(0, 16)
    : 'none';

  return {
    primaryType,
    topLevelTypes,
    nestedStructureKeys: nested.paths,
    encodedBytes,
    wireSha256Prefix,
    wireFieldCount,
    wireFields,
    wireFieldNumbers,
    unknownFieldNumbers,
    ...(counts.protocolMessageType !== undefined ? { protocolMessageType: counts.protocolMessageType } : {}),
    ...(counts.pollOptionsCount !== undefined ? { pollOptionsCount: counts.pollOptionsCount } : {}),
    ...(counts.interactiveButtonsCount !== undefined
      ? { interactiveButtonsCount: counts.interactiveButtonsCount }
      : {}),
    hasContextInfo: nested.hasContextInfo,
    hasQuotedStanza: nested.hasQuotedStanza,
    ...(encodeError ? { encodeError } : {})
  };
}

/**
 * Compares structural protobuf observations recorded by multiple engine aliases for the same messageId.
 */
export function compareProtoInspections(observations: readonly EngineProtoObservation[]): ProtoDiffReport {
  const discoveredTagSet = new Set<number>();
  const unknownTagSet = new Set<number>();
  for (const obs of observations) {
    for (const tag of obs.inspection.wireFieldNumbers) discoveredTagSet.add(tag);
    for (const tag of obs.inspection.unknownFieldNumbers) unknownTagSet.add(tag);
  }

  const enginesCompared = observations.map((o) => `${o.alias}:${o.engineRole}`);
  const discoveredWireTags = [...discoveredTagSet].sort((a, b) => a - b);
  const unknownWireTags = [...unknownTagSet].sort((a, b) => a - b);

  if (observations.length <= 1) {
    return {
      parity: 'SINGLE_OBSERVER',
      observerCount: observations.length,
      enginesCompared,
      differences: [],
      discoveredWireTags,
      unknownWireTags
    };
  }

  const baseline = observations[0]!;
  const differences: string[] = [];
  const baseTop = baseline.inspection.topLevelTypes.join(',');
  const baseTags = baseline.inspection.wireFieldNumbers.join(',');
  const baseUnknown = baseline.inspection.unknownFieldNumbers.join(',');

  for (const obs of observations.slice(1)) {
    const label = `${obs.alias}(${obs.engineRole})`;
    if (obs.inspection.primaryType !== baseline.inspection.primaryType) {
      differences.push(`primaryType: ${baseline.alias}=${baseline.inspection.primaryType} vs ${label}=${obs.inspection.primaryType}`);
    }
    const curTop = obs.inspection.topLevelTypes.join(',');
    if (curTop !== baseTop) {
      differences.push(`topLevelTypes: ${baseline.alias}=[${baseTop}] vs ${label}=[${curTop}]`);
    }
    if (obs.inspection.encodedBytes !== baseline.inspection.encodedBytes) {
      differences.push(`encodedBytes: ${baseline.alias}=${baseline.inspection.encodedBytes}B vs ${label}=${obs.inspection.encodedBytes}B`);
    }
    const curTags = obs.inspection.wireFieldNumbers.join(',');
    if (curTags !== baseTags) {
      differences.push(`wireFieldNumbers: ${baseline.alias}=[${baseTags}] vs ${label}=[${curTags}]`);
    }
    const curUnknown = obs.inspection.unknownFieldNumbers.join(',');
    if (curUnknown !== baseUnknown) {
      differences.push(`unknownFieldNumbers: ${baseline.alias}=[${baseUnknown}] vs ${label}=[${curUnknown}]`);
    }
    if (
      obs.inspection.wireSha256Prefix !== 'none' &&
      baseline.inspection.wireSha256Prefix !== 'none' &&
      obs.inspection.wireSha256Prefix !== baseline.inspection.wireSha256Prefix
    ) {
      differences.push(
        `wireSha256Prefix: ${baseline.alias}=${baseline.inspection.wireSha256Prefix} vs ${label}=${obs.inspection.wireSha256Prefix}`
      );
    }
  }

  return {
    parity: differences.length === 0 ? 'MATCH' : 'DIFF',
    observerCount: observations.length,
    enginesCompared,
    differences,
    discoveredWireTags,
    unknownWireTags
  };
}
