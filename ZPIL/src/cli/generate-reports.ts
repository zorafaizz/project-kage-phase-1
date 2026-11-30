import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { analyzeWABinaryCatalog } from '../binary-node/catalog.js';
import { runAllResearchEngines } from '../engines/research-engines.js';
import { buildDescriptorSnapshot } from '../schema/snapshot.js';
import { reproduceProtobufJsUnknownDrop } from '../schema/unknown-fields.js';

export async function generateAllZpilReports(
  zpilRoot: string = path.resolve(import.meta.dirname, '../..')
): Promise<{ reportsDir: string; snapshotMessages: number; snapshotEnums: number }> {
  const reportsDir = path.join(zpilRoot, 'reports');
  fs.mkdirSync(reportsDir, { recursive: true });
  const kageRoot = path.resolve(zpilRoot, '..');

  const snapshot = buildDescriptorSnapshot(kageRoot);
  fs.writeFileSync(path.join(reportsDir, 'SCHEMA_SNAPSHOT.json'), JSON.stringify(snapshot, null, 2));

  const unknownRepro = reproduceProtobufJsUnknownDrop();
  const unknownMd = `# ZPIL Unknown-Field Preservation Workstream

- **protobufjs version:** \`${unknownRepro.protobufjsVersion}\`
- **Reproduced Drop:** Encoded known field 1 + unknown field 99 = **${unknownRepro.encodedWithUnknownBytes} bytes** -> after \`decode() + encode()\` = **${unknownRepro.afterDecodeReencodeBytes} bytes** (\`unknownFieldDropped: ${unknownRepro.unknownFieldDropped}\`).

## Alternative Evaluation (Spec 06.2)
1. **Alternative 1 (Scoped immutable \`rawBytes\` / \`UnknownFieldSidecar\` at explicit pass-through boundaries):** Chosen for read/relay pass-through when zero mutation is needed. Enforces strict non-override invariant so unknown field IDs cannot clobber known schema IDs, bounded \`maxBytes\`/\`maxFields\`, and explicit truncation/wire validation.
2. **Alternative 2 (Replace protobufjs globally):** Rejected due to rewrite/dependency blast radius across 498 generated WAProto types.
3. **Alternative 3 (Keep protobufjs default for non-forwarding builders):** Retained for standard outbound message construction; document lossy round-trip warning whenever decoding unknown external stanzas.
`;
  fs.writeFileSync(path.join(reportsDir, 'UNKNOWN_FIELDS_REPORT.md'), unknownMd);

  const wabin = await analyzeWABinaryCatalog(kageRoot);
  const wabinMd = `# ZPIL WABinary & Transport Catalog

- **Files Scanned:** ${wabin.binaryFilesScanned}
- **Observed Tags (${wabin.observedXmlTags.length}):** ${wabin.observedXmlTags.join(', ')}
- **Observed IQ Namespaces (${wabin.observedIqNamespaces.length}):** ${wabin.observedIqNamespaces.join(', ')}
- **Encode/Decode Round-Trip Passed:** ${wabin.roundTripPassed}
- **Malformed Binary Stanzas Rejected:** ${wabin.malformedRejectedCount}
`;
  fs.writeFileSync(path.join(reportsDir, 'WABINARY_CATALOG.md'), wabinMd);

  const engines = runAllResearchEngines(kageRoot);
  fs.writeFileSync(path.join(reportsDir, 'RESEARCH_ENGINES.json'), JSON.stringify(engines, null, 2));

  const enginesMd =
    `# ZPIL 8-Engine Research Summary\n\n` +
    engines
      .map(
        (e) =>
          `## ${e.engineId}: ${e.name} (\`${e.status}\`)\n` +
          `- **Sources:** ${e.sourceReferences.join(', ')}\n` +
          `- **Findings:** ${e.findings.join(' ')}\n` +
          `- **Limitations:** ${e.limitations.join(' ')}\n` +
          `- **Excluded:** ${e.excludedFromExecution.join(', ')}\n`
      )
      .join('\n');
  fs.writeFileSync(path.join(reportsDir, 'RESEARCH_ENGINES_REPORT.md'), enginesMd);

  return {
    reportsDir,
    snapshotMessages: snapshot.messageCount,
    snapshotEnums: snapshot.enumCount
  };
}

if (import.meta.url === pathToFileURL(path.resolve(process.argv[1] ?? '')).href) {
  generateAllZpilReports()
    .then((res) => {
      process.stdout.write(`${JSON.stringify(res, null, 2)}\n`);
    })
    .catch((err) => {
      process.stderr.write(`${String(err)}\n`);
      process.exit(1);
    });
}
