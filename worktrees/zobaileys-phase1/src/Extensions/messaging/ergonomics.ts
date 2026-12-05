import { isIP } from 'net'
import { proto } from '../../../WAProto/index.js'
import { generateWAMessageFromContent } from '../../Utils/messages'
import type { BinaryNode } from '../../WABinary'
import { ZoBaileysError } from '../diagnostics'
import { computeDeterministicWaveform } from '../media/fetcher'
import { isPrivateOrReservedIp } from '../media/ssrf'
import { type BuilderPolicyOptions, type BuiltMessageEnvelope, verifyProtoMessageRoundTrip } from './builders'

const ALLOWED_PIN_DURATIONS = new Set<number>([86400, 604800, 2592000])
const MAX_VOICE_NOTE_BYTES = 16 * 1024 * 1024
const MAX_RESPONSE_JSON_BYTES = 16 * 1024

export interface PinInChatInput {
	messageKey: proto.IMessageKey
	pin: boolean
	durationSeconds?: 86400 | 604800 | 2592000
	senderTimestampMs?: number
}

export interface FormattedRichTextInput {
	text: string
	mentions?: readonly string[]
	quoteKey?: proto.IMessageKey
	quotedText?: string
	isForwarded?: boolean
	forwardingScore?: number
	adReply?: {
		title: string
		body?: string
		sourceUrl?: string
		thumbnailUrl?: string
		renderLargerThumbnail?: boolean
	}
}

export interface ParsedInteractiveResponse {
	kind: 'native_flow' | 'buttons' | 'list' | 'template'
	selectedId: string
	displayText?: string
	flowName?: string
	params?: Record<string, unknown>
}

export interface VoiceNotePayload {
	audio: Buffer
	mimetype: string
	ptt: true
	waveform: Uint8Array
	seconds: number
}

function assertSafePublicHttpUrl(raw: string, field: string): string {
	let parsed: URL
	try {
		parsed = new URL(raw)
	} catch {
		throw new ZoBaileysError(`${field} must be a valid URL`, { reasonCode: 'ERR_VALIDATION', statusCode: 400 })
	}

	if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
		throw new ZoBaileysError(`${field} must use http or https protocol`, {
			reasonCode: 'ERR_VALIDATION',
			statusCode: 400
		})
	}

	const host = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase()
	if (!host || host === 'localhost' || host.endsWith('.local') || (isIP(host) !== 0 && isPrivateOrReservedIp(host))) {
		throw new ZoBaileysError(`${field} must not target localhost or private/reserved IP addresses`, {
			reasonCode: 'ERR_SSRF_BLOCKED',
			statusCode: 400
		})
	}

	return parsed.toString()
}

/**
 * Build a schema-validated Pin-in-Chat envelope (`pinInChatMessage` + `messageAddOnDurationInSecs`).
 */
export function buildPinInChatMessage(input: PinInChatInput, policy: BuilderPolicyOptions = {}): BuiltMessageEnvelope {
	const featureId = 'MSG-CORE-SEND-RECV'
	const duration = input.durationSeconds ?? 86400

	if (policy.registry && !policy.registry.isEnabled(featureId)) {
		if (policy.fallback === 'text') {
			const fallbackMsg: proto.IMessage = { conversation: input.pin ? 'Pinned message' : 'Unpinned message' }
			return {
				featureId,
				message: fallbackMsg,
				usedFallback: true,
				fallbackReason: `Feature ${featureId} disabled; applied text fallback`,
				encodedByteLength: verifyProtoMessageRoundTrip(fallbackMsg)
			}
		}

		policy.registry.assertEnabled(featureId)
	}

	if (!input.messageKey?.id || !input.messageKey?.remoteJid) {
		throw new ZoBaileysError('PinInChat requires valid messageKey with id and remoteJid', {
			reasonCode: 'ERR_VALIDATION',
			statusCode: 400
		})
	}

	if (!ALLOWED_PIN_DURATIONS.has(duration)) {
		throw new ZoBaileysError('PinInChat durationSeconds must be 86400 (24h), 604800 (7d), or 2592000 (30d)', {
			reasonCode: 'ERR_VALIDATION',
			statusCode: 400
		})
	}

	const message: proto.IMessage = {
		pinInChatMessage: {
			key: input.messageKey,
			type: input.pin
				? proto.Message.PinInChatMessage.Type.PIN_FOR_ALL
				: proto.Message.PinInChatMessage.Type.UNPIN_FOR_ALL,
			senderTimestampMs: input.senderTimestampMs ?? Date.now()
		},
		messageContextInfo: {
			messageAddOnDurationInSecs: input.pin ? duration : 0
		}
	}

	return {
		featureId,
		message,
		usedFallback: false,
		encodedByteLength: verifyProtoMessageRoundTrip(message)
	}
}

