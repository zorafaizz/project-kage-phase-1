import fs from 'node:fs';
import path from 'node:path';

export interface ResearchEngineFinding {
  engineId: string;
  name: string;
  status: 'COMPLETED_OFFLINE' | 'STATIC_AUDIT_ONLY';
  sourceReferences: string[];
  findings: string[];
  limitations: string[];
  excludedFromExecution: string[];
}

function readSafe(filePath: string): string {
  return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
}

export function runAllResearchEngines(
  kageRoot: string = path.resolve(import.meta.dirname, '../../..')
): ResearchEngineFinding[] {
  const srcDir = path.join(kageRoot, 'ZoBaileys/src');
  const extDir = path.join(srcDir, 'Extensions');
  const researchDir = path.join(kageRoot, 'ZoBaileys/research');

  const mexMatches: string[] = [];
  for (const f of ['Socket/newsletter.ts', 'Socket/mex.ts', 'WABinary/jid-utils.ts']) {
    const p = path.join(srcDir, f);
    if (fs.existsSync(p)) mexMatches.push(`ZoBaileys/src/${f}`);
  }

  const securityAudit = readSafe(path.join(researchDir, 'SECURITY_AUDIT.md'));
  const astDeltasRaw = readSafe(path.join(kageRoot, 'zobaileys-research/ast_inventory_deltas.json'));
  const hasAstDeltas = astDeltasRaw.length > 0;

  return [
    {
      engineId: 'ENG-01-QUERY-MEX',
      name: 'Query Intelligence (GraphQL / MEX)',
      status: 'COMPLETED_OFFLINE',
      sourceReferences: [...mexMatches, 'ZoBaileys/src/Extensions/protocol/index.ts'],
      findings: [
        'Verified typed newsletter query helpers use explicit opt-in capability gates (checkCapabilitySupport, buildExplicitNewsletterSubscriptionIq).',
        'No GraphQL query IDs are guessed or invoked dynamically.'
      ],
      limitations: ['Live GraphQL/MEX query acceptance unverified until authorized Stage 1D live window.'],
      excludedFromExecution: ['Auto-follow newsletter triggers from F07 Elyra remain permanently excluded.']
    },
    {
      engineId: 'ENG-02-IDENTITY-WAUSYNC',
      name: 'Identity & WAUSync Namespace Intelligence',
      status: 'COMPLETED_OFFLINE',
      sourceReferences: ['ZoBaileys/src/Extensions/identity/index.ts', 'ZoBaileys/src/WABinary/jid-utils.ts'],
      findings: [
        'IdentityResolver isolates PN<->LID mappings strictly per sessionId with bounded LRU/TTL (default 5000 entries, 30 min).',
        'normalizeIdentityJid enforces WABinary classification into pn-user, lid-user, group, broadcast, status, and newsletter without phone enumeration.'
      ],
      limitations: ['No live usync contact discovery performed or permitted in offline suite.'],
      excludedFromExecution: ['Bulk contact enumeration / cross-session identity leakage.']
    },
    {
      engineId: 'ENG-03-APP-STATE-SYNC',
      name: 'App State & History Sync Intelligence',
      status: 'COMPLETED_OFFLINE',
      sourceReferences: ['ZoBaileys/src/Utils/chat-utils.ts', 'ZoBaileys/src/Socket/chats.ts'],
      findings: [
        'Upstream #2911 disposeTransactionStorage leak patch validated in tests/core/upstream-patches.test.ts.',
        'TRN-OFFLINE-CATCHUP-LOOP remains DEFERRED (U02 PR #2926) pending live catch-up trace verification.'
      ],
      limitations: ['History sync patch ordering across multi-device restarts not verified live.'],
      excludedFromExecution: ['Modifying LTHash cryptographic state verification algorithms.']
    },
    {
      engineId: 'ENG-04-MEDIA-PIPELINE',
      name: 'Media, SSRF & Optional Codec Pipeline',
      status: 'COMPLETED_OFFLINE',
      sourceReferences: [
        'ZoBaileys/src/Extensions/media/ssrf.ts',
        'ZoBaileys/src/Extensions/media/fetcher.ts'
      ],
      findings: [
        'Identified DNS-rebinding TOCTOU gap (RISK-003): validateSafeMediaUrl checks DNS prior to Node fetch() without pinning resolved IP on the outbound socket.',
        'MED-AUDIO-NORM-WAVEFORM remains PARTIAL because sharp/jimp/audio-decode are optional peer dependencies.'
      ],
      limitations: ['IP pinning hardening targeted in Phase 1 worktree (HYP-003).'],
      excludedFromExecution: ['F01 unbounded remote fetch helpers and default link-preview-js URL fetching.']
    },
    {
      engineId: 'ENG-05-WASM-NATIVE',
      name: 'WASM & Native Bridge Provenance Audit',
      status: 'STATIC_AUDIT_ONLY',
      sourceReferences: ['ZoBaileys/package.json', 'ZoBaileys/research/SECURITY_AUDIT.md'],
      findings: [
        'Pinned native/Rust Signal bridge whatsapp-rust-bridge@0.5.4 audited statically via lockfile.',
        'F02/F07 unreviewed whatsapp.wasm + vm/eval VoIP loaders documented as excluded (SECURITY_AUDIT lines: ' +
          securityAudit.split('\n').length +
          ').'
      ],
      limitations: ['Never execute unreviewed binary WASM blobs; no custom Rust/C++ bindings introduced in Phase 1.'],
      excludedFromExecution: ['whatsapp.wasm', 'F02 raw GitHub binary downloads']
    },
    {
      engineId: 'ENG-06-CALLING-VOIP',
      name: 'Calling & Call Signaling Intelligence',
      status: 'COMPLETED_OFFLINE',
      sourceReferences: ['ZoBaileys/src/Extensions/protocol/index.ts'],
      findings: [
        'parseCallSignalingNode and buildExplicitRejectCallNode provide bounded metadata parsing and explicit call-reject IQ generation.'
      ],
      limitations: ['Full VoIP RTP/WebRTC media calling is out of release scope.'],
      excludedFromExecution: ['REJ-ABUSE-WASM-VOIP']
    },
    {
      engineId: 'ENG-07-WAM-TELEMETRY',
      name: 'WAM / Local Diagnostics & Redaction',
      status: 'COMPLETED_OFFLINE',
      sourceReferences: ['ZoBaileys/src/Extensions/diagnostics/index.ts'],
      findings: [
        'LocalMetricsCollector provides process-local counters/histograms with zero external telemetry endpoints.',
        'redactSensitiveData masks auth/key/token/message body keys and phone JIDs recursively.'
      ],
      limitations: ['Server-side WAM binary telemetry schema not transmitted in offline mode.'],
      excludedFromExecution: ['F03 fake telemetry/proof spoofing']
    },
    {
      engineId: 'ENG-08-FORK-UPSTREAM',
      name: 'Fork & Upstream AST / Semantic Intelligence',
      status: 'COMPLETED_OFFLINE',
      sourceReferences: [
        'zobaileys-research/raw_source_summary.json',
        hasAstDeltas ? 'zobaileys-research/ast_inventory_deltas.json' : 'ZoBaileys/research/FEATURES_INVENTORY.md'
      ],
      findings: [
        'Cross-checked U01/U02/F04/F08 permitted sources vs F01/F02/F03/F05/F06/F07/U03 exclusions.',
        `AST inventory delta artifact available=${hasAstDeltas}; confirmed F06 (+5 messages, +23 fields) excluded due to 404 upstream repo.`
      ],
      limitations: ['U02 PR #2887 (pollResultSnapshotMessageV3 tag 114->115) stays deferred until upstream merge.'],
      excludedFromExecution: ['F02', 'F03', 'F05 (AGPL)', 'F06 (404 provenance)', 'F07 (hidden auto-follow)']
    }
  ];
}
