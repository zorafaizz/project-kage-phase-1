import { Mutex } from 'async-mutex'
import * as crypto from 'crypto'
import { promises as fs } from 'fs'
import * as path from 'path'
import { proto } from '../../../WAProto/index.js'
import type { AuthenticationCreds, AuthenticationState, SignalDataSet, SignalDataTypeMap } from '../../Types'
import { BufferJSON, initAuthCreds } from '../../Utils'
import { ZoBaileysError } from '../diagnostics'

export interface StorageCryptoHook {
	encrypt(plaintext: Uint8Array): Promise<Uint8Array> | Uint8Array
	decrypt(ciphertext: Uint8Array): Promise<Uint8Array> | Uint8Array
}

export interface AuthStorageTransaction {
	getCreds(): Promise<AuthenticationCreds | null>
	setCreds(creds: AuthenticationCreds): Promise<void>
	getKeys<T extends keyof SignalDataTypeMap>(
		type: T,
		ids: readonly string[]
	): Promise<{ [id: string]: SignalDataTypeMap[T] }>
	setKeys(data: SignalDataSet): Promise<void>
	commit(): Promise<void>
	rollback(): Promise<void>
}

export interface AuthStorageAdapter {
	readonly adapterName: string
	readonly schemaVersion: number
	getCreds(): Promise<AuthenticationCreds | null>
	setCreds(creds: AuthenticationCreds): Promise<void>
	getKeys<T extends keyof SignalDataTypeMap>(
		type: T,
		ids: readonly string[]
	): Promise<{ [id: string]: SignalDataTypeMap[T] }>
	setKeys(data: SignalDataSet): Promise<void>
	beginTransaction(): Promise<AuthStorageTransaction>
	clear(): Promise<void>
}

/**
 * Caller-keyed AES-256-GCM encryption hook for storage backends.
 * Key lifecycle remains strictly caller-owned; keys are never logged or persisted.
 */
export function createAes256GcmStorageHook(key: Uint8Array): StorageCryptoHook {
	if (key.byteLength !== 32) {
		throw new ZoBaileysError('AES-256-GCM encryption hook requires a 32-byte key', {
			reasonCode: 'ERR_STORAGE_CRYPTO',
			statusCode: 400
		})
	}

	const keyCopy = Buffer.from(key)
	return {
		encrypt(plaintext: Uint8Array): Uint8Array {
			const iv = crypto.randomBytes(12)
			const cipher = crypto.createCipheriv('aes-256-gcm', keyCopy, iv)
			const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()])
			const tag = cipher.getAuthTag()
			return Buffer.concat([Buffer.from('ZBE1'), iv, tag, encrypted])
		},
		decrypt(ciphertext: Uint8Array): Uint8Array {
			const buf = Buffer.from(ciphertext)
			if (buf.byteLength < 4 + 12 + 16 || buf.subarray(0, 4).toString('ascii') !== 'ZBE1') {
				throw new ZoBaileysError('Invalid encrypted storage envelope', {
					reasonCode: 'ERR_STORAGE_CRYPTO',
					statusCode: 400
				})
			}

			const iv = buf.subarray(4, 16)
			const tag = buf.subarray(16, 32)
			const payload = buf.subarray(32)
			try {
				const decipher = crypto.createDecipheriv('aes-256-gcm', keyCopy, iv)
				decipher.setAuthTag(tag)
				return Buffer.concat([decipher.update(payload), decipher.final()])
			} catch (err) {
				throw new ZoBaileysError('Failed to decrypt storage payload', {
					reasonCode: 'ERR_STORAGE_CRYPTO',
					statusCode: 401,
					cause: err
				})
			}
		}
	}
}

function serializeValue(val: unknown): string {
	return JSON.stringify(val, BufferJSON.replacer)
}

function deserializeValue<T>(raw: string, type?: string): T {
	let parsed = JSON.parse(raw, BufferJSON.reviver) as T
	if (type === 'app-state-sync-key' && parsed) {
		parsed = proto.Message.AppStateSyncKeyData.create(parsed) as T
	}

	return parsed
}

/**
 * In-memory transactional AuthStorageAdapter with serialized mutations and full rollback.
 */
export class MemoryAuthAdapter implements AuthStorageAdapter {
	public readonly adapterName = 'memory'
	public readonly schemaVersion = 1
	private readonly mutex = new Mutex()
	private credsRaw: string | null = null
	private readonly keyMap = new Map<string, string>()

