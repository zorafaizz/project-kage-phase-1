#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import protobuf from 'protobufjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, '..')
const researchRoot = fs.existsSync(path.resolve(repoRoot, '../zobaileys-research'))
	? path.resolve(repoRoot, '../zobaileys-research')
	: path.resolve(repoRoot, '../../zobaileys-research')

function sha256(filePath) {
	return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex')
}

function parseProto(filePath) {
	const src = fs.readFileSync(filePath, 'utf8')
	const root = new protobuf.Root()
	// Parse with keepCase=false (standard protobufjs JS mapping) while preserving field IDs & types
	protobuf.parse(src, root, { keepCase: true })
	root.resolveAll()

	const messages = new Map()
	const enums = new Map()

	function walk(ns, prefix) {
		if (!ns.nestedArray) return
		for (const item of ns.nestedArray) {
			const fqn = prefix ? `${prefix}.${item.name}` : item.name
			if (item instanceof protobuf.Type) {
				const fields = new Map()
				for (const f of item.fieldsArray) {
					fields.set(f.id, {
						id: f.id,
						name: f.name,
						type: f.type,
						rule: f.rule || 'optional',
						repeated: Boolean(f.repeated),
						required: Boolean(f.required),
						map: Boolean(f.map),
						keyType: f.keyType || null,
						partOf: f.partOf ? f.partOf.name : null,
					})
				}
				const oneofs = {}
				for (const [oname, oo] of Object.entries(item.oneofs || {})) {
					oneofs[oname] = oo.oneof.slice().sort()
				}
				messages.set(fqn, {
					fields,
					oneofs,
					reserved: item.reserved || [],
				})
				walk(item, fqn)
			} else if (item instanceof protobuf.Enum) {
				enums.set(fqn, { ...item.values })
			} else if (item instanceof protobuf.Namespace) {
				walk(item, fqn)
			}
		}
	}
	walk(root, '')
	return { messages, enums }
}

function diffSchemas(base, target) {
	const addedMessages = []
	const removedMessages = []
	const addedFields = []
	const removedFields = []
	const changedFields = []
	const addedEnums = []
	const removedEnums = []
	const changedEnumValues = []

	for (const m of target.messages.keys()) {
		if (!base.messages.has(m)) addedMessages.push(m)
	}
	for (const m of base.messages.keys()) {
		if (!target.messages.has(m)) removedMessages.push(m)
	}

	for (const [m, bf] of base.messages.entries()) {
		const tf = target.messages.get(m)
		if (!tf) continue
		for (const [tag, field] of tf.fields.entries()) {
			if (!bf.fields.has(tag)) {
				addedFields.push({ message: m, tag, ...field })
			} else {
				const bfield = bf.fields.get(tag)
				const diffs = []
				if (bfield.name !== field.name) diffs.push(`name:${bfield.name}->${field.name}`)
				if (bfield.type !== field.type) diffs.push(`type:${bfield.type}->${field.type}`)
				if (bfield.rule !== field.rule) diffs.push(`rule:${bfield.rule}->${field.rule}`)
				if (bfield.repeated !== field.repeated) diffs.push(`repeated:${bfield.repeated}->${field.repeated}`)
				if (bfield.partOf !== field.partOf) diffs.push(`oneof:${bfield.partOf}->${field.partOf}`)
				if (diffs.length > 0) {
					changedFields.push({ message: m, tag, changes: diffs })
				}
			}
		}
		for (const [tag, field] of bf.fields.entries()) {
			if (!tf.fields.has(tag)) {
				removedFields.push({ message: m, tag, ...field })
			}
		}
	}

	for (const e of target.enums.keys()) {
		if (!base.enums.has(e)) addedEnums.push(e)
	}
	for (const e of base.enums.keys()) {
		if (!target.enums.has(e)) removedEnums.push(e)
	}
	for (const [e, bvals] of base.enums.entries()) {
		const tvals = target.enums.get(e)
		if (!tvals) continue
		const added = Object.entries(tvals).filter(([k, v]) => bvals[k] !== v)
		const removed = Object.entries(bvals).filter(([k, v]) => tvals[k] !== v)
		if (added.length || removed.length) {
			changedEnumValues.push({ enum: e, addedOrChanged: added, removedOrChanged: removed })
		}
	}

	return {
		addedMessagesCount: addedMessages.length,
		removedMessagesCount: removedMessages.length,
		addedFieldsCount: addedFields.length,
		removedFieldsCount: removedFields.length,
		changedFieldsCount: changedFields.length,
		addedEnumsCount: addedEnums.length,
		removedEnumsCount: removedEnums.length,
		changedEnumValuesCount: changedEnumValues.length,
		addedMessages: addedMessages.slice(0, 50),
		removedMessages: removedMessages.slice(0, 50),
		addedFields: addedFields.slice(0, 80),
		removedFields: removedFields.slice(0, 80),
		changedFields: changedFields.slice(0, 80),
		addedEnums: addedEnums.slice(0, 50),
		removedEnums: removedEnums.slice(0, 50),
		changedEnumValues: changedEnumValues.slice(0, 50),
	}
}

