import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  KageLabDb,
  KageLabWebServer,
  WebAuthManager,
  compareProtoInspections,
  inspectProtoMessage,
  loadZpilWireScanner,
  sanitizeEvidencePayload,
  seedFeaturesFromPhase0Registry,
  type EngineProtoObservation,
  type LiveWorkerAdapter,
  type LiveWorkerAlias,
  type LiveWorkerHandle
} from '../../src/index.js';

const tmpDirs: string[] = [];
const activeServers: KageLabWebServer[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kagelab-livelab-'));
  tmpDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (activeServers.length > 0) {
    const srv = activeServers.pop();
    if (srv) await srv.stop().catch(() => {});
  }
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop();
    if (dir) await fs.rm(dir, { recursive: true, force: true });
  }
});

class FakeLiveBus {
  public readonly adapters = new Map<LiveWorkerAlias, FakeLiveWorkerAdapter>();
  public readonly createdGroups: Array<{ id: string; subject: string; participants: string[] }> = [];
  public readonly markReadCalls: Array<{ alias: LiveWorkerAlias; msgId: string }> = [];
  public readonly presenceCalls: Array<{ alias: LiveWorkerAlias; type: string; toJid: string }> = [];
  public readonly performedRequests: Array<{ alias: LiveWorkerAlias; request: Record<string, unknown> }> = [];
  private seq = 0;

  public nextId(prefix = 'WA_MSG'): string {
    this.seq += 1;
    return `${prefix}_${this.seq}`;
  }

  public fanoutGroupOrDirect(params: {
    from: LiveWorkerAlias;
    toJid: string;
    messageId: string;
    messageObj: Record<string, unknown>;
  }): void {
    setTimeout(() => {
      for (const [alias, targetAdapter] of this.adapters.entries()) {
        if (!targetAdapter.connected) continue;
        targetAdapter.emitRaw(
          {
            key: {
              id: params.messageId,
              remoteJid: params.toJid,
              fromMe: alias === params.from,
              participant: `${params.from}@s.whatsapp.net`
            },
            message: params.messageObj
          },
          'notify'
        );
      }

      const sender = this.adapters.get(params.from);
      sender?.emitAck(params.messageId, 'delivered');
    }, 10);
  }
}

class FakeLiveWorkerAdapter implements LiveWorkerAdapter {
  public connected = false;
  public readonly subs = new Set<(ev: { kind: string; messageId?: string; ackStatus?: string; chatJidRedacted?: string; metadata: Record<string, unknown> }) => void>();
  public readonly raws = new Set<(msg: { key?: { id?: string | null; remoteJid?: string | null; fromMe?: boolean | null; participant?: string | null }; message?: Record<string, unknown> | null }, upsertType: string) => void>();

  constructor(
    private readonly alias: LiveWorkerAlias,
    private readonly selfJid: string,
    private readonly bus: FakeLiveBus
  ) {}

  async start(): Promise<void> {
    this.connected = true;
    this.bus.adapters.set(this.alias, this);
  }

  async stop(): Promise<void> {
    this.connected = false;
    this.bus.adapters.delete(this.alias);
  }

  subscribe(cb: (ev: { kind: string; messageId?: string; ackStatus?: string; chatJidRedacted?: string; metadata: Record<string, unknown> }) => void): () => void {
    this.subs.add(cb);
    return () => this.subs.delete(cb);
  }

  onRawMessage(cb: (msg: { key?: { id?: string | null; remoteJid?: string | null; fromMe?: boolean | null; participant?: string | null }; message?: Record<string, unknown> | null }, upsertType: string) => void): () => void {
    this.raws.add(cb);
    return () => this.raws.delete(cb);
  }

  emitRaw(msg: { key?: { id?: string | null; remoteJid?: string | null; fromMe?: boolean | null; participant?: string | null }; message?: Record<string, unknown> | null }, upsertType: string): void {
    for (const cb of this.raws) cb(msg, upsertType);
  }

