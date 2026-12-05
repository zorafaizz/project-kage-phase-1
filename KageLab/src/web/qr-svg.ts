/**
 * Pure TypeScript, zero-dependency ISO/IEC 18004 Byte-mode QR encoder (ECC Level L, Versions 1..20)
 * and crisp monochrome SVG renderer for local WhatsApp QR display without external CDNs.
 */

interface VersionSpec {
  version: number;
  totalDataCodewords: number;
  ecPerBlock: number;
  g1Blocks: number;
  g1Data: number;
  g2Blocks: number;
  g2Data: number;
}

// ISO/IEC 18004 Table 9 — Error Correction Level L, Versions 1..20 (supports up to 858 UTF-8 bytes)
const ECC_L_SPECS: readonly VersionSpec[] = [
  { version: 1, totalDataCodewords: 19, ecPerBlock: 7, g1Blocks: 1, g1Data: 19, g2Blocks: 0, g2Data: 0 },
  { version: 2, totalDataCodewords: 34, ecPerBlock: 10, g1Blocks: 1, g1Data: 34, g2Blocks: 0, g2Data: 0 },
  { version: 3, totalDataCodewords: 55, ecPerBlock: 15, g1Blocks: 1, g1Data: 55, g2Blocks: 0, g2Data: 0 },
  { version: 4, totalDataCodewords: 80, ecPerBlock: 20, g1Blocks: 1, g1Data: 80, g2Blocks: 0, g2Data: 0 },
  { version: 5, totalDataCodewords: 108, ecPerBlock: 26, g1Blocks: 1, g1Data: 108, g2Blocks: 0, g2Data: 0 },
  { version: 6, totalDataCodewords: 136, ecPerBlock: 18, g1Blocks: 2, g1Data: 68, g2Blocks: 0, g2Data: 0 },
  { version: 7, totalDataCodewords: 156, ecPerBlock: 20, g1Blocks: 2, g1Data: 78, g2Blocks: 0, g2Data: 0 },
  { version: 8, totalDataCodewords: 194, ecPerBlock: 24, g1Blocks: 2, g1Data: 97, g2Blocks: 0, g2Data: 0 },
  { version: 9, totalDataCodewords: 232, ecPerBlock: 30, g1Blocks: 2, g1Data: 116, g2Blocks: 0, g2Data: 0 },
  { version: 10, totalDataCodewords: 274, ecPerBlock: 18, g1Blocks: 2, g1Data: 68, g2Blocks: 2, g2Data: 69 },
  { version: 11, totalDataCodewords: 324, ecPerBlock: 20, g1Blocks: 4, g1Data: 81, g2Blocks: 0, g2Data: 0 },
  { version: 12, totalDataCodewords: 370, ecPerBlock: 24, g1Blocks: 2, g1Data: 92, g2Blocks: 2, g2Data: 93 },
  { version: 13, totalDataCodewords: 428, ecPerBlock: 26, g1Blocks: 4, g1Data: 107, g2Blocks: 0, g2Data: 0 },
  { version: 14, totalDataCodewords: 461, ecPerBlock: 30, g1Blocks: 3, g1Data: 115, g2Blocks: 1, g2Data: 116 },
  { version: 15, totalDataCodewords: 523, ecPerBlock: 22, g1Blocks: 5, g1Data: 87, g2Blocks: 1, g2Data: 88 },
  { version: 16, totalDataCodewords: 589, ecPerBlock: 24, g1Blocks: 5, g1Data: 98, g2Blocks: 1, g2Data: 99 },
  { version: 17, totalDataCodewords: 647, ecPerBlock: 28, g1Blocks: 1, g1Data: 107, g2Blocks: 5, g2Data: 108 },
  { version: 18, totalDataCodewords: 721, ecPerBlock: 30, g1Blocks: 5, g1Data: 120, g2Blocks: 1, g2Data: 121 },
  { version: 19, totalDataCodewords: 795, ecPerBlock: 28, g1Blocks: 3, g1Data: 113, g2Blocks: 4, g2Data: 114 },
  { version: 20, totalDataCodewords: 861, ecPerBlock: 28, g1Blocks: 3, g1Data: 107, g2Blocks: 5, g2Data: 108 }
];

const ALIGNMENT_CENTERS: readonly (readonly number[])[] = [
  [],
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
  [6, 30, 54],
  [6, 32, 58],
  [6, 34, 62],
  [6, 26, 46, 66],
  [6, 26, 48, 70],
  [6, 26, 50, 74],
  [6, 30, 54, 78],
  [6, 30, 56, 82],
  [6, 30, 58, 86],
  [6, 34, 62, 90]
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255]!;
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a]! + GF_LOG[b]!]!;
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i]!;
    for (let j = 0; j < poly.length; j++) {
      next[j] = (next[j] ?? 0) ^ poly[j]!;
      next[j + 1] = (next[j + 1] ?? 0) ^ gfMul(poly[j]!, factor);
    }
    poly = next;
  }
  return poly;
}

