import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { analyzeWABinaryCatalog } from '../src/binary-node/catalog.js';
import { generateAllZpilReports } from '../src/cli/generate-reports.js';
import { runAllResearchEngines } from '../src/engines/research-engines.js';
import { buildDescriptorSnapshot } from '../src/schema/snapshot.js';

describe('ZPIL Schema Snapshot, WABinary Catalog & 8 Research Engines', () => {
  it('verifies exact 498 messages and 174 enums in canonical WAProto.proto', () => {
    const snap = buildDescriptorSnapshot();
    expect(snap.messageCount).toBe(498);
    expect(snap.enumCount).toBe(174);
    expect(snap.digests.waprotoProtoSha256).toBe(
      '4bab5324186daf8de5ab592548ee80dfc753651667fa9411e0666837f90e4c8d'
    );
    expect(snap.featureToSchemaMap.every((m) => m.presentInCanonical)).toBe(true);
  });

  it('exercises real WABinary encode/decode round-trip and malformed input rejection', async () => {
    const wabin = await analyzeWABinaryCatalog();
    expect(wabin.binaryFilesScanned).toBeGreaterThan(5);
    expect(wabin.observedXmlTags.length).toBeGreaterThan(3);
    expect(wabin.roundTripPassed).toBe(true);
    expect(wabin.malformedRejectedCount).toBe(2);
  });

  it('executes all 8 offline research engines and generates verifiable reports', async () => {
    const engines = runAllResearchEngines();
    expect(engines).toHaveLength(8);
    expect(engines.some((e) => e.excludedFromExecution.includes('whatsapp.wasm'))).toBe(true);

    const out = await generateAllZpilReports();
    expect(out.snapshotMessages).toBe(498);
    expect(out.snapshotEnums).toBe(174);
    expect(fs.existsSync(path.join(out.reportsDir, 'SCHEMA_SNAPSHOT.json'))).toBe(true);
    expect(fs.existsSync(path.join(out.reportsDir, 'UNKNOWN_FIELDS_REPORT.md'))).toBe(true);
    expect(fs.existsSync(path.join(out.reportsDir, 'WABINARY_CATALOG.md'))).toBe(true);
    expect(fs.existsSync(path.join(out.reportsDir, 'RESEARCH_ENGINES_REPORT.md'))).toBe(true);
  });
});