  emitAck(messageId: string, ackStatus: 'server_ack' | 'delivered' | 'read'): void {
    for (const cb of this.subs) {
      cb({ kind: 'message.ack', messageId, ackStatus, metadata: { synthetic: true } });
    }
  }

  getSelfIdentity(): { jid: string | null; lid: string | null } {
    return { jid: this.selfJid, lid: `${this.alias}@lid` };
  }

  async listParticipatingGroups() {
    return [
      {
        id: '120363888777666@g.us',
        subject: 'Owner Existing Lab Group',
        participantCount: 4,
        participantJids: [
          '628000000001@s.whatsapp.net',
          '628000000002@s.whatsapp.net',
          '628000000003@s.whatsapp.net',
          '628000000004@s.whatsapp.net'
        ]
      }
    ];
  }

  async createTestGroup(subject: string, participantJids: string[]) {
    const id = `120363999000${this.bus.createdGroups.length + 1}@g.us`;
    const grp = { id, subject, participants: [this.selfJid, ...participantJids] };
    this.bus.createdGroups.push(grp);
    return { id, subject, participantCount: grp.participants.length };
  }

  async markRead(key: { id?: string | null; remoteJid?: string | null; participant?: string | null }): Promise<void> {
    if (key.id) {
      this.bus.markReadCalls.push({ alias: this.alias, msgId: key.id });
      const targetSender = key.participant?.startsWith('wa-') ? (key.participant.slice(0, 5) as LiveWorkerAlias) : undefined;
      if (targetSender) {
        this.bus.adapters.get(targetSender)?.emitAck(key.id, 'read');
      }
    }
  }

  async sendPresence(type: 'composing' | 'paused' | 'available', toJid: string): Promise<void> {
    this.bus.presenceCalls.push({ alias: this.alias, type, toJid });
  }