function computeReedSolomon(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i]! ^ res[0]!;
    res.copyWithin(0, 1);
    res[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j++) {
        res[j] = res[j]! ^ gfMul(gen[j + 1]!, factor);
      }
    }
  }
  return res;
}

class BitBuffer {
  public readonly bits: number[] = [];

  public pushBits(value: number, length: number): void {
    for (let i = length - 1; i >= 0; i--) {
      this.bits.push((value >>> i) & 1);
    }
  }
}

function selectVersion(byteLen: number): VersionSpec {
  for (const spec of ECC_L_SPECS) {
    const countBits = spec.version <= 9 ? 8 : 16;
    const headerBits = 4 + countBits;
    const capacityBytes = Math.floor((spec.totalDataCodewords * 8 - headerBits) / 8);
    if (byteLen <= capacityBytes) {
      return spec;
    }
  }
  throw new Error(`QR payload too large (${byteLen} bytes > Version 20 ECC-L capacity)`);
}

function buildCodewords(bytes: Uint8Array, spec: VersionSpec): Uint8Array {
  const buf = new BitBuffer();
  buf.pushBits(0b0100, 4); // Byte mode indicator
  buf.pushBits(bytes.length, spec.version <= 9 ? 8 : 16);
  for (const b of bytes) {
    buf.pushBits(b, 8);
  }

  const totalDataBits = spec.totalDataCodewords * 8;
  const terminatorLen = Math.min(4, totalDataBits - buf.bits.length);
  buf.pushBits(0, terminatorLen);
  while (buf.bits.length % 8 !== 0) {
    buf.bits.push(0);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (buf.bits.length < totalDataBits) {
    buf.pushBits(padBytes[padIdx % 2]!, 8);
    padIdx += 1;
  }

  const dataBytes = new Uint8Array(spec.totalDataCodewords);
  for (let i = 0; i < spec.totalDataCodewords; i++) {
    let val = 0;
    for (let b = 0; b < 8; b++) {
      val = (val << 1) | (buf.bits[i * 8 + b] ?? 0);
    }
    dataBytes[i] = val;
  }

  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;
  for (let i = 0; i < spec.g1Blocks; i++) {
    const blk = dataBytes.slice(offset, offset + spec.g1Data);
    offset += spec.g1Data;
    dataBlocks.push(blk);
    ecBlocks.push(computeReedSolomon(blk, spec.ecPerBlock));
  }
  for (let i = 0; i < spec.g2Blocks; i++) {
    const blk = dataBytes.slice(offset, offset + spec.g2Data);
    offset += spec.g2Data;
    dataBlocks.push(blk);
    ecBlocks.push(computeReedSolomon(blk, spec.ecPerBlock));
  }

  const maxDataLen = Math.max(spec.g1Data, spec.g2Data);
  const out: number[] = [];
  for (let col = 0; col < maxDataLen; col++) {
    for (const blk of dataBlocks) {
      if (col < blk.length) out.push(blk[col]!);
    }
  }
  for (let col = 0; col < spec.ecPerBlock; col++) {
    for (const blk of ecBlocks) {
      out.push(blk[col]!);
    }
  }
  return Uint8Array.from(out);
}

function bchFormatInfo(maskId: number): number {
  const data = (0b01 << 3) | (maskId & 0b111); // ECC Level L = 01
  let d = data << 10;
  const poly = 0x537;
  for (let i = 4; i >= 0; i--) {
    if ((d >>> (i + 10)) & 1) {
      d ^= poly << i;
    }
  }
  return ((data << 10) | d) ^ 0x5412;
}

function bchVersionInfo(version: number): number {
  let d = version << 12;
  const poly = 0x1f25;
  for (let i = 5; i >= 0; i--) {
    if ((d >>> (i + 12)) & 1) {
      d ^= poly << i;
    }
  }
  return (version << 12) | d;
}

function maskBit(maskId: number, r: number, c: number): boolean {
  switch (maskId) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  }
}

function evaluatePenalty(grid: boolean[][]): number {
  const n = grid.length;
  let penalty = 0;

  // Rule 1: 5+ consecutive same-color modules in row or column
  for (let r = 0; r < n; r++) {
    let runRow = 1;
    let runCol = 1;
    for (let c = 1; c < n; c++) {
      if (grid[r]![c] === grid[r]![c - 1]) {
        runRow += 1;
      } else {
        if (runRow >= 5) penalty += 3 + (runRow - 5);
        runRow = 1;
      }
      if (grid[c]![r] === grid[c - 1]![r]) {
        runCol += 1;
      } else {
        if (runCol >= 5) penalty += 3 + (runCol - 5);
        runCol = 1;
      }
    }
    if (runRow >= 5) penalty += 3 + (runRow - 5);
    if (runCol >= 5) penalty += 3 + (runCol - 5);
  }

  // Rule 2: 2x2 blocks
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = grid[r]![c];
      if (v === grid[r]![c + 1] && v === grid[r + 1]![c] && v === grid[r + 1]![c + 1]) {
        penalty += 3;
      }
    }
  }

  // Rule 4: dark ratio balance
  let dark = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (grid[r]![c]) dark += 1;
    }
  }
  const pct = (dark * 100) / (n * n);
  const k = Math.floor(Math.abs(pct - 50) / 5);
  penalty += k * 10;

  return penalty;
}

