#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, '..')
const ledgerPath = path.join(repoRoot, 'research/features.json')
const outPath = path.join(repoRoot, 'docs/FEATURE_READINESS.md')

const ledger = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'))
const features = ledger.features

const total = features.length
const byImpl = {}
const byOffline = {}
const byLive = {}
const byExposure = {}
const byUpstream = {}

for (const f of features) {
	byImpl[f.implementation_status] = (byImpl[f.implementation_status] || 0) + 1
	byOffline[f.offline_verification_status] = (byOffline[f.offline_verification_status] || 0) + 1
	byLive[f.live_status] = (byLive[f.live_status] || 0) + 1
	byExposure[f.exposure] = (byExposure[f.exposure] || 0) + 1
	byUpstream[f.upstream_status] = (byUpstream[f.upstream_status] || 0) + 1
}

const lines = [
	'# ZoBaileys Feature Readiness Matrix (`docs/FEATURE_READINESS.md`)',
	'',
	`**Generated Automatically From:** [features.json](file:///root/projects/whatsapp/ZoBaileys/research/features.json) via \`node scripts/generate-readiness.mjs\`  `,
	`**Total Unique Capabilities (Denominator):** ${total}  `,
	`**Upstream Baseline:** \`${ledger.upstream_baseline}\``,
	'',
	'> **Status Vocabulary Note:** Offline verification (`PASSED`) validates behavior against synthetic fixtures, WAProto encoding/decoding, and modeled local transport only. Every capability remains `live_status: NOT_TESTED` until the owner-authorized Phase 1 live verification.',
	'',
	'## Summary Counts (Unique Feature IDs)',
	'',
	'### Implementation Status',
	`- **IMPLEMENTED:** ${byImpl.IMPLEMENTED || 0} / ${total}`,
	`- **SELECTED (not yet marked implemented):** ${byImpl.SELECTED || 0} / ${total}`,
	`- **DEFERRED:** ${byImpl.DEFERRED || 0} / ${total}`,
	`- **REJECTED:** ${byImpl.REJECTED || 0} / ${total}`,
	'- **Retained Upstream (`selected_strategy: upstream`):** ' + features.filter(f => f.selected_strategy === 'upstream').length + ' / ' + total,
	'',
	'### Offline Verification Status',
	`- **PASSED (Implemented Capabilities):** ${byOffline.PASSED || 0} / ${total}`,
	`- **EXCLUDED_VERIFIED (Security Exclusion Guards):** ${byOffline.EXCLUDED_VERIFIED || 0} / ${total}`,
	`- **PARTIAL:** ${byOffline.PARTIAL || 0} / ${total}`,
	`- **FAILED:** ${byOffline.FAILED || 0} / ${total}`,
	`- **BLOCKED:** ${byOffline.BLOCKED || 0} / ${total}`,
	`- **NOT_TESTED:** ${byOffline.NOT_TESTED || 0} / ${total}`,
	'',
	'### Live WhatsApp Status',
	`- **NOT_TESTED (Live Pending):** ${byLive.NOT_TESTED || 0} / ${total}`,
	'',
	'### Exposure Policy',
	`- **DEFAULT:** ${byExposure.DEFAULT || 0} / ${total}`,
	`- **OPT_IN_EXPERIMENTAL:** ${byExposure.OPT_IN_EXPERIMENTAL || 0} / ${total}`,
	`- **NOT_EXPORTED:** ${byExposure.NOT_EXPORTED || 0} / ${total}`,
	`- **DISABLED:** ${byExposure.DISABLED || 0} / ${total}`,
	'',
	'## Complete Feature Matrix',
	'',
	'| ID | Feature | Strategy / Origin | Implementation | Offline | Live WA | Exposure | Evidence & Tests |',
	'|---|---|---|---|---|---|---|---|',
]

for (const f of features) {
	const origin = f.selected_candidate ? `${f.selected_strategy} (${f.selected_candidate})` : f.selected_strategy
	const ev = [...(f.evidence_types || []), ...(f.tests || [])].join(', ') || 'SOURCE_ONLY'
	lines.push(
		`| \`${f.id}\` | ${f.canonical_name} | \`${origin}\` | \`${f.implementation_status}\` | \`${f.offline_verification_status}\` | \`${f.live_status}\` | \`${f.exposure}\` | ${ev} |`
	)
}

fs.writeFileSync(outPath, lines.join('\n') + '\n')
console.log(`Generated ${outPath} from ${total} unique features.`)