  async perform(request: Record<string, unknown>): Promise<Awaited<ReturnType<LiveWorkerAdapter['perform']>>> {
    this.bus.performedRequests.push({ alias: this.alias, request });
    const kind = String(request.kind);
    const to = String(request.to ?? '');
    if (kind === 'health.ping') {
      return {
        status: 'accepted',
        stage: 'server_ack',
        featureId: 'TRN-WS-CORE',
        latencyMs: 5,
        evidence: { connected: true }
      };
    }
    if (kind === 'group.metadata') {
      return {
        status: 'accepted',
        stage: 'server_ack',
        featureId: 'GRP-METADATA-READ',
        latencyMs: 12,
        evidence: { groupSubject: 'KAGE Lab Protobuf Test', participantCount: 4 }
      };
    }

    const msgId = this.bus.nextId(this.alias.toUpperCase());
    let messageObj: Record<string, unknown> = { conversation: 'synthetic' };
    if (kind === 'send.text' && request.quoteId) {
      messageObj = { extendedTextMessage: { text: String(request.text ?? ''), contextInfo: { stanzaId: String(request.quoteId) } } };
    } else if (kind === 'send.poll') {
      messageObj = { pollCreationMessageV3: { name: 'Vote', options: [{ optionName: 'A' }, { optionName: 'B' }] } };
    } else if (kind === 'send.native_flow') {
      messageObj = {
        viewOnceMessage: {
          message: {
            interactiveMessage: {
              body: { text: 'Pick' },
              nativeFlowMessage: { buttons: [{ name: 'quick_reply', buttonParamsJson: '{}' }] }
            }
          }
        }
      };
    } else if (kind === 'send.reaction') {
      messageObj = { reactionMessage: { text: String(request.emoji ?? '🧪'), key: { id: String(request.targetMessageId ?? '') } } };
    } else if (kind === 'send.location') {
      messageObj = { locationMessage: { degreesLatitude: Number(request.latitude ?? 0), degreesLongitude: Number(request.longitude ?? 0) } };
    } else if (kind === 'send.contact') {
      messageObj = { contactMessage: { displayName: String(request.displayName ?? 'Bot') } };
    } else if (kind === 'send.event') {
      messageObj = { eventMessage: { name: String(request.name ?? 'Event'), startTime: Number(request.startTimeSec ?? 1800000000) } };
    } else if (kind === 'send.keep_in_chat') {
      messageObj = { keepInChatMessage: { keepType: 1, key: { id: String(request.targetMessageId ?? '') } } };
    } else if (kind === 'send.carousel') {
      messageObj = { interactiveMessage: { carouselMessage: { cards: [{ body: { text: 'c1' } }] } } };
    } else if (kind === 'send.ai_rich') {
      messageObj = { richResponseMessage: { messageType: 1, submessages: [{ messageText: 'AI' }] } };
    } else if (kind === 'send.order') {
      messageObj = { orderMessage: { orderId: 'ORD-1', itemCount: 2 } };
    } else if (kind === 'send.media') {
      messageObj = request.mediaKind === 'image' ? { imageMessage: { mimetype: 'image/png' } } : { documentMessage: { fileName: 'a.txt' } };
    } else if (kind === 'send.pin_in_chat') {
      messageObj = { pinInChatMessage: { type: 1, key: { id: String(request.targetMessageId ?? '') } } };
    } else if (kind === 'send.rich_card') {
      messageObj = { extendedTextMessage: { text: String(request.text ?? ''), contextInfo: { externalAdReply: { title: String(request.title ?? '') } } } };
    } else if (kind === 'send.voice_note') {
      messageObj = { audioMessage: { mimetype: 'audio/ogg; codecs=opus', ptt: true, seconds: Number(request.seconds ?? 2) } };
    } else if (kind === 'send.sticker') {
      messageObj = { stickerMessage: { mimetype: 'image/webp' } };
    } else if (kind === 'send.view_once') {
      messageObj = { viewOnceMessage: { message: { imageMessage: { mimetype: 'image/png' } } } };
    } else if (kind === 'send.album') {
      messageObj = { albumMessage: { expectedImageCount: 2 } };
    } else if (kind === 'send.edit' || kind === 'send.delete') {
      messageObj = { protocolMessage: { type: kind === 'send.edit' ? 14 : 0, key: { id: String(request.targetMessageId ?? '') } } };
    }

    this.bus.fanoutGroupOrDirect({ from: this.alias, toJid: to, messageId: msgId, messageObj });

    return {
      status: 'accepted',
      stage: 'server_ack',
      usedFallback: false,
      featureId: kind,
      messageId: msgId,
      latencyMs: 14,
      evidence: { targetRedacted: 'group', dispatched: true }
    };
  }
}

function makeFakeProtoCodec() {
  return {
    encode(msg: Record<string, unknown>) {
      const json = Buffer.from(JSON.stringify(msg), 'utf8');
      // Minimal valid protobuf varint+length-delimited frame under field 1 (conversation) or field 2 (extended/structured)
      const tag = msg.conversation ? (1 << 3) | 2 : (2 << 3) | 2;
      const len = json.byteLength & 0x7f;
      const sliced = json.subarray(0, len);
      const out = new Uint8Array(2 + sliced.byteLength);
      out[0] = tag;
      out[1] = sliced.byteLength;
      out.set(sliced, 2);
      return { finish: () => out };
    }
  };
}

