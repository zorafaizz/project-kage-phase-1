import fc from 'fast-check';
import protobuf from 'protobufjs';
import { describe, expect, it } from 'vitest';
import {
  decodeWithUnknownFieldSidecar,
  reencodeWithUnknownSidecar,
  reproduceProtobufJsUnknownDrop,
  scanRawWireFields
} from '../src/schema/unknown-fields.js';

function makeComplexType(): { outer: protobuf.Type; inner: protobuf.Type; statusEnum: protobuf.Enum } {
  const root = new protobuf.Root();
  const statusEnum = new protobuf.Enum('Status', { UNKNOWN: 0, ACTIVE: 1 });
  const inner = new protobuf.Type('Inner').add(new protobuf.Field('key', 1, 'string'));
  const outer = new protobuf.Type('Outer')
    .add(statusEnum)
    .add(inner)
    .add(new protobuf.Field('label', 1, 'string'))
    .add(new protobuf.Field('counter', 2, 'uint32'))
    .add(new protobuf.Field('tags', 3, 'string', 'repeated'))
    .add(new protobuf.Field('child', 4, 'Inner'))
    .add(new protobuf.Field('status', 5, 'Status'));
  root.add(outer);
  return { outer, inner, statusEnum };
}

describe('Unknown-Field Preservation Workstream & fast-check properties (Phase 1.5 Stage G)', () => {
  it('reproduces protobufjs@7.5.6 dropping unknown field (7B -> 4B)', () => {
    const res = reproduceProtobufJsUnknownDrop();
    expect(res.encodedWithUnknownBytes).toBe(7);
    expect(res.afterDecodeReencodeBytes).toBe(4);
    expect(res.unknownFieldDropped).toBe(true);
  });

  it('property: preserves unknown scalars, nested chunks, duplicate unknown IDs, and repeated fields without overriding known fields', () => {
    const { outer } = makeComplexType();

    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 50 }),
        fc.integer({ min: 1, max: 100_000 }),
        fc.array(fc.string({ minLength: 1, maxLength: 20 }), { minLength: 1, maxLength: 4 }),
        fc.integer({ min: 100, max: 5000 }),
        fc.integer({ min: 1, max: 10_000 }),
        fc.integer({ min: 5001, max: 9000 }),
        fc.uint8Array({ minLength: 2, maxLength: 40 }),
        (label, counter, tags, unkVarField, unkVarVal, unkBytesField, unkNestedPayload) => {
          const w = protobuf.Writer.create();
          w.uint32((1 << 3) | 2).string(label);
          w.uint32((2 << 3) | 0).uint32(counter);
          for (const t of tags) {
            w.uint32((3 << 3) | 2).string(t);
          }
          // Known nested child + known enum (unknown enum value 99 also encoded safely)
          const innerBuf = protobuf.Writer.create().uint32((1 << 3) | 2).string('inner-ok').finish();
          w.uint32((4 << 3) | 2).bytes(innerBuf);
          w.uint32((5 << 3) | 0).uint32(99);
          // Unknown varint + duplicate unknown length-delimited fields (e.g. future schema nested extension)
          w.uint32((unkVarField << 3) | 0).uint32(unkVarVal);
          w.uint32((unkBytesField << 3) | 2).bytes(unkNestedPayload);
          w.uint32((unkBytesField << 3) | 2).bytes(unkNestedPayload);
          const raw = w.finish();

          const sidecar = decodeWithUnknownFieldSidecar<{
            label?: string;
            counter?: number;
            tags?: string[];
            child?: { key?: string };
            status?: number;
          }>(outer, raw);

          expect(sidecar.decoded.label).toBe(label);
          expect(sidecar.decoded.counter).toBe(counter);
          expect(sidecar.decoded.tags).toEqual(tags);
          expect(sidecar.decoded.child?.key).toBe('inner-ok');
          expect(sidecar.unknownFields.map((f) => f.fieldNumber)).toEqual([
            unkVarField,
            unkBytesField,
            unkBytesField
          ]);

          const reencoded = reencodeWithUnknownSidecar(outer, sidecar);
          const rescanned = scanRawWireFields(reencoded);
          const unkCount = rescanned.filter((f) => f.fieldNumber === unkBytesField).length;
          expect(unkCount).toBe(2);

          const reDecoded = outer.toObject(outer.decode(reencoded), { defaults: false }) as {
            label?: string;
            tags?: string[];
            child?: { key?: string };
          };
          expect(reDecoded.label).toBe(label);
          expect(reDecoded.tags).toEqual(tags);
          expect(reDecoded.child?.key).toBe('inner-ok');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('rejects truncated payloads, unsupported wire types, varint >64-bit overflow, bounds, and known-field override attempts', () => {
    const { outer } = makeComplexType();

    expect(() => scanRawWireFields(new Uint8Array([0x0a, 0x10, 0x41]))).toThrow(/Truncated/);
    expect(() => scanRawWireFields(new Uint8Array([(1 << 3) | 7]))).toThrow(/Unsupported or invalid protobuf wire type/);
    expect(() => scanRawWireFields(new Uint8Array(100), { maxBytes: 32 })).toThrow(/maxBytes/);

    // >64-bit overlong varint payload
    const badVarint = new Uint8Array(15);
    badVarint[0] = (99 << 3) | 0;
    badVarint.fill(0x80, 1, 14);
    badVarint[14] = 0x01;
    expect(() => scanRawWireFields(badVarint)).toThrow(/Malformed protobuf varint/);

    const spoofedSidecar = {
      decoded: { label: 'legitimate' },
      rawBytes: new Uint8Array(0),
      knownFieldNumbers: [1, 2, 3, 4, 5],
      unknownFields: [
        {
          fieldNumber: 1,
          wireType: 2 as const,
          rawChunk: protobuf.Writer.create().uint32((1 << 3) | 2).string('hijacked').finish(),
          valueBytes: new Uint8Array(0)
        }
      ],
      allScannedFieldCount: 1
    };
    const safeBytes = reencodeWithUnknownSidecar(outer, spoofedSidecar);
    const parsed = outer.toObject(outer.decode(safeBytes)) as { label?: string };
    expect(parsed.label).toBe('legitimate');
  });
});