/**
 * Build an `extendedTextMessage` combining bounded text, mentions, quote context, forwarding badge,
 * and SSRF-validated external ad/link preview card.
 */
export function buildFormattedRichTextMessage(input: FormattedRichTextInput): BuiltMessageEnvelope {
	if (typeof input.text !== 'string' || input.text.trim().length === 0 || input.text.length > 4096) {
		throw new ZoBaileysError('text must be non-empty string <= 4096 chars', {
			reasonCode: 'ERR_VALIDATION',
			statusCode: 400
		})
	}

	const contextInfo: proto.IContextInfo = {}
	if (input.mentions && input.mentions.length > 0) {
		contextInfo.mentionedJid = [...input.mentions]
	}

	if (input.quoteKey?.id) {
		contextInfo.stanzaId = input.quoteKey.id
		if (input.quoteKey.participant) {
			contextInfo.participant = input.quoteKey.participant
		}

		contextInfo.quotedMessage = {
			conversation: input.quotedText ?? ''
		}
	}

	if (input.isForwarded) {
		contextInfo.isForwarded = true
		contextInfo.forwardingScore = Math.max(1, Math.min(999, Math.floor(input.forwardingScore ?? 1)))
	}

	if (input.adReply) {
		if (!input.adReply.title || input.adReply.title.trim().length === 0) {
			throw new ZoBaileysError('adReply.title must not be empty', { reasonCode: 'ERR_VALIDATION', statusCode: 400 })
		}

		contextInfo.externalAdReply = {
			title: input.adReply.title.slice(0, 128),
			...(input.adReply.body ? { body: input.adReply.body.slice(0, 256) } : {}),
			mediaType: proto.ContextInfo.ExternalAdReplyInfo.MediaType.NONE,
			...(input.adReply.sourceUrl
				? { sourceUrl: assertSafePublicHttpUrl(input.adReply.sourceUrl, 'adReply.sourceUrl') }
				: {}),
			...(input.adReply.thumbnailUrl
				? { thumbnailUrl: assertSafePublicHttpUrl(input.adReply.thumbnailUrl, 'adReply.thumbnailUrl') }
				: {}),
			...(input.adReply.renderLargerThumbnail !== undefined
				? { renderLargerThumbnail: Boolean(input.adReply.renderLargerThumbnail) }
				: {})
		}
	}

	const hasContext = Object.keys(contextInfo).length > 0
	const message: proto.IMessage = {
		extendedTextMessage: {
			text: input.text,
			...(hasContext ? { contextInfo } : {})
		}
	}

	return {
		featureId: 'MSG-CORE-SEND-RECV',
		message,
		usedFallback: false,
		encodedByteLength: verifyProtoMessageRoundTrip(message)
	}
}

/**
 * Wrap any non-empty inner WAProto.Message safely inside `viewOnceMessageV2` without double-wrapping.
 */
export function buildViewOnceEnvelope(innerMessage: proto.IMessage): BuiltMessageEnvelope {
	const populatedKeys = Object.entries(innerMessage ?? {}).filter(([, val]) => val !== undefined && val !== null)
	if (populatedKeys.length === 0) {
		throw new ZoBaileysError('buildViewOnceEnvelope requires a non-empty inner WAProto.Message', {
			reasonCode: 'ERR_VALIDATION',
			statusCode: 400
		})
	}

	if (innerMessage.viewOnceMessage || innerMessage.viewOnceMessageV2) {
		throw new ZoBaileysError('Inner message is already wrapped in a ViewOnce envelope', {
			reasonCode: 'ERR_VALIDATION',
			statusCode: 400
		})
	}

	const message: proto.IMessage = {
		viewOnceMessageV2: {
			message: innerMessage
		}
	}

	return {
		featureId: 'MSG-EPHEMERAL-VIEWONCE-INTEGRITY',
		message,
		usedFallback: false,
		encodedByteLength: verifyProtoMessageRoundTrip(message)
	}
}

function parseNativeFlowParamsJson(rawJson: unknown): {
	parsed?: Record<string, unknown>
	selectedId: string
} {
	if (typeof rawJson !== 'string' || Buffer.byteLength(rawJson, 'utf8') > MAX_RESPONSE_JSON_BYTES || !rawJson.trim()) {
		return { selectedId: '' }
	}

	try {
		const candidate = JSON.parse(rawJson) as unknown
		if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
			return { selectedId: '' }
		}

		const parsed = candidate as Record<string, unknown>
		const rawId = parsed.id ?? parsed.selectedId ?? parsed.flow_token
		return { parsed, selectedId: typeof rawId === 'string' ? rawId : '' }
	} catch {
		return { selectedId: '' }
	}
}

/**
 * Extract structured user selection from NativeFlow, legacy buttons, list, or template replies.
 */