describe('Live Multi-Account Lab, Shared Group, and ZPIL Protobuf Inspector', () => {
  it('inspects WAProto structure with ZPIL scanner, detects unknown wire fields, compares engines, and leaks zero forbidden keys', async () => {
    const scanFn = await loadZpilWireScanner();

    // Synthesize wire bytes with field #1 (length-delimited) AND unknown field #99 (LEB128 tag 792 = 0x98 0x06, varint 42)
    const rawWire = new Uint8Array([
      (1 << 3) | 2, 0x02, 0x68, 0x69, // field 1 string "hi"
      0x98, 0x06, 42 // field 99 varint 42 (unknown)
    ]);
    const fakeCodec = {
      encode(msg: Record<string, unknown>) {
        if (msg.conversation) {
          return { finish: () => new Uint8Array([(1 << 3) | 2, 0x02, 0x68, 0x69]) };
        }
        return { finish: () => new Uint8Array([(2 << 3) | 2, 0x02, 0x61, 0x62]) };
      },
      decode() {
        return { conversation: 'hi' };
      }
    };

    const summary = inspectProtoMessage({
      messageObj: { conversation: 'hi', extendedTextMessage: { contextInfo: { stanzaId: 'q1' } } },
      rawWireBytes: rawWire,
      engineProtoMessage: fakeCodec,
      scanRawWireFieldsFn: scanFn
    });

    expect(summary.primaryType).toBe('conversation');
    expect(summary.wireFieldNumbers).toEqual([1, 99]);
    expect(summary.unknownFieldNumbers).toEqual([99]);
    expect(summary.hasContextInfo).toBe(true);
    expect(summary.hasQuotedStanza).toBe(true);

    // Ensure sanitizer never has to redact structural summary keys
    const sanitized = sanitizeEvidencePayload(summary);
    expect(sanitized.redactedCount).toBe(0);

    const obsA: EngineProtoObservation = { alias: 'wa-01', engineRole: 'candidate', detectedAt: '2026-12-05T00:00:00Z', inspection: summary };
    const obsB: EngineProtoObservation = { alias: 'wa-02', engineRole: 'stable', detectedAt: '2026-12-05T00:00:00Z', inspection: summary };
    expect(compareProtoInspections([obsA, obsB]).parity).toBe('MATCH');

    const diffSummary = { ...summary, encodedBytes: summary.encodedBytes + 4, wireSha256Prefix: 'deadbeef00001111' };
    const diffRes = compareProtoInspections([obsA, { alias: 'wa-03', engineRole: 'upstream', detectedAt: '2026-12-05T00:00:00Z', inspection: diffSummary }]);
    expect(diffRes.parity).toBe('DIFF');
    expect(diffRes.differences.some((d) => d.includes('encodedBytes'))).toBe(true);
  });

  it('orchestrates 3 connected live engines, closed lab group creation/discovery, mutual detection, and observer manual review offline', async () => {
    const dir = await makeTempDir();
    const auth = new WebAuthManager(dir);
    auth.initAuth({ password: 'synthetic-test-passphrase-1234' });

    // Seed resumable dummy creds.json files for wa-01..wa-03
    for (const alias of ['wa-01', 'wa-02', 'wa-03'] as const) {
      const sDir = path.join(dir, 'sessions', alias);
      await fs.mkdir(sDir, { recursive: true });
      await fs.writeFile(
        path.join(sDir, 'creds.json'),
        JSON.stringify({
          registered: true,
          me: { id: `62800000000${alias.slice(-1)}:1@s.whatsapp.net` },
          account: { details: 'mock-account' }
        })
      );
    }

    const bus = new FakeLiveBus();
    const jidMap: Record<LiveWorkerAlias, string> = {
      'wa-01': '628000000001:5@s.whatsapp.net',
      'wa-02': '628000000002:7@s.whatsapp.net',
      'wa-03': '628000000003:9@s.whatsapp.net'
    };

    const srv = new KageLabWebServer({
      stateDir: dir,
      host: '127.0.0.1',
      port: 0,
      correlationWaitMs: 300,
      compareSpacingMs: 0,
      liveAdapterFactory: async (params): Promise<LiveWorkerHandle> => ({
        adapter: new FakeLiveWorkerAdapter(params.alias, jidMap[params.alias], bus),
        engineProtoMessage: makeFakeProtoCodec(),
        parseInteractiveResponse: (msg: unknown) => {
          const rec = (msg ?? {}) as Record<string, unknown>;
          const resp = rec.interactiveResponseMessage as { nativeFlowResponseMessage?: { paramsJson?: string } } | undefined;
          if (!resp?.nativeFlowResponseMessage) return null;
          return { kind: 'native_flow', selectedId: 'row-1', paramsJson: resp.nativeFlowResponseMessage.paramsJson };
        },
        version: params.version,
        tarballSha256: params.tarballSha256
      })
    });
    activeServers.push(srv);
    const { url } = await srv.start();

    const loginRes = await fetch(`${url}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Kage-CSRF': '1' },
      body: JSON.stringify({ password: 'synthetic-test-passphrase-1234' })
    });
    expect(loginRes.status).toBe(200);
    const cookie = loginRes.headers.get('set-cookie')!.split(';')[0]!;
    const headers = { 'Content-Type': 'application/json', 'X-Kage-CSRF': '1', cookie };

    // 1. Fail-closed while manifest is disabled
    const blockedStart = await fetch(`${url}/api/live/workers/start`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ alias: 'all' })
    });
    expect(blockedStart.status).toBe(403);

    // 2. Enable bounded 4-hour live_approved manifest
    const approveRes = await fetch(`${url}/api/live/approval`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ action: 'enable_4h' })
    });
    expect(approveRes.status).toBe(200);

    // 3. Start all 3 live workers simultaneously
    const startRes = await fetch(`${url}/api/live/workers/start`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ alias: 'all' })
    });
    expect(startRes.status).toBe(200);
    const startJson = (await startRes.json()) as { results: Array<{ ok: boolean; alias: string }> };
    expect(startJson.results.every((r) => r.ok)).toBe(true);

    // 4. Save wa-04 observer digits & create closed lab group (only wa-01..wa-04)
    const obsRes = await fetch(`${url}/api/live/targets/observer`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ phoneDigits: '628000000004' })
    });
    expect(obsRes.status).toBe(200);

    const createGrp = await fetch(`${url}/api/live/groups/create`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ subject: 'KAGE Auto Lab Group', includeObserver: true })
    });
    expect(createGrp.status).toBe(200);
    expect(bus.createdGroups).toHaveLength(1);
    expect(bus.createdGroups[0]!.participants).toEqual([
      '628000000001:5@s.whatsapp.net',
      '628000000002@s.whatsapp.net',
      '628000000003@s.whatsapp.net',
      '628000000004@s.whatsapp.net'
    ]);

    // Also test group scan & selection of existing group
    const scanRes = await fetch(`${url}/api/live/groups`, { headers: { cookie } });
    expect(scanRes.status).toBe(200);
    const scanJson = (await scanRes.json()) as { groups: Array<{ groupJid: string; labMemberOverlapCount: number }> };
    expect(scanJson.groups[0]?.labMemberOverlapCount).toBe(4);

    // 5. Execute MSG-TEXT-001 from wa-01 -> test-group-01 & verify mutual detection + proto inspection + markRead
    const execText = await fetch(`${url}/api/live/execute`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ scenarioId: 'MSG-TEXT-001', from: 'wa-01', to: 'test-group-01', sendPresenceFirst: true })
    });
    expect(execText.status).toBe(200);
    const execJson = (await execText.json()) as {
      run: {
        status: string;
        correlation: {
          messageId: string;
          observations: EngineProtoObservation[];
          diff: { parity: string };
          acks: Array<{ alias: string; status: string }>;
        };
      };
    };
    expect(execJson.run.status).toBe('SUCCEEDED');
    expect(execJson.run.correlation.observations.length).toBeGreaterThanOrEqual(3);
    expect(execJson.run.correlation.diff.parity).toBe('MATCH');
    expect(bus.markReadCalls.some((c) => c.alias === 'wa-02')).toBe(true);
    expect(bus.presenceCalls.some((c) => c.type === 'composing')).toBe(true);

    // 6. Verify 10s per-account cooldown enforcement on immediate back-to-back wa-01 send
    const cooldownBlocked = await fetch(`${url}/api/live/execute`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ scenarioId: 'MSG-QUOTE-001', from: 'wa-01', to: 'test-group-01' })
    });
    expect(cooldownBlocked.status).toBe(403);
    const cdJson = (await cooldownBlocked.json()) as { error?: string };
    expect(cdJson.error).toContain('rate-cooldown-active');

    // Sibling accounts (wa-02, wa-03) have independent cooldowns & can quote/react right away
    const quoteFrom02 = await fetch(`${url}/api/live/execute`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ scenarioId: 'MSG-QUOTE-001', from: 'wa-02', to: 'test-group-01' })
    });
    expect(quoteFrom02.status).toBe(200);
    const quoteReq = [...bus.performedRequests].reverse().find((r) => r.alias === 'wa-02' && r.request.kind === 'send.text' && r.request.quoteId);
    expect(quoteReq?.request.quoteParticipant).toBe('628000000001@s.whatsapp.net');
    expect(typeof quoteReq?.request.quoteText).toBe('string');

    const reactFrom03 = await fetch(`${url}/api/live/execute`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ scenarioId: 'MSG-REACT-001', from: 'wa-03', to: 'test-group-01' })
    });
    expect(reactFrom03.status).toBe(200);

    // Backdate cooldown timestamps cleanly in test SQLite between wa-01 scenarios without sleeping 10s each
    const resetCooldown = () => {
      const tmpDb = new DatabaseSync(path.join(dir, 'kagelab.sqlite'));
      tmpDb
        .prepare("UPDATE budget_counters SET updated_at = '2026-01-01T00:00:00.000Z' WHERE scope_key LIKE 'cooldown:%'")
        .run();
      tmpDb.close();
    };

    for (const [sc, fromAlias] of [
      ['MSG-EDIT-001', 'wa-01'],
      ['MSG-KEEP-001', 'wa-01'],
      ['MSG-PIN-001', 'wa-01'],
      ['MSG-RICH-CARD-001', 'wa-01'],
      ['MED-PTT-001', 'wa-02'],
      ['MED-STICKER-001', 'wa-02'],
      ['MED-VIEWONCE-001', 'wa-02'],
      ['MED-ALBUM-001', 'wa-01'],
      ['RICH-CTA-CALL-001', 'wa-01'],
      ['RICH-LIST-001', 'wa-02'],
      ['RICH-CAROUSEL-001', 'wa-01'],
      ['RICH-AI-001', 'wa-02'],
      ['BIZ-ORDER-001', 'wa-02'],
      ['MED-IMAGE-001', 'wa-03'],
      ['GRP-META-001', 'wa-01'],
      ['RICH-NF-001', 'wa-01'],
      ['MSG-DELETE-001', 'wa-01']
    ] as const) {
      resetCooldown();
      const r = await fetch(`${url}/api/live/execute`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ scenarioId: sc, from: fromAlias, to: 'test-group-01' })
      });
      expect(r.status).toBe(200);
    }

    // Exercise BUG-LIVE-004 smart wave routing: ZoBaileys-only scenarios must NEVER route to wa-03 (upstream)
    resetCooldown();
    const waveExtRes = await fetch(`${url}/api/live/wave`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ scenarioIds: ['MSG-TEXT-001', 'RICH-LIST-001', 'MSG-PIN-001', 'MSG-RICH-CARD-001', 'BIZ-ORDER-001'] })
    });
    expect(waveExtRes.status).toBe(200);
    const waveExtJson = (await waveExtRes.json()) as { results: Array<{ scenarioId: string; from: string; status: string; to: string }> };
    expect(waveExtJson.results).toHaveLength(5);
    expect(waveExtJson.results.find((r) => r.scenarioId === 'MSG-PIN-001')?.from).toBe('wa-01');
    expect(waveExtJson.results.find((r) => r.scenarioId === 'MSG-RICH-CARD-001')?.from).toBe('wa-01');
    expect(waveExtJson.results.find((r) => r.scenarioId === 'RICH-LIST-001')?.from).not.toBe('wa-03');
    expect(waveExtJson.results.find((r) => r.scenarioId === 'BIZ-ORDER-001')?.from).not.toBe('wa-03');

    // Emit inbound interactiveResponseMessage and verify parseInteractiveResponse emits live.interactive.response
    bus.adapters.get('wa-01')?.emitRaw(
      {
        key: { id: 'INT_RESP_1', remoteJid: bus.createdGroups[0]!.id, fromMe: false, participant: '628000000002@s.whatsapp.net' },
        message: { interactiveResponseMessage: { nativeFlowResponseMessage: { name: 'galaxy_message', paramsJson: '{"id":"row-1"}' } } }
      },
      'notify'
    );
    await vi.waitFor(async () => {
      const ac = new AbortController();
      const evRes = await fetch(`${url}/api/events`, { headers: { cookie }, signal: ac.signal });
      const reader = evRes.body!.getReader();
      const { value } = await reader.read();
      ac.abort();
      const chunkText = Buffer.from(value ?? []).toString('utf8');
      expect(chunkText).toContain('live.interactive.response');
    });

    // Exercise group feature wave across distinct active engines -> test-group-01
    resetCooldown();
    const waveRes = await fetch(`${url}/api/live/wave`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ scenarioIds: ['MSG-EVENT-001', 'MSG-LOCATION-001', 'MSG-CONTACT-001'] })
    });
    expect(waveRes.status).toBe(200);
    const waveJson = (await waveRes.json()) as { results: Array<{ status: string; to: string }> };
    expect(waveJson.results).toHaveLength(3);
    expect(waveJson.results.every((x) => x.to === 'test-group-01' && (x.status === 'SUCCEEDED' || x.status === 'WAITING_MANUAL_REVIEW'))).toBe(true);

    // Verify re-seeding features preserves recorded live_status across restarts
    const checkDb = new KageLabDb(path.join(dir, 'kagelab.sqlite'));
    seedFeaturesFromPhase0Registry(checkDb);
    const preservedRow = checkDb.db
      .prepare("SELECT live_status FROM features WHERE feature_id = 'RICH-CAROUSEL'")
      .get() as { live_status?: string };
    expect(preservedRow?.live_status).toBe('DELIVERED_CROSS_ENGINE');
    checkDb.close();

    // 7. Submit wa-04 observer manual review for RICH-NF-001 ticket + test Reaction Auto-Verdict & Bulk Review
    const liveStateRes = await fetch(`${url}/api/live/state`, { headers: { cookie } });
    const liveState = (await liveStateRes.json()) as {
      manualReviews: Array<{
        ticket_id: string;
        case_id: string;
        status: string;
        observed_outcome: string | null;
        message_id: string | null;
        engine_role: string | null;
        title?: string;
        lookFor?: string | null;
        expectedVisual?: string | null;
      }>;
      targets: Record<string, { maskedJid: string }>;
      featureScorecard: Array<{ scenarioId: string; lastStatus: string }>;
    };
    expect(liveState.targets['wa-04']?.maskedJid).toContain('***');
    expect(liveState.featureScorecard.some((s) => s.scenarioId === 'RICH-CAROUSEL-001' && s.lastStatus === 'WAITING_MANUAL_REVIEW')).toBe(true);
    const nfTicket = liveState.manualReviews.find((t) => t.case_id === 'RICH-NF-001');
    expect(nfTicket?.status).toBe('PENDING_OWNER_OBSERVATION');
    expect(nfTicket?.title).toContain('NativeFlow');
    expect(nfTicket?.lookFor).toBeTruthy();
    expect(nfTicket?.expectedVisual).toBeTruthy();
    expect(nfTicket?.message_id).toBeTruthy();
    expect(nfTicket?.engine_role).toBe('candidate');

    const submitRev = await fetch(`${url}/api/live/reviews/submit`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ticketId: nfTicket!.ticket_id,
        observedOutcome: 'PASS',
        clientPlatform: 'Android Official WA',
        notes: 'Buttons rendered cleanly on wa-04'
      })
    });
    expect(submitRev.status).toBe(200);

    // 7b. Reaction Auto-Verdict: bot reaction ignored, wa-04 reaction marks MED-STICKER-001 REVIEWED_PASS
    const stickerTicket = liveState.manualReviews.find((t) => t.case_id === 'MED-STICKER-001');
    expect(stickerTicket?.message_id).toBeTruthy();
    bus.adapters.get('wa-01')?.emitRaw(
      {
        key: { id: 'BOT_RX_1', remoteJid: bus.createdGroups[0]!.id, fromMe: false, participant: '628000000002@s.whatsapp.net' },
        message: { reactionMessage: { text: '👍', key: { id: stickerTicket!.message_id!, remoteJid: bus.createdGroups[0]!.id } } }
      },
      'notify'
    );
    await new Promise((r) => setTimeout(r, 80));
    const afterBotState = (await (await fetch(`${url}/api/live/state`, { headers: { cookie } })).json()) as {
      manualReviews: Array<{ ticket_id: string; status: string }>;
    };
    expect(afterBotState.manualReviews.find((t) => t.ticket_id === stickerTicket!.ticket_id)?.status).toBe('PENDING_OWNER_OBSERVATION');

    bus.adapters.get('wa-01')?.emitRaw(
      {
        key: { id: 'WA04_RX_1', remoteJid: bus.createdGroups[0]!.id, fromMe: false, participant: '628000000004@s.whatsapp.net' },
        message: { reactionMessage: { text: '✅', key: { id: stickerTicket!.message_id!, remoteJid: bus.createdGroups[0]!.id } } }
      },
      'notify'
    );
    await vi.waitFor(async () => {
      const s2 = (await (await fetch(`${url}/api/live/state`, { headers: { cookie } })).json()) as {
        manualReviews: Array<{ ticket_id: string; status: string; observed_outcome: string | null }>;
      };
      const row = s2.manualReviews.find((t) => t.ticket_id === stickerTicket!.ticket_id);
      expect(row?.status).toBe('REVIEWED_PASS');
      expect(row?.observed_outcome).toBe('PASS');
    });

    // 7c. Bulk Manual Review endpoint updates multiple pending tickets at once
    const voTicket = liveState.manualReviews.find((t) => t.case_id === 'MED-VIEWONCE-001');
    const albTicket = liveState.manualReviews.find((t) => t.case_id === 'MED-ALBUM-001');
    expect(voTicket?.ticket_id).toBeTruthy();
    expect(albTicket?.ticket_id).toBeTruthy();
    const bulkRes = await fetch(`${url}/api/live/reviews/bulk`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ticketIds: [voTicket!.ticket_id, albTicket!.ticket_id],
        observedOutcome: 'PASS',
        clientPlatform: 'Android Official WA',
        notes: 'Verified in bulk'
      })
    });
    expect(bulkRes.status).toBe(200);
    const bulkJson = (await bulkRes.json()) as { ok: boolean; updatedCount: number };
    expect(bulkJson.ok).toBe(true);
    expect(bulkJson.updatedCount).toBe(2);

    // 8. Emergency stop halts all live workers immediately
    const stopAll = await fetch(`${url}/api/emergency-stop`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ reason: 'live-lab-test-halt' })
    });
    expect(stopAll.status).toBe(200);
    await vi.waitFor(() => {
      expect(bus.adapters.size).toBe(0);
    });
  });
});
