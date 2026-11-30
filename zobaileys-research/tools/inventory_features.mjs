import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire('/root/projects/whatsapp/ZoBaileys/package.json')
const ts = require('typescript')

const BASE = '/root/projects/whatsapp/zobaileys-research/sources'
const SOURCES = {
	U01: { dir: path.join(BASE, 'U01-WhiskeySockets-Baileys'), codeRoot: 'src' },
	F01: { dir: path.join(BASE, 'F01-raoltech-baileys'), codeRoot: 'src' },
	F02: { dir: path.join(BASE, 'F02-JAPofc-baileys'), codeRoot: 'lib' },
	F03: { dir: path.join(BASE, 'F03-itsliaaa-baileys'), codeRoot: 'lib' },
	F04: { dir: path.join(BASE, 'F04-RikPrmna-Baileys'), codeRoot: 'src' },
	F05: { dir: path.join(BASE, 'F05-AunuCore-AunuBaileys-lib'), codeRoot: 'src' },
	F06: { dir: path.join(BASE, 'F06-cielstave-npm/package'), codeRoot: 'lib' },
	F07: { dir: path.join(BASE, 'F07-Lynxcode-id-elyra-baileys'), codeRoot: 'lib' },
	F08: { dir: path.join(BASE, 'F08-wppconnect-team-baileys'), codeRoot: 'src' },
}

function walkFiles(dir, rootDir) {
	const out = []
	if (!fs.existsSync(dir)) return out
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === '__tests__' || entry.name === 'WAProto') continue
		const full = path.join(dir, entry.name)
		if (entry.isDirectory()) {
			out.push(...walkFiles(full, rootDir))
		} else if (/\.(ts|d\.ts|js|mjs)$/.test(entry.name)) {
			out.push(path.relative(rootDir, full))
		}
	}
	return out.sort()
}

function extractExportsFromFile(filePath) {
	const content = fs.readFileSync(filePath, 'utf8')
	const kind = filePath.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.JS
	const sf = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true, kind)
	const symbols = []
	const socketProps = []

	function visit(node) {
		const isExported = node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
		if (isExported) {
			if (ts.isFunctionDeclaration(node) && node.name) {
				symbols.push({ kind: 'fn', name: node.name.text })
			} else if (ts.isClassDeclaration(node) && node.name) {
				const methods = node.members
					.filter((m) => (ts.isMethodDeclaration(m) || ts.isMethodSignature(m)) && m.name)
					.map((m) => m.name.getText(sf))
				symbols.push({ kind: 'class', name: node.name.text, methods })
			} else if (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node) || ts.isEnumDeclaration(node)) {
				symbols.push({ kind: 'type', name: node.name.text })
			} else if (ts.isVariableStatement(node)) {
				for (const d of node.declarationList.declarations) {
					if (ts.isIdentifier(d.name)) {
						symbols.push({ kind: 'var', name: d.name.text })
					}
				}
			}
		}
		// Heuristic: object literal properties returned inside Socket files (sock methods)
		if (filePath.includes('/Socket/') && ts.isReturnStatement(node) && node.expression && ts.isObjectLiteralExpression(node.expression)) {
			for (const p of node.expression.properties) {
				if (p.name && (ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p) || ts.isMethodDeclaration(p))) {
					const n = p.name.getText(sf)
					if (/^[a-zA-Z_$][\w$]*$/.test(n)) socketProps.push(n)
				}
			}
		}
		ts.forEachChild(node, visit)
	}
	visit(sf)
	return { symbols, socketProps }
}

const summary = {}
for (const [id, info] of Object.entries(SOURCES)) {
	const root = path.join(info.dir, info.codeRoot)
	const files = walkFiles(root, root)
	const fileMap = {}
	const allSocketMethods = new Set()
	const allExports = new Set()
	for (const rel of files) {
		const full = path.join(root, rel)
		try {
			const { symbols, socketProps } = extractExportsFromFile(full)
			fileMap[rel] = { symbols, socketProps }
			for (const s of symbols) allExports.add(`${rel}:${s.name}`)
			for (const sp of socketProps) allSocketMethods.add(sp)
		} catch (e) {
			fileMap[rel] = { error: String(e) }
		}
	}
	summary[id] = {
		fileCount: files.length,
		files,
		socketMethods: [...allSocketMethods].sort(),
		fileMap,
	}
}

// Compute deltas vs U01
const u01Files = new Set(summary.U01.files.map((f) => f.replace(/\.ts$/, '')))
const u01Socket = new Set(summary.U01.socketMethods)

const diffReport = {}
for (const id of Object.keys(SOURCES)) {
	if (id === 'U01') continue
	const extraFiles = summary[id].files.filter((f) => {
		const norm = f.replace(/\.(d\.ts|ts|js|mjs)$/, '')
		return !u01Files.has(norm)
	})
	const extraSocketMethods = summary[id].socketMethods.filter((m) => !u01Socket.has(m))
	diffReport[id] = {
		fileCount: summary[id].fileCount,
		extraFiles,
		extraSocketMethods,
	}
}

// Summarize U02 open PRs
const openPrs = JSON.parse(fs.readFileSync(path.join(BASE, 'U02-upstream-prs/open_prs.json'), 'utf8'))
diffReport.U02 = openPrs.map((p) => ({ number: p.number, title: p.title, author: p.user?.login, updated_at: p.updated_at }))

fs.writeFileSync('/root/projects/whatsapp/zobaileys-research/ast_inventory_full.json', JSON.stringify(summary, null, 2))
fs.writeFileSync('/root/projects/whatsapp/zobaileys-research/ast_inventory_deltas.json', JSON.stringify(diffReport, null, 2))

for (const [id, d] of Object.entries(diffReport)) {
	if (id === 'U02') {
		console.log(`U02: ${d.length} open PRs`)
	} else {
		console.log(`${id}: files=${d.fileCount}, extraFiles=${d.extraFiles.length}, extraSocketMethods=${d.extraSocketMethods.length}`)
		console.log('  extraSocketMethods:', d.extraSocketMethods.slice(0, 30).join(', '))
		console.log('  extraFiles:', d.extraFiles.slice(0, 25).join(', '))
	}
}