// Empirical check of protobufjs unknown-field preservation
function testUnknownFields() {
	const root = protobuf.parse('syntax = "proto3"; message M { string a = 1; }').root
	const M = root.lookupType('M')
	// Encode wire bytes with field 1 ("hi") and unknown field 99 (varint 42)
	const w = protobuf.Writer.create()
	w.uint32((1 << 3) | 2).string('hi')
	w.uint32((99 << 3) | 0).uint32(42)
	const wireWithUnknown = w.finish()
	const decoded = M.decode(wireWithUnknown)
	const reencoded = M.encode(decoded).finish()
	return {
		inputBytes: wireWithUnknown.length,
		reencodedBytes: reencoded.length,
		preservesUnknownFields: wireWithUnknown.length === reencoded.length && Buffer.compare(wireWithUnknown, reencoded) === 0,
	}
}

const u01Proto = path.join(repoRoot, 'WAProto/WAProto.proto')
const u01IndexJs = path.join(repoRoot, 'WAProto/index.js')
const u01IndexDts = path.join(repoRoot, 'WAProto/index.d.ts')

const SOURCES_BASE = path.join(researchRoot, 'sources')
const TARGETS = {
	F01: path.join(SOURCES_BASE, 'F01-raoltech-baileys/WAProto/WAProto.proto'),
	F04: path.join(SOURCES_BASE, 'F04-RikPrmna-Baileys/WAProto/WAProto.proto'),
	F06: path.join(SOURCES_BASE, 'F06-cielstave-npm/package/WAProto/WAProto.proto'),
	F08: path.join(SOURCES_BASE, 'F08-wppconnect-team-baileys/WAProto/WAProto.proto'),
}

const baseSchema = parseProto(u01Proto)
const out = {
	generated_at: new Date().toISOString(),
	canonical: {
		proto_path: 'WAProto/WAProto.proto',
		proto_sha256: sha256(u01Proto),
		index_js_sha256: sha256(u01IndexJs),
		index_dts_sha256: sha256(u01IndexDts),
		messageCount: baseSchema.messages.size,
		enumCount: baseSchema.enums.size,
	},
	unknownFieldBehavior: testUnknownFields(),
	diffs: {},
}

for (const [id, fp] of Object.entries(TARGETS)) {
	if (!fs.existsSync(fp)) {
		out.diffs[id] = { status: 'NO_PROTO_FILE' }
		continue
	}
	const targetHash = sha256(fp)
	if (targetHash === out.canonical.proto_sha256) {
		out.diffs[id] = { status: 'IDENTICAL_SHA256', sha256: targetHash }
		continue
	}
	const targetSchema = parseProto(fp)
	out.diffs[id] = {
		status: 'DIFF',
		sha256: targetHash,
		messageCount: targetSchema.messages.size,
		enumCount: targetSchema.enums.size,
		...diffSchemas(baseSchema, targetSchema),
	}
}

const outArg = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : null
if (outArg) {
	fs.writeFileSync(outArg, JSON.stringify(out, null, 2))
}
console.log(JSON.stringify({
	canonical: out.canonical,
	unknownFieldBehavior: out.unknownFieldBehavior,
	summary: Object.fromEntries(
		Object.entries(out.diffs).map(([k, v]) => [
			k,
			v.status === 'DIFF'
				? {
						status: v.status,
						addedMsgs: v.addedMessagesCount,
						removedMsgs: v.removedMessagesCount,
						addedFields: v.addedFieldsCount,
						removedFields: v.removedFieldsCount,
						changedFields: v.changedFieldsCount,
						addedEnums: v.addedEnumsCount,
						removedEnums: v.removedEnumsCount,
				  }
				: v,
		])
	),
}, null, 2))