	async getCreds(): Promise<AuthenticationCreds | null> {
		return this.mutex.runExclusive(() => (this.credsRaw ? deserializeValue<AuthenticationCreds>(this.credsRaw) : null))
	}

	async setCreds(creds: AuthenticationCreds): Promise<void> {
		await this.mutex.runExclusive(() => {
			this.credsRaw = serializeValue(creds)
		})
	}

	async getKeys<T extends keyof SignalDataTypeMap>(
		type: T,
		ids: readonly string[]
	): Promise<{ [id: string]: SignalDataTypeMap[T] }> {
		return this.mutex.runExclusive(() => {
			const out: { [id: string]: SignalDataTypeMap[T] } = Object.create(null)
			for (const id of ids) {
				const raw = this.keyMap.get(`${type}:${id}`)
				if (raw !== undefined) {
					out[id] = deserializeValue<SignalDataTypeMap[T]>(raw, type)
				}
			}

			return out
		})
	}

	async setKeys(data: SignalDataSet): Promise<void> {
		await this.mutex.runExclusive(() => {
			for (const category of Object.keys(data) as Array<keyof SignalDataTypeMap>) {
				const bucket = data[category]
				if (!bucket) continue
				for (const id of Object.keys(bucket)) {
					const val = bucket[id]
					const mapKey = `${category}:${id}`
					if (val) {
						this.keyMap.set(mapKey, serializeValue(val))
					} else {
						this.keyMap.delete(mapKey)
					}
				}
			}
		})
	}

	async beginTransaction(): Promise<AuthStorageTransaction> {
		const release = await this.mutex.acquire()
		const stagedCreds = { set: false, value: this.credsRaw }
		const stagedKeys = new Map<string, string | null>()
		let finished = false

		return {
			getCreds: async () => {
				const raw = stagedCreds.set ? stagedCreds.value : this.credsRaw
				return raw ? deserializeValue<AuthenticationCreds>(raw) : null
			},
			setCreds: async creds => {
				if (finished) {
					throw new ZoBaileysError('Transaction already completed', { reasonCode: 'ERR_STORAGE_TX', statusCode: 409 })
				}

				stagedCreds.set = true
				stagedCreds.value = serializeValue(creds)
			},
			getKeys: async <T extends keyof SignalDataTypeMap>(type: T, ids: readonly string[]) => {
				const out: { [id: string]: SignalDataTypeMap[T] } = Object.create(null)
				for (const id of ids) {
					const mk = `${type}:${id}`
					const raw = stagedKeys.has(mk) ? stagedKeys.get(mk) : this.keyMap.get(mk)
					if (raw !== undefined && raw !== null) {
						out[id] = deserializeValue<SignalDataTypeMap[T]>(raw, type)
					}
				}

				return out
			},
			setKeys: async data => {
				if (finished) {
					throw new ZoBaileysError('Transaction already completed', { reasonCode: 'ERR_STORAGE_TX', statusCode: 409 })
				}

				for (const category of Object.keys(data) as Array<keyof SignalDataTypeMap>) {
					const bucket = data[category]
					if (!bucket) continue
					for (const id of Object.keys(bucket)) {
						const val = bucket[id]
						stagedKeys.set(`${category}:${id}`, val ? serializeValue(val) : null)
					}
				}
			},
			commit: async () => {
				if (finished) {
					throw new ZoBaileysError('Transaction already completed', { reasonCode: 'ERR_STORAGE_TX', statusCode: 409 })
				}

				try {
					if (stagedCreds.set) {
						this.credsRaw = stagedCreds.value
					}

					for (const [k, v] of stagedKeys.entries()) {
						if (v === null) {
							this.keyMap.delete(k)
						} else {
							this.keyMap.set(k, v)
						}
					}
				} finally {
					finished = true
					release()
				}
			},
			rollback: async () => {
				if (finished) {
					return
				}

				finished = true
				stagedKeys.clear()
				release()
			}
		}
	}

	async clear(): Promise<void> {
		await this.mutex.runExclusive(() => {
			this.credsRaw = null
			this.keyMap.clear()
		})
	}
}

export interface AtomicFileAuthOptions {
	cryptoHook?: StorageCryptoHook
	/** Optional fault-injection test hook invoked right before final atomic rename */
	beforeCommitRenameHook?: (targetPath: string) => Promise<void> | void
}

