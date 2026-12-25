// Tactile industrial toggle switch board icon (pure Node PNG encoder, no deps).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function roundedBoxDist(x, y, cx, cy, hw, hh, r) {
  const qx = Math.abs(x - cx) - hw + r;
  const qy = Math.abs(y - cy) - hh + r;
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
}

function mix(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k)
  ];
}

function smooth(edge, d) {
  return Math.max(0, Math.min(1, 0.5 - d / edge));
}

function renderPixel(u, v, n) {
  const aa = 1.6 / n;
  // Deep moss-slate metallic panel backdrop
  let col = mix([44, 68, 57], [29, 46, 39], v * 0.85 + u * 0.15);

  // Inner brushed plate
  const plateD = roundedBoxDist(u, v, 0.5, 0.5, 0.36, 0.36, 0.08);
  const plateAlpha = smooth(aa, plateD);
  if (plateAlpha > 0) {
    const grain = ((Math.round(u * n) % 3 === 0) ? 4 : 0);
    const pCol = mix([232, 229, 221], [207, 203, 193], v);
    col = mix(col, [Math.min(255, pCol[0] + grain), Math.min(255, pCol[1] + grain), Math.min(255, pCol[2] + grain)], plateAlpha);
  }

  // Subtle corner screws
  for (const [sx, sy] of [[0.21, 0.21], [0.79, 0.21], [0.21, 0.79], [0.79, 0.79]]) {
    const sd = Math.hypot(u - sx, v - sy) - 0.022;
    const sa = smooth(aa, sd);
    if (sa > 0) col = mix(col, [142, 138, 128], sa * 0.85);
  }

  // Top toggle slot: ON (peace-of-mind green)
  const topSlotD = roundedBoxDist(u, v, 0.5, 0.39, 0.22, 0.095, 0.045);
  const topSlotA = smooth(aa, topSlotD);
  if (topSlotA > 0) {
    const slotCol = mix([42, 118, 82], [30, 86, 59], (v - 0.295) / 0.19);
    col = mix(col, slotCol, topSlotA);
  }
  // Top LED
  const topLedD = Math.hypot(u - 0.35, v - 0.39) - 0.026;
  const topLedA = smooth(aa, topLedD);
  if (topLedA > 0) col = mix(col, [109, 232, 162], topLedA);

  // Top machined lever (right / ON)
  const topKnobD = roundedBoxDist(u, v, 0.615, 0.39, 0.088, 0.072, 0.028);
  const topKnobA = smooth(aa, topKnobD);
  if (topKnobA > 0) {
    const kCol = mix([250, 249, 245], [202, 198, 189], (v - 0.318) / 0.144);
    col = mix(col, kCol, topKnobA);
    const barD = roundedBoxDist(u, v, 0.615, 0.39, 0.011, 0.036, 0.005);
    col = mix(col, [47, 182, 109], smooth(aa, barD));
  }

  // Bottom toggle slot: OFF (neutral matte grey)
  const botSlotD = roundedBoxDist(u, v, 0.5, 0.61, 0.22, 0.095, 0.045);
  const botSlotA = smooth(aa, botSlotD);
  if (botSlotA > 0) {
    const slotCol = mix([168, 164, 155], [142, 138, 130], (v - 0.515) / 0.19);
    col = mix(col, slotCol, botSlotA);
  }
  // Bottom machined lever (left / OFF)
  const botKnobD = roundedBoxDist(u, v, 0.385, 0.61, 0.088, 0.072, 0.028);
  const botKnobA = smooth(aa, botKnobD);
  if (botKnobA > 0) {
    const kCol = mix([249, 248, 243], [198, 194, 184], (v - 0.538) / 0.144);
    col = mix(col, kCol, botKnobA);
    const barD = roundedBoxDist(u, v, 0.385, 0.61, 0.011, 0.036, 0.005);
    col = mix(col, [120, 117, 109], smooth(aa, barD));
  }

  return col;
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    const row = y * (n * 3 + 1);
    data[row] = 0;
    const v = (y + 0.5) / n;
    for (let x = 0; x < n; x++) {
      const u = (x + 0.5) / n;
      const [r, g, b] = renderPixel(u, v, n);
      data[row + 1 + x * 3] = r;
      data[row + 2 + x * 3] = g;
      data[row + 3 + x * 3] = b;
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync(`icons/app-${n}.png`, png);
}
console.log('Generated icons/app-180.png, app-192.png, app-512.png');