export function encodeQrMatrix(text: string): { version: number; size: number; modules: boolean[][] } {
  const bytes = new TextEncoder().encode(text);
  const spec = selectVersion(bytes.length);
  const codewords = buildCodewords(bytes, spec);
  const size = 17 + 4 * spec.version;

  const isFunc = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const base = Array.from({ length: size }, () => Array<boolean>(size).fill(false));

  const setFunc = (r: number, c: number, dark: boolean) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    isFunc[r]![c] = true;
    base[r]![c] = dark;
  };

  const drawFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        const inBorder = dr === -1 || dr === 7 || dc === -1 || dc === 7;
        const dark =
          !inBorder &&
          (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFunc(r, c, dark);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  const centers = ALIGNMENT_CENTERS[spec.version] ?? [];
  for (const cr of centers) {
    for (const cc of centers) {
      if (isFunc[cr]![cc]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFunc(cr + dr, cc + dc, dark);
        }
      }
    }
  }

  // Dark module
  setFunc(size - 8, 8, true);

  // Reserve format info cells
  for (let i = 0; i < 9; i++) {
    if (!isFunc[8]![i]) setFunc(8, i, false);
    if (!isFunc[i]![8]) setFunc(i, 8, false);
  }
  for (let i = 0; i < 8; i++) {
    if (!isFunc[8]![size - 1 - i]) setFunc(8, size - 1 - i, false);
  }
  for (let i = 0; i < 7; i++) {
    if (!isFunc[size - 1 - i]![8]) setFunc(size - 1 - i, 8, false);
  }

  // Version info for V >= 7
  if (spec.version >= 7) {
    const vBits = bchVersionInfo(spec.version);
    for (let i = 0; i < 18; i++) {
      const dark = Boolean((vBits >>> i) & 1);
      const a = Math.floor(i / 3);
      const b = i % 3;
      setFunc(a, size - 11 + b, dark);
      setFunc(size - 11 + b, a, dark);
    }
  }

  // Place data bits in standard zig-zag order
  const totalBits = codewords.length * 8;
  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col -= 1;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (!isFunc[r]![c]) {
          let dark = false;
          if (bitIdx < totalBits) {
            dark = Boolean((codewords[bitIdx >> 3]! >>> (7 - (bitIdx & 7))) & 1);
          }
          base[r]![c] = dark;
          bitIdx += 1;
        }
      }
    }
    upward = !upward;
  }

  let bestPenalty = Number.POSITIVE_INFINITY;
  let bestGrid = base;

  for (let maskId = 0; maskId < 8; maskId++) {
    const candidate = base.map((row, r) =>
      row.map((val, c) => (isFunc[r]![c] ? val : maskBit(maskId, r, c) ? !val : val))
    );

    const fmt = bchFormatInfo(maskId);
    for (let i = 0; i < 15; i++) {
      const dark = Boolean((fmt >>> i) & 1);
      // Horizontal + vertical around top-left finder
      if (i < 6) candidate[8]![i] = dark;
      else if (i < 8) candidate[8]![i + 1] = dark;
      else candidate[8]![size - 15 + i] = dark;

      if (i < 8) candidate[size - 1 - i]![8] = dark;
      else if (i < 9) candidate[15 - i]![8] = dark;
      else candidate[14 - i]![8] = dark;
    }

    const penalty = evaluatePenalty(candidate);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestGrid = candidate;
    }
  }

  return { version: spec.version, size, modules: bestGrid };
}

export function renderQrSvg(
  text: string,
  opts: { moduleSize?: number; quietZone?: number } = {}
): string {
  const moduleSize = opts.moduleSize ?? 6;
  const quietZone = opts.quietZone ?? 4;
  const { size, modules } = encodeQrMatrix(text);
  const fullSize = (size + quietZone * 2) * moduleSize;

  let pathData = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r]![c]) {
        const x = (c + quietZone) * moduleSize;
        const y = (r + quietZone) * moduleSize;
        pathData += `M${x},${y}h${moduleSize}v${moduleSize}h-${moduleSize}z`;
      }
    }
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${fullSize} ${fullSize}" ` +
    `width="${fullSize}" height="${fullSize}" shape-rendering="crispEdges" role="img" aria-label="WhatsApp Pairing QR">` +
    `<rect width="${fullSize}" height="${fullSize}" fill="#FFFFFF"/>` +
    `<path d="${pathData}" fill="#111111"/>` +
    `</svg>`
  );
}
