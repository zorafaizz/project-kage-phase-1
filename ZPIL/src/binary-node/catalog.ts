import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export interface WABinaryCatalogReport {
  generatedAt: string;
  binaryFilesScanned: number;
  observedXmlTags: string[];
  observedIqNamespaces: string[];
  roundTripPassed: boolean;
  malformedRejectedCount: number;
}

export async function analyzeWABinaryCatalog(
  kageRoot: string = path.resolve(import.meta.dirname, '../../..')
): Promise<WABinaryCatalogReport> {
  const wabinDir = path.join(kageRoot, 'ZoBaileys/src/WABinary');
  const socketDir = path.join(kageRoot, 'ZoBaileys/src/Socket');

  const files: string[] = [];
  for (const dir of [wabinDir, socketDir]) {
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      if (f.endsWith('.ts')) files.push(path.join(dir, f));
    }
  }

  const tags = new Set<string>();
  const xmlns = new Set<string>();
  const tagRegex = /tag:\s*['"]([a-zA-Z0-9_:-]+)['"]/g;
  const xmlnsRegex = /xmlns:\s*['"]([a-zA-Z0-9_:./-]+)['"]/g;

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    for (const m of content.matchAll(tagRegex)) {
      if (m[1]) tags.add(m[1]);
    }
    for (const m of content.matchAll(xmlnsRegex)) {
      if (m[1]) xmlns.add(m[1]);
    }
  }

  // Exercise actual compiled WABinary encodeBinaryNode / decodeBinaryNode
  const wabLib = (await import(
    pathToFileURL(path.join(kageRoot, 'ZoBaileys/lib/WABinary/index.js')).href
  )) as {
    encodeBinaryNode: (node: Record<string, unknown>) => Buffer;
    decodeBinaryNode: (buf: Buffer) => Promise<{ tag: string; attrs: Record<string, string>; content?: unknown }>;
  };

  const sampleNode = {
    tag: 'iq',
    attrs: { id: 'zpil-test-1', type: 'get', xmlns: 'w:p', to: 's.whatsapp.net' },
    content: [{ tag: 'ping', attrs: {} }]
  };
  const encoded = wabLib.encodeBinaryNode(sampleNode);
  const decoded = await wabLib.decodeBinaryNode(encoded);
  const roundTripPassed = decoded.tag === 'iq' && decoded.attrs.xmlns === 'w:p';

  let malformedRejectedCount = 0;
  for (const bad of [Buffer.alloc(0), Buffer.from([0x02, 0xff, 0xff])]) {
    try {
      await wabLib.decodeBinaryNode(bad);
    } catch {
      malformedRejectedCount += 1;
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    binaryFilesScanned: files.length,
    observedXmlTags: [...tags].sort(),
    observedIqNamespaces: [...xmlns].sort(),
    roundTripPassed,
    malformedRejectedCount
  };
}