/**
 * Atomic, path-traversal-guarded, file-backed AuthStorageAdapter with 0o600 permissions
 * and rollback-safe staged transactions.
 */
export class AtomicFileAuthAdapter implements AuthStorageAdapter {
	public readonly adapterName = 'atomic-file'
	public readonly schemaVersion = 1
	private readonly rootDir: string
	private readonly mutex = new Mutex()
	private readonly cryptoHook?: StorageCryptoHook
	private readonly beforeCommitRenameHook?: (targetPath: string) => Promise<void> | void

	constructor(rootDir: string, options: AtomicFileAuthOptions = {}) {
		this.rootDir = path.resolve(rootDir)
		this.cryptoHook = options.cryptoHook
		this.beforeCommitRenameHook = options.beforeCommitRenameHook
	}

	private resolveSafeFile(name: string): string {
		if (!name || name.includes('\u0000') || name.includes('..') || path.isAbsolute(name)) {
			throw new ZoBaileysError(`Unsafe storage key path rejected: ${name}`, {
				reasonCode: 'ERR_STORAGE_PATH',
				statusCode: 400
			})
		}

		const safeName = `${name.replace(/\//g, '__').replace(/:/g, '-')}.json`
		const resolved = path.resolve(this.rootDir, safeName)
		if (path.dirname(resolved) !== this.rootDir) {
			throw new ZoBaileysError(`Path escapes storage directory: ${name}`, {
				reasonCode: 'ERR_STORAGE_PATH',
				statusCode: 400
			})
		}

		return resolved
	}

	private async ensureDir(): Promise<void> {
		await fs.mkdir(this.rootDir, { recursive: true, mode: 0o700 })
		const stat = await fs.lstat(this.rootDir)
		if (stat.isSymbolicLink() || !stat.isDirectory()) {
			throw new ZoBaileysError('Storage root must be a real directory, not a symlink', {
				reasonCode: 'ERR_STORAGE_PATH',
				statusCode: 400
			})
		}
	}