export function parseInteractiveResponse(message: proto.IMessage | null | undefined): ParsedInteractiveResponse | null {
	if (!message || typeof message !== 'object') {
		return null
	}

	const nf = message.interactiveResponseMessage?.nativeFlowResponseMessage
	if (nf) {
		const { parsed, selectedId: jsonId } = parseNativeFlowParamsJson(nf.paramsJson)
		const selectedId = jsonId || (nf.name ?? '')
		if (!selectedId) {
			return null
		}

		return {
			kind: 'native_flow',
			selectedId,
			...(message.interactiveResponseMessage?.body?.text
				? { displayText: message.interactiveResponseMessage.body.text }
				: {}),
			...(nf.name ? { flowName: nf.name } : {}),
			...(parsed ? { params: parsed } : {})
		}
	}

	if (message.buttonsResponseMessage?.selectedButtonId) {
		return {
			kind: 'buttons',
			selectedId: message.buttonsResponseMessage.selectedButtonId,
			...(message.buttonsResponseMessage.selectedDisplayText
				? { displayText: message.buttonsResponseMessage.selectedDisplayText }
				: {})
		}
	}

	if (message.listResponseMessage?.singleSelectReply?.selectedRowId) {
		return {
			kind: 'list',
			selectedId: message.listResponseMessage.singleSelectReply.selectedRowId,
			...(message.listResponseMessage.title ? { displayText: message.listResponseMessage.title } : {})
		}
	}

	if (message.templateButtonReplyMessage?.selectedId) {
		return {
			kind: 'template',
			selectedId: message.templateButtonReplyMessage.selectedId,
			...(message.templateButtonReplyMessage.selectedDisplayText
				? { displayText: message.templateButtonReplyMessage.selectedDisplayText }
				: {})
		}
	}

	return null
}

/**
 * Build a Baileys PTT voice-note payload with deterministic 64-bar RMS waveform.
 */
export function buildVoiceNotePayload(
	audioBuffer: Uint8Array,
	options: { mimetype?: string; seconds?: number; bars?: number } = {}
): VoiceNotePayload {
	if (!(audioBuffer instanceof Uint8Array) || audioBuffer.byteLength === 0) {
		throw new ZoBaileysError('audioBuffer must be a non-empty Uint8Array', {
			reasonCode: 'ERR_VALIDATION',
			statusCode: 400
		})
	}

	if (audioBuffer.byteLength > MAX_VOICE_NOTE_BYTES) {
		throw new ZoBaileysError(`audioBuffer exceeds maximum size (${MAX_VOICE_NOTE_BYTES} bytes)`, {
			reasonCode: 'ERR_VALIDATION',
			statusCode: 400
		})
	}

	const waveform = computeDeterministicWaveform(audioBuffer, options.bars ?? 64)
	const seconds = options.seconds ?? Math.max(1, Math.round(audioBuffer.byteLength / 2000))

	return {
		audio: Buffer.from(audioBuffer),
		mimetype: options.mimetype ?? 'audio/ogg; codecs=opus',
		ptt: true,
		waveform,
		seconds
	}
}

/**
 * Convenience helper forwarding `BuiltMessageEnvelope` (including `additionalNodes` biz stanza)
 * via `sock.relayMessage` or falling back to text via `sock.sendMessage`.
 */
export async function sendBuiltEnvelope(
	sock: {
		user?: { id?: string }
		sendMessage: (jid: string, content: Record<string, unknown>) => Promise<{ key?: proto.IMessageKey } | undefined>
		relayMessage: (
			jid: string,
			message: proto.IMessage,
			options: { messageId?: string; additionalNodes?: BinaryNode[] }
		) => Promise<string>
	},
	jid: string,
	envelope: BuiltMessageEnvelope,
	options: { userJid?: string } = {}
): Promise<{ messageId: string | undefined; usedFallback: boolean; additionalNodesCount: number }> {
	if (envelope.usedFallback) {
		const sent = await sock.sendMessage(jid, { text: envelope.message.conversation ?? '' })
		return {
			messageId: sent?.key?.id ?? undefined,
			usedFallback: true,
			additionalNodesCount: 0
		}
	}

	const userJid = options.userJid ?? sock.user?.id ?? jid
	const waMsg = generateWAMessageFromContent(jid, envelope.message, { userJid })
	const additionalNodesCount = envelope.additionalNodes?.length ?? 0
	const relayId = await sock.relayMessage(jid, waMsg.message ?? envelope.message, {
		messageId: waMsg.key.id ?? undefined,
		...(additionalNodesCount > 0 ? { additionalNodes: envelope.additionalNodes } : {})
	})

	return {
		messageId: waMsg.key.id ?? relayId,
		usedFallback: false,
		additionalNodesCount
	}
}

export interface StickerPayload {
	sticker: Buffer
	mimetype: 'image/webp'
	isAnimated: boolean
}

