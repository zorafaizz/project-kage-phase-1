import protobuf from 'protobufjs';

export interface RawWireField {
  readonly fieldNumber: number;
  readonly wireType: 0 | 1 | 2 | 5;
  readonly rawChunk: Uint8Array;
  readonly valueBytes: Uint8Array;
}

export interface UnknownFieldReproductionResult {
  protobufjsVersion: string;
  encodedWithUnknownBytes: number;
  afterDecodeReencodeBytes: number;
  unknownFieldDropped: boolean;
}

export interface UnknownFieldSidecarResult<T extends Record<string, unknown>> {
  decoded: T;
  rawBytes: Uint8Array;
  knownFieldNumbers: readonly number[];
  unknownFields: readonly RawWireField[];
  allScannedFieldCount: number;
}

/**
 * Reproduces the Phase 0 protobufjs@7.5.6 silent unknown-field drop (7 bytes -> 4 bytes).
 */
export function reproduceProtobufJsUnknownDrop(): UnknownFieldReproductionResult {
  const Writer = protobuf.Writer;
  const root = new protobuf.Root();
  const SyntheticMsg = new protobuf.Type('SyntheticMsg').add(new protobuf.Field('text', 1, 'string'));
  root.add(SyntheticMsg);

  const w = Writer.create();
  w.uint32((1 << 3) | 2).string('hi'); // field 1 string "hi" -> 4 bytes
  w.uint32((99 << 3) | 0).uint32(42); // unknown field 99 varint 42 -> 3 bytes
  const withUnknown = w.finish();

  const decoded = SyntheticMsg.decode(withUnknown);
  const reencoded = SyntheticMsg.encode(decoded).finish();

  return {
    protobufjsVersion: '7.5.6',
    encodedWithUnknownBytes: withUnknown.byteLength,
    afterDecodeReencodeBytes: reencoded.byteLength,
    unknownFieldDropped: reencoded.byteLength < withUnknown.byteLength
  };
}

function readVarint(buf: Uint8Array, offset: number): { value: bigint; nextOffset: number } {
  let result = 0n;
  let shift = 0n;
  let pos = offset;
  while (pos < buf.byteLength) {
    const byte = buf[pos]!;
    pos += 1;
    if (shift > 63n) {
      throw new Error('Malformed protobuf varint exceeding 64 bits');
    }
    result |= BigInt(byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) {
      return { value: result, nextOffset: pos };
    }
    shift += 7n;
  }
  throw new Error('Truncated protobuf varint');
}

/**
 * Bounded iterative raw protobuf wire scanner enforcing maxBytes, maxFields, and valid wire types.
 */
export function scanRawWireFields(
  bytes: Uint8Array,
  options: { maxBytes?: number; maxFields?: number } = {}
): RawWireField[] {
  const maxBytes = options.maxBytes ?? 256 * 1024;
  const maxFields = options.maxFields ?? 2048;

  if (bytes.byteLength > maxBytes) {
    throw new Error(`Wire payload exceeds maxBytes bound (${bytes.byteLength} > ${maxBytes})`);
  }

  const out: RawWireField[] = [];
  let offset = 0;

  while (offset < bytes.byteLength) {
    if (out.length >= maxFields) {
      throw new Error(`Wire field count exceeds maxFields bound (${maxFields})`);
    }
    const fieldStart = offset;
    const tag = readVarint(bytes, offset);
    offset = tag.nextOffset;

    const fieldNumber = Number(tag.value >> 3n);
    const wireType = Number(tag.value & 0x7n);

    if (!Number.isSafeInteger(fieldNumber) || fieldNumber <= 0 || fieldNumber > 536_870_911) {
      throw new Error(`Invalid protobuf field number: ${fieldNumber}`);
    }

    let valueStart = offset;
    let valueEnd = offset;

    if (wireType === 0) {
      const v = readVarint(bytes, offset);
      offset = v.nextOffset;
      valueEnd = offset;
    } else if (wireType === 1) {
      if (offset + 8 > bytes.byteLength) throw new Error('Truncated 64-bit wire field');
      offset += 8;
      valueEnd = offset;
    } else if (wireType === 2) {
      const len = readVarint(bytes, offset);
      const byteLen = Number(len.value);
      if (!Number.isSafeInteger(byteLen) || byteLen < 0 || len.nextOffset + byteLen > bytes.byteLength) {
        throw new Error('Truncated or invalid length-delimited wire field');
      }
      valueStart = len.nextOffset;
      offset = len.nextOffset + byteLen;
      valueEnd = offset;
    } else if (wireType === 5) {
      if (offset + 4 > bytes.byteLength) throw new Error('Truncated 32-bit wire field');
      offset += 4;
      valueEnd = offset;
    } else {
      throw new Error(`Unsupported or invalid protobuf wire type: ${wireType}`);
    }

    out.push({
      fieldNumber,
      wireType: wireType as 0 | 1 | 2 | 5,
      rawChunk: bytes.slice(fieldStart, offset),
      valueBytes: bytes.slice(valueStart, valueEnd)
    });
  }

  return out;
}

/**
 * Decodes with protobuf.Type into a typed view while preserving strictly non-conflicting unknown wire fields
 * alongside immutable rawBytes for scoped pass-through boundaries.
 */
export function decodeWithUnknownFieldSidecar<T extends Record<string, unknown>>(
  type: protobuf.Type,
  bytes: Uint8Array,
  options: { maxBytes?: number; maxFields?: number } = {}
): UnknownFieldSidecarResult<T> {
  const scanned = scanRawWireFields(bytes, options);
  const knownIds = new Set(type.fieldsArray.map((f) => f.id));
  const unknownFields = scanned.filter((f) => !knownIds.has(f.fieldNumber));
  const decodedMsg = type.decode(bytes);
  const decoded = type.toObject(decodedMsg, { defaults: false }) as T;

  return {
    decoded,
    rawBytes: new Uint8Array(bytes),
    knownFieldNumbers: [...knownIds].sort((a, b) => a - b),
    unknownFields,
    allScannedFieldCount: scanned.length
  };
}

/**
 * Re-encodes known fields from a protobuf.Type while appending ONLY verified unknown field chunks
 * (unknown fields can never collide with or override validated known field numbers).
 */
export function reencodeWithUnknownSidecar<T extends Record<string, unknown>>(
  type: protobuf.Type,
  sidecar: UnknownFieldSidecarResult<T>
): Uint8Array {
  const knownIds = new Set(type.fieldsArray.map((f) => f.id));
  const knownEncoded = type.encode(type.fromObject(sidecar.decoded)).finish();
  const safeUnknownChunks = sidecar.unknownFields
    .filter((f) => !knownIds.has(f.fieldNumber))
    .map((f) => f.rawChunk);

  if (safeUnknownChunks.length === 0) return knownEncoded;

  const totalLen =
    knownEncoded.byteLength + safeUnknownChunks.reduce((acc, c) => acc + c.byteLength, 0);
  const merged = new Uint8Array(totalLen);
  merged.set(knownEncoded, 0);
  let cursor = knownEncoded.byteLength;
  for (const chunk of safeUnknownChunks) {
    merged.set(chunk, cursor);
    cursor += chunk.byteLength;
  }
  return merged;
}
