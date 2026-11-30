import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import protobuf from 'protobufjs';

export interface DescriptorSnapshot {
  schemaVersion: 1;
  generatedAt: string;
  protobufjsVersion: string;
  countingMethodology: string;
  messageCount: number;
  enumCount: number;
  totalFieldCount: number;
  digests: {
    waprotoProtoSha256: string;
    waprotoIndexJsSha256: string;
    waprotoIndexDtsSha256: string;
    normalizedDescriptorSha256: string;
  };
  verifiedSourcesOnDisk: Array<{
    name: string;
    hasProto: boolean;
    protoSha256?: string;
    disposition: string;
  }>;
  featureToSchemaMap: Array<{
    featureId: string;
    protoType: string;
    presentInCanonical: boolean;
    semanticNote: string;
  }>;
}

function sha256File(p: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

export function buildDescriptorSnapshot(
  kageRoot: string = path.resolve(import.meta.dirname, '../../..')
): DescriptorSnapshot {
  const waprotoPath = path.join(kageRoot, 'ZoBaileys/WAProto/WAProto.proto');
  const indexJsPath = path.join(kageRoot, 'ZoBaileys/WAProto/index.js');
  const indexDtsPath = path.join(kageRoot, 'ZoBaileys/WAProto/index.d.ts');

  const root = protobuf.loadSync(waprotoPath);
  const messages: Array<{ fullName: string; fields: Array<{ id: number; name: string; type: string }> }> = [];
  const enums: Array<{ fullName: string; values: Record<string, number> }> = [];
  let totalFieldCount = 0;

  const walk = (ns: protobuf.NamespaceBase): void => {
    for (const nested of ns.nestedArray) {
      if (nested instanceof protobuf.Type) {
        const fields = nested.fieldsArray
          .map((f) => ({ id: f.id, name: f.name, type: f.type }))
          .sort((a, b) => a.id - b.id);
        totalFieldCount += fields.length;
        messages.push({ fullName: nested.fullName, fields });
        walk(nested);
      } else if (nested instanceof protobuf.Enum) {
        enums.push({ fullName: nested.fullName, values: { ...nested.values } });
      } else if ('nestedArray' in nested) {
        walk(nested as protobuf.NamespaceBase);
      }
    }
  };
  walk(root);

  messages.sort((a, b) => a.fullName.localeCompare(b.fullName));
  enums.sort((a, b) => a.fullName.localeCompare(b.fullName));

  const normalizedDescriptorSha256 = crypto
    .createHash('sha256')
    .update(JSON.stringify({ messages, enums }))
    .digest('hex');

  const sourcesDir = path.join(kageRoot, 'zobaileys-research/sources');
  const verifiedSourcesOnDisk: DescriptorSnapshot['verifiedSourcesOnDisk'] = [];
  if (fs.existsSync(sourcesDir)) {
    for (const entry of fs.readdirSync(sourcesDir).sort()) {
      const full = path.join(sourcesDir, entry);
      if (!fs.statSync(full).isDirectory()) continue;
      const candProto = path.join(full, 'WAProto/WAProto.proto');
      const hasProto = fs.existsSync(candProto);
      verifiedSourcesOnDisk.push({
        name: entry,
        hasProto,
        protoSha256: hasProto ? sha256File(candProto) : undefined,
        disposition:
          entry.startsWith('F02') ||
          entry.startsWith('F03') ||
          entry.startsWith('F05') ||
          entry.startsWith('F06') ||
          entry.startsWith('F07')
            ? 'QUARANTINED_OR_EXCLUDED'
            : entry.startsWith('F01')
              ? 'EXCLUDED_GPL_AND_UNBOUNDED_FETCH'
              : 'AUDITED_REFERENCE'
      });
    }
  }

  const candidateTypes: Array<{ featureId: string; protoType: string; semanticNote: string }> = [
    { featureId: 'MSG-TEXT-BASIC', protoType: 'proto.Message.conversation', semanticNote: 'Core text string field' },
    {
      featureId: 'RICH-NATIVE-FLOW-BUTTONS',
      protoType: 'proto.Message.InteractiveMessage.NativeFlowMessage',
      semanticNote: 'Builder offline-verified; live client render unverified'
    },
    {
      featureId: 'MSG-CAROUSEL',
      protoType: 'proto.Message.InteractiveMessage.CarouselMessage',
      semanticNote: 'Builder offline-verified; live client render unverified'
    },
    {
      featureId: 'MSG-ALBUM',
      protoType: 'proto.Message.AlbumMessage',
      semanticNote: 'Container schema present in U01 WAProto'
    },
    {
      featureId: 'MSG-AI-RICH-RESPONSE',
      protoType: 'proto.AIRichResponseMessage',
      semanticNote: 'Top-level schema present (referenced at Message.richResponseMessage=97); zero verification spoofing'
    },
    {
      featureId: 'MSG-POLL-CREATION',
      protoType: 'proto.Message.PollCreationMessage',
      semanticNote: 'Canonical poll creation schema + encKey'
    },
    {
      featureId: 'MSG-EVENT',
      protoType: 'proto.Message.EventMessage',
      semanticNote: 'Canonical event message schema'
    },
    {
      featureId: 'MSG-STICKER-PACK',
      protoType: 'proto.Message.StickerPackMessage',
      semanticNote: 'Canonical sticker pack schema'
    },
    {
      featureId: 'MSG-ORDER-DISPLAY',
      protoType: 'proto.Message.OrderMessage',
      semanticNote: 'Canonical order display schema'
    }
  ];

  const featureToSchemaMap = candidateTypes.map((item) => {
    let present = false;
    try {
      const shortPath = item.protoType.replace(/^proto\./, '').split('.');
      // Check root Message / field lookup safely
      if (shortPath[0] === 'Message' && shortPath.length === 2 && shortPath[1] === 'conversation') {
        const msgType = root.lookupType('proto.Message');
        present = Boolean(msgType.fields['conversation']);
      } else {
        const t = root.lookup(item.protoType);
        present = t !== null;
      }
    } catch {
      present = false;
    }
    return {
      featureId: item.featureId,
      protoType: item.protoType,
      presentInCanonical: present,
      semanticNote: item.semanticNote
    };
  });

  const pkgPath = path.join(path.dirname(import.meta.dirname), '../node_modules/protobufjs/package.json');
  const pbVer = fs.existsSync(pkgPath) ? (JSON.parse(fs.readFileSync(pkgPath, 'utf8')).version as string) : '7.5.6';

  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    protobufjsVersion: pbVer,
    countingMethodology:
      'Recursive traversal of all nested protobuf.Type (messages) and protobuf.Enum definitions inside WAProto.proto loaded via protobufjs.loadSync',
    messageCount: messages.length,
    enumCount: enums.length,
    totalFieldCount,
    digests: {
      waprotoProtoSha256: sha256File(waprotoPath),
      waprotoIndexJsSha256: sha256File(indexJsPath),
      waprotoIndexDtsSha256: sha256File(indexDtsPath),
      normalizedDescriptorSha256
    },
    verifiedSourcesOnDisk,
    featureToSchemaMap
  };
}
