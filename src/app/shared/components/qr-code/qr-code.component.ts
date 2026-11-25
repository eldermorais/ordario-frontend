import { Component, computed, input } from '@angular/core';

interface QrVersionSpec {
  version: number;
  size: number;
  dataCodewords: number;
  ecCodewords: number;
  alignPos: number[];
}

const QR_SPECS: QrVersionSpec[] = [
  { version: 1, size: 21, dataCodewords: 19, ecCodewords: 7, alignPos: [] },
  { version: 2, size: 25, dataCodewords: 34, ecCodewords: 10, alignPos: [6, 18] },
  { version: 3, size: 29, dataCodewords: 55, ecCodewords: 15, alignPos: [6, 22] },
  { version: 4, size: 33, dataCodewords: 80, ecCodewords: 20, alignPos: [6, 26] },
  { version: 5, size: 37, dataCodewords: 108, ecCodewords: 26, alignPos: [6, 30] }
];

// ECC Level L (01), Mask 0 (000) -> 5-bit data 01000, BCH(15,5) + mask 101010000010010 = 0x77C4
const FORMAT_BITS_L_MASK0 = 0x77c4;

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
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEc(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(data.length + ecCount);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

function encodeQrSvgPath(text: string): { size: number; path: string } | null {
  const bytes = new TextEncoder().encode(text);
  const spec = QR_SPECS.find((s) => bytes.length + 2 <= s.dataCodewords);
  if (!spec) return null;

  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  // Mode: Byte (0100), Character count (8 bits for V1-V9)
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) {
    pushBits(b, 8);
  }
  const maxDataBits = spec.dataCodewords * 8;
  const terminatorLen = Math.min(4, maxDataBits - bits.length);
  pushBits(0, terminatorLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const data = new Uint8Array(spec.dataCodewords);
  for (let i = 0; i < bits.length / 8; i++) {
    let byte = 0;
    for (let b = 0; b < 8; b++) {
      byte = (byte << 1) | bits[i * 8 + b];
    }
    data[i] = byte;
  }
  let padIdx = 0;
  for (let i = bits.length / 8; i < spec.dataCodewords; i++) {
    data[i] = padIdx++ % 2 === 0 ? 0xec : 0x11;
  }

  const ec = rsComputeEc(data, spec.ecCodewords);
  const allCodewords = new Uint8Array(data.length + ec.length);
  allCodewords.set(data);
  allCodewords.set(ec, data.length);

  const n = spec.size;
  const modules: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false));
  const reserved: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false));

  const setModule = (r: number, c: number, dark: boolean, isReserved = true) => {
    if (r >= 0 && r < n && c >= 0 && c < n) {
      modules[r][c] = dark;
      if (isReserved) reserved[r][c] = true;
    }
  };

  const drawFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= n || c < 0 || c >= n) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const isDark =
          inOuter &&
          (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setModule(r, c, isDark);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, n - 7);
  drawFinder(n - 7, 0);

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    setModule(6, i, i % 2 === 0);
    setModule(i, 6, i % 2 === 0);
  }

  // Alignment patterns (for Version >= 2)
  for (const rCenter of spec.alignPos) {
    for (const cCenter of spec.alignPos) {
      if (reserved[rCenter]?.[cCenter]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const isDark = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
          setModule(rCenter + dr, cCenter + dc, isDark);
        }
      }
    }
  }

  // Dark module
  setModule(n - 8, 8, true);

  // Reserve format info areas & write ECC L + Mask 0 format bits
  for (let i = 0; i < 15; i++) {
    const bit = ((FORMAT_BITS_L_MASK0 >> i) & 1) === 1;
    // Vertical
    if (i < 6) setModule(i, 8, bit);
    else if (i < 8) setModule(i + 1, 8, bit);
    else setModule(n - 15 + i, 8, bit);
    // Horizontal
    if (i < 8) setModule(8, n - 1 - i, bit);
    else if (i < 9) setModule(8, 15 - i, bit);
    else setModule(8, 14 - i, bit);
  }

  // Place data + EC bits in zig-zag with Mask 0: (r + c) % 2 === 0
  let bitIndex = 0;
  const totalBits = allCodewords.length * 8;
  let upward = true;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < n; step++) {
      const r = upward ? n - 1 - step : step;
      for (const c of [right, right - 1]) {
        if (reserved[r][c]) continue;
        let bit = false;
        if (bitIndex < totalBits) {
          const byteVal = allCodewords[bitIndex >> 3];
          bit = ((byteVal >> (7 - (bitIndex & 7))) & 1) === 1;
          bitIndex++;
        }
        const masked = (r + c) % 2 === 0 ? !bit : bit;
        modules[r][c] = masked;
      }
    }
    upward = !upward;
  }

  const parts: string[] = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (modules[r][c]) {
        parts.push(`M${c},${r}h1v1h-1z`);
      }
    }
  }
  return { size: n, path: parts.join('') };
}

@Component({
  selector: 'app-qr-code',
  standalone: true,
  template: `
    @if (qrData(); as qr) {
      <div
        class="qr-code-box"
        [style.width.px]="size()"
        [style.height.px]="size()"
        role="img"
        [attr.aria-label]="'QR Code de validação ' + value()"
      >
        <svg
          [attr.viewBox]="'-2 -2 ' + (qr.size + 4) + ' ' + (qr.size + 4)"
          shape-rendering="crispEdges"
          width="100%"
          height="100%"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect x="-2" y="-2" [attr.width]="qr.size + 4" [attr.height]="qr.size + 4" fill="#ffffff" />
          <path [attr.d]="qr.path" fill="#0f172a" />
        </svg>
      </div>
    } @else {
      <div
        class="qr-code-fallback"
        [style.width.px]="size()"
        [style.height.px]="size()"
        style="display: grid; place-items: center; border: 1px dashed #cbd5e1; border-radius: 6px; font-size: 10px; color: #64748b;"
      >
        QR
      </div>
    }
  `,
  styles: [`
    .qr-code-box {
      display: inline-block;
      line-height: 0;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      overflow: hidden;
    }
  `]
})
export class QrCodeComponent {
  readonly value = input.required<string>();
  readonly size = input<number>(84);

  readonly qrData = computed(() => {
    const text = this.value()?.trim();
    return text ? encodeQrSvgPath(text) : null;
  });
}
