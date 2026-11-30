#!/usr/bin/env node
import fs from 'node:fs'
import { proto } from '../WAProto/index.js'

const SENSITIVE_KEYS = new Set([
	'mediaKey',
	'fileEncSha256',
	'fileSha256',
	'ephemeralSharedSecret',
	'messageSecret',
	'encKey',
	'macKey',
	'noiseKey',
	'signedIdentityKey',
	'signedPreKey',
])

export function redactProtoObject(value) {
	if (value === null || value === undefined) return value
	if (value instanceof Uint8Array || Buffer.isBuffer(value)) {
		return `<Uint8Array length=${value.length}>`
	}
	if (Array.isArray(value)) {
		return value.map(redactProtoObject)
	}
	if (typeof value === 'object') {
		const out = {}
		for (const [k, v] of Object.entries(value)) {
			if (SENSITIVE_KEYS.has(k)) {
				out[k] = '<REDACTED>'
			} else {
				out[k] = redactProtoObject(v)
			}
		}
		return out
	}
	return value
}

export function inspectMessagePayload(bytesOrBase64) {
	const buf = typeof bytesOrBase64 === 'string' ? Buffer.from(bytesOrBase64, 'base64') : Buffer.from(bytesOrBase64)
	if (buf.length > 2 * 1024 * 1024) {
		throw new Error(`Payload exceeds bounded inspection limit (2 MiB): ${buf.length}`)
	}
	const decoded = proto.Message.decode(buf)
	const obj = proto.Message.toObject(decoded, { longs: String, enums: String, defaults: false })
	return redactProtoObject(obj)
}

if (import.meta.url === `file://${process.argv[1]}`) {
	const arg = process.argv[2]
	if (!arg) {
		console.log('Usage: node scripts/proto-inspect.mjs <base64-or-file>')
		process.exit(0)
	}
	const data = fs.existsSync(arg) ? fs.readFileSync(arg) : arg
	console.log(JSON.stringify(inspectMessagePayload(data), null, 2))
}