	private async readPayload(filePath: string): Promise<string | null> {
		try {
			const bytes = await fs.readFile(filePath)
			const plain = this.cryptoHook ? await this.cryptoHook.decrypt(bytes) : bytes
			return Buffer.from(plain).toString('utf8')
		} catch (err) {
			if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
				return null
			}

			throw err
		}
	}

	private async atomicWrite(filePath: string, content: string): Promise<void> {
		await this.ensureDir()
		const raw = Buffer.from(content, 'utf8')
		const encoded = this.cryptoHook ? Buffer.from(await this.cryptoHook.encrypt(raw)) : raw
		const tmpPath = `${filePath}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`
		let handle: fs.FileHandle | undefined
		try {
			handle = await fs.open(tmpPath, 'wx', 0o600)
			await handle.writeFile(encoded)
			await handle.sync()
			await handle.close()
			handle = undefined
			await this.beforeCommitRenameHook?.(filePath)
			await fs.rename(tmpPath, filePath)
		} catch (err) {
			if (handle) {
				await handle.close().catch(() => {})
			}

			await fs.unlink(tmpPath).catch(() => {})
			throw err
		}
	}

	private async removeFile(filePath: string): Promise<void> {
		await this.beforeCommitRenameHook?.(filePath)
		await fs.unlink(filePath).catch(err => {
			if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
				throw err
			}
		})
	}

	async getCreds(): Promise<AuthenticationCreds | null> {
		return this.mutex.runExclusive(async () => {
			const raw = await this.readPayload(this.resolveSafeFile('creds'))
			return raw ? deserializeValue<AuthenticationCreds>(raw) : null
		})
	}

	async setCreds(creds: AuthenticationCreds): Promise<void> {
		await this.mutex.runExclusive(async () => {
			await this.atomicWrite(this.resolveSafeFile('creds'), serializeValue(creds))
		})
	}

	async getKeys<T extends keyof SignalDataTypeMap>(
		type: T,
		ids: readonly string[]
	): Promise<{ [id: string]: SignalDataTypeMap[T] }> {
		return this.mutex.runExclusive(async () => {
			const out: { [id: string]: SignalDataTypeMap[T] } = Object.create(null)
			for (const id of ids) {
				const raw = await this.readPayload(this.resolveSafeFile(`${type}-${id}`))
				if (raw !== null) {
					out[id] = deserializeValue<SignalDataTypeMap[T]>(raw, type)
				}
			}

			return out
		})
	}

	async setKeys(data: SignalDataSet): Promise<void> {
		await this.mutex.runExclusive(async () => {
			for (const category of Object.keys(data) as Array<keyof SignalDataTypeMap>) {
				const bucket = data[category]
				if (!bucket) continue
				for (const id of Object.keys(bucket)) {
					const fp = this.resolveSafeFile(`${category}-${id}`)
					const val = bucket[id]
					if (val) {
						await this.atomicWrite(fp, serializeValue(val))
					} else {
						await this.removeFile(fp)
					}
				}
			}
		})
	}

	async beginTransaction(): Promise<AuthStorageTransaction> {
		const release = await this.mutex.acquire()
		const staged = new Map<string, string | null>()
		let finished = false

		const assertOpen = () => {
			if (finished) {
				throw new ZoBaileysError('Transaction already completed', { reasonCode: 'ERR_STORAGE_TX', statusCode: 409 })
			}
		}

		return {
			getCreds: async () => {
				const fp = this.resolveSafeFile('creds')
				const raw = staged.has(fp) ? staged.get(fp)! : await this.readPayload(fp)
				return raw ? deserializeValue<AuthenticationCreds>(raw) : null
			},
			setCreds: async creds => {
				assertOpen()
				staged.set(this.resolveSafeFile('creds'), serializeValue(creds))
			},
			getKeys: async <T extends keyof SignalDataTypeMap>(type: T, ids: readonly string[]) => {
				const out: { [id: string]: SignalDataTypeMap[T] } = Object.create(null)
				for (const id of ids) {
					const fp = this.resolveSafeFile(`${type}-${id}`)
					const raw = staged.has(fp) ? staged.get(fp)! : await this.readPayload(fp)
					if (raw !== null) {
						out[id] = deserializeValue<SignalDataTypeMap[T]>(raw, type)
					}
				}

				return out
			},
			setKeys: async data => {
				assertOpen()
				for (const category of Object.keys(data) as Array<keyof SignalDataTypeMap>) {
					const bucket = data[category]
					if (!bucket) continue
					for (const id of Object.keys(bucket)) {
						const fp = this.resolveSafeFile(`${category}-${id}`)
						const val = bucket[id]
						staged.set(fp, val ? serializeValue(val) : null)
					}
				}
			},
			commit: async () => {
				assertOpen()
				// Capture previous snapshots for rollback if an error occurs mid-commit
				const backups = new Map<string, Buffer | null>()
				try {
					for (const fp of staged.keys()) {
						try {
							backups.set(fp, await fs.readFile(fp))
						} catch (err) {
							if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
								backups.set(fp, null)
							} else {
								throw err
							}
						}
					}

					for (const [fp, content] of staged.entries()) {
						if (content === null) {
							await this.removeFile(fp)
						} else {
							await this.atomicWrite(fp, content)
						}
					}
				} catch (commitErr) {
					// Best-effort rollback of already-written files in this transaction
					for (const [fp, prev] of backups.entries()) {
						if (prev === null) {
							await fs.unlink(fp).catch(() => {})
						} else {
							const tmpRollback = `${fp}.${process.pid}.rb.tmp`
							await fs.writeFile(tmpRollback, prev, { mode: 0o600 }).catch(() => {})
							await fs.rename(tmpRollback, fp).catch(() => {})
						}
					}

					throw new ZoBaileysError('Atomic file storage transaction commit failed and rolled back', {
						reasonCode: 'ERR_STORAGE_TX',
						statusCode: 500,
						cause: commitErr
					})
				} finally {
					finished = true
					staged.clear()
					release()
				}
			},
			rollback: async () => {
				if (finished) return
				finished = true
				staged.clear()
				release()
			}
		}
	}

	async clear(): Promise<void> {
		await this.mutex.runExclusive(async () => {
			await fs.rm(this.rootDir, { recursive: true, force: true })
		})
	}
}

/**
 * Bridge an AuthStorageAdapter to Baileys's standard `{ state, saveCreds }` contract.
 */
export async function toBaileysAuthState(adapter: AuthStorageAdapter): Promise<{
	state: AuthenticationState
	saveCreds: () => Promise<void>
}> {
	const creds = (await adapter.getCreds()) ?? initAuthCreds()
	return {
		state: {
			creds,
			keys: {
				get: (type, ids) => adapter.getKeys(type, ids),
				set: data => adapter.setKeys(data)
			}
		},
		saveCreds: () => adapter.setCreds(creds)
	}
}
