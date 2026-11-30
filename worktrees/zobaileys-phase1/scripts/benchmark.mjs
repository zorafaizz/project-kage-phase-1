#!/usr/bin/env node
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { performance } from 'node:perf_hooks'
import { spawnSync } from 'node:child_process'
import {
	buildNativeFlowButtonsMessage,
	buildCarouselMessage,
	EventDeduplicator,
	generateWAMessageContent,
	proto
} from '../lib/index.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, '..')

function quantile(sorted, q) {
	const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(sorted.length * q)))
	return sorted[idx]
}

async function bench(name, warmup, iterations, fn) {
	for (let i = 0; i < warmup; i++) {
		await fn(i)
	}
	const heapBefore = process.memoryUsage().heapUsed
	const samplesMs = []
	for (let i = 0; i < iterations; i++) {
		const t0 = performance.now()
		await fn(i)
		samplesMs.push(performance.now() - t0)
	}
	const heapAfter = process.memoryUsage().heapUsed
	samplesMs.sort((a, b) => a - b)
	const totalMs = samplesMs.reduce((a, b) => a + b, 0)
	return {
		name,
		warmup,
		iterations,
		medianMs: Number(quantile(samplesMs, 0.5).toFixed(4)),
		p95Ms: Number(quantile(samplesMs, 0.95).toFixed(4)),
		opsPerSec: Math.round((iterations / totalMs) * 1000),
		heapDeltaKb: Number(((heapAfter - heapBefore) / 1024).toFixed(1))
	}
}

// Measure clean Node subprocess import time
const importSamples = []
for (let i = 0; i < 5; i++) {
	const t0 = performance.now()
	const res = spawnSync(process.execPath, ['-e', "import('./lib/index.js').then(() => process.exit(0))"], {
		cwd: repoRoot,
		stdio: 'pipe'
	})
	if (res.status !== 0) {
		throw new Error(`Cold import benchmark subprocess failed (status=${res.status}): ${res.stderr?.toString() || ''}`)
	}
	importSamples.push(performance.now() - t0)
}
importSamples.sort((a, b) => a - b)

const results = []
results.push(
	await bench('upstream.generateWAMessageContent(text)', 50, 500, async i => {
		await generateWAMessageContent(
			{ text: `Hello synthetic message ${i}` },
			{ upload: async () => ({ mediaUrl: '', directPath: '' }) }
		)
	})
)
results.push(
	await bench('zobaileys.buildNativeFlowButtonsMessage(3 btns + roundTrip)', 50, 500, i => {
		buildNativeFlowButtonsMessage({
			body: `Order ${i}`,
			buttons: [
				{ type: 'reply', id: `r_${i}`, displayText: 'Confirm' },
				{ type: 'url', displayText: 'View', url: 'https://example.org/item' },
				{ type: 'copy', displayText: 'Copy', copyCode: 'CODE123' }
			]
		})
	})
)
results.push(
	await bench('zobaileys.buildCarouselMessage(3 cards + roundTrip)', 30, 300, i => {
		buildCarouselMessage({
			body: `Catalog ${i}`,
			cards: [1, 2, 3].map(n => ({
				headerTitle: `Card ${n}`,
				body: `Item ${n}`,
				buttons: [{ type: 'reply', id: `c_${n}`, displayText: 'Select' }]
			}))
		})
	})
)

const sampleProto = proto.Message.encode({ conversation: 'Benchmark payload' }).finish()
results.push(
	await bench('WAProto.Message.encode+decode', 100, 2000, () => {
		const b = proto.Message.encode({ conversation: 'Benchmark payload' }).finish()
		proto.Message.decode(b)
	})
)

const dedup = new EventDeduplicator('bench-sess', { ttlMs: 60_000, maxEntries: 5000 })
results.push(
	await bench('EventDeduplicator.seenOrRecord', 200, 5000, i => {
		dedup.seenOrRecord('messages.upsert', `chat:${i % 2500}`)
	})
)

const summary = {
	generated_at: new Date().toISOString(),
	machine: {
		platform: `${os.platform()} ${os.release()} ${os.arch()}`,
		cpus: os.cpus().length,
		node: process.version
	},
	coldImportMedianMs: Number(quantile(importSamples, 0.5).toFixed(2)),
	coldImportP95Ms: Number(quantile(importSamples, 0.95).toFixed(2)),
	sampleProtoBytes: sampleProto.byteLength,
	benchmarks: results
}

console.log(JSON.stringify(summary, null, 2))
