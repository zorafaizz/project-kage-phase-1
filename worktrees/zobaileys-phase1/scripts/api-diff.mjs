#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, '..')
const researchRoot = fs.existsSync(path.resolve(repoRoot, '../zobaileys-research'))
	? path.resolve(repoRoot, '../zobaileys-research')
	: path.resolve(repoRoot, '../../zobaileys-research')

const require = createRequire(path.join(repoRoot, 'package.json'))
const ts = require('typescript')

function getExportedRuntimeKeys(mod) {
	return Object.keys(mod).sort()
}

function getExportedSymbolsFromDts(dtsPath) {
	const program = ts.createProgram([dtsPath], { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext })
	const checker = program.getTypeChecker()
	const sf = program.getSourceFile(dtsPath)
	const sym = checker.getSymbolAtLocation(sf)
	const exports = checker.getExportsOfModule(sym)
	return exports.map(e => e.getName()).sort()
}

const u01IndexTs = path.join(researchRoot, 'sources/U01-WhiskeySockets-Baileys/src/index.ts')
const zoLibIndexJs = path.join(repoRoot, 'lib/index.js')
const zoLibIndexDts = path.join(repoRoot, 'lib/index.d.ts')

const zoMod = await import(zoLibIndexJs)
const zoRuntimeExports = getExportedRuntimeKeys(zoMod)

// Collect U01 baseline runtime exports via TS Program on U01 src/index.ts + ZoBaileys lib/index.d.ts
const u01Types = getExportedSymbolsFromDts(u01IndexTs)
const zoTypes = getExportedSymbolsFromDts(zoLibIndexDts)

const u01Set = new Set(u01Types)
const zoSet = new Set(zoTypes)

const removed = u01Types.filter(x => !zoSet.has(x))
const added = zoTypes.filter(x => !u01Set.has(x))

const report = {
	generated_at: new Date().toISOString(),
	upstream_total_exports: u01Types.length,
	zobaileys_total_exports: zoTypes.length,
	zobaileys_runtime_keys: zoRuntimeExports.length,
	removed_from_upstream: removed,
	added_in_zobaileys: added
}

if (process.argv.includes('--out')) {
	const outPath = process.argv[process.argv.indexOf('--out') + 1]
	fs.writeFileSync(outPath, JSON.stringify(report, null, 2))
}
console.log(JSON.stringify({
	upstream_total_exports: report.upstream_total_exports,
	zobaileys_total_exports: report.zobaileys_total_exports,
	zobaileys_runtime_keys: report.zobaileys_runtime_keys,
	removed_count: removed.length,
	added_count: added.length,
	added_sample: added.slice(0, 40)
}, null, 2))