export interface ViewOnceMediaInput {
	kind: 'image' | 'video' | 'audio'
	buffer: Buffer
	mimetype: string
	caption?: string
	ptt?: boolean
	seconds?: number
}

export interface AlbumItemInput {
	kind: 'image' | 'video'
	buffer: Buffer
	mimetype: string
	caption?: string
}

/**
 * Build a validated WebP sticker payload (checks RIFF/WEBP magic header and 1MB limit).
 */
export function buildStickerPayload(buffer: Buffer, options: { isAnimated?: boolean } = {}): StickerPayload {
	if (!Buffer.isBuffer(buffer) || buffer.byteLength < 12) {
		throw new ZoBaileysError('sticker buffer must be a valid WebP Buffer (>= 12 bytes)', {
			reasonCode: 'ERR_VALIDATION',
			statusCode: 400
		})
	}

	if (buffer.byteLength > 1_048_576) {
		throw new ZoBaileysError('sticker buffer exceeds 1MB limit', {
			reasonCode: 'ERR_VALIDATION',
			statusCode: 400
		})
	}

	if (buffer.subarray(0, 4).toString('ascii') !== 'RIFF' || buffer.subarray(8, 12).toString('ascii') !== 'WEBP') {
		throw new ZoBaileysError('sticker buffer must contain RIFF/WEBP header', {
			reasonCode: 'ERR_VALIDATION',
			statusCode: 400
		})
	}

	return {
		sticker: Buffer.from(buffer),
		mimetype: 'image/webp',
		isAnimated: Boolean(options.isAnimated)
	}
}

/**
 * Build a validated `viewOnce: true` media send payload for `sock.sendMessage`.
 */
export function buildViewOnceMediaPayload(input: ViewOnceMediaInput): Record<string, unknown> {
	if (
		!Buffer.isBuffer(input.buffer) ||
		input.buffer.byteLength === 0 ||
		input.buffer.byteLength > MAX_VOICE_NOTE_BYTES
	) {
		throw new ZoBaileysError(`viewOnce buffer must be 1..${MAX_VOICE_NOTE_BYTES} bytes`, {
			reasonCode: 'ERR_VALIDATION',
			statusCode: 400
		})
	}

	if (typeof input.mimetype !== 'string' || !input.mimetype.includes('/')) {
		throw new ZoBaileysError('viewOnce mimetype must be valid MIME type', {
			reasonCode: 'ERR_VALIDATION',
			statusCode: 400
		})
	}

	return {
		[input.kind]: Buffer.from(input.buffer),
		mimetype: input.mimetype,
		...(input.caption ? { caption: input.caption.slice(0, 1024) } : {}),
		...(input.kind === 'audio' && input.ptt ? { ptt: true } : {}),
		...(input.seconds !== undefined ? { seconds: input.seconds } : {}),
		viewOnce: true
	}
}

/**
 * Send a grouped media album (`albumMessage` parent + associated image/video children).
 */
export async function sendMediaAlbum(
	sock: {
		sendMessage: (jid: string, content: Record<string, unknown>) => Promise<{ key?: proto.IMessageKey } | undefined>
	},
	jid: string,
	items: readonly AlbumItemInput[]
): Promise<{
	parentKey: proto.IMessageKey
	childMessageIds: string[]
	expectedImageCount: number
	expectedVideoCount: number
}> {
	if (items.length < 2 || items.length > 10) {
		throw new ZoBaileysError('Album requires 2..10 media items', {
			reasonCode: 'ERR_VALIDATION',
			statusCode: 400
		})
	}

	let expectedImageCount = 0
	let expectedVideoCount = 0
	for (const item of items) {
		if (!Buffer.isBuffer(item.buffer) || item.buffer.byteLength === 0) {
			throw new ZoBaileysError('Every album item requires a non-empty Buffer', {
				reasonCode: 'ERR_VALIDATION',
				statusCode: 400
			})
		}

		if (item.kind === 'image') expectedImageCount += 1
		else expectedVideoCount += 1
	}

	const parentRes = await sock.sendMessage(jid, {
		album: { expectedImageCount, expectedVideoCount }
	})
	if (!parentRes?.key?.id) {
		throw new ZoBaileysError('Failed to obtain album parent message key', {
			reasonCode: 'ERR_PROTOCOL_INVALID',
			statusCode: 500
		})
	}

	const childMessageIds: string[] = []
	for (const item of items) {
		const sent = await sock.sendMessage(jid, {
			[item.kind]: Buffer.from(item.buffer),
			mimetype: item.mimetype,
			...(item.caption ? { caption: item.caption.slice(0, 1024) } : {}),
			albumParentKey: parentRes.key
		})
		if (sent?.key?.id) childMessageIds.push(sent.key.id)
	}

	return {
		parentKey: parentRes.key,
		childMessageIds,
		expectedImageCount,
		expectedVideoCount
	}
}
