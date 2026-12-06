// Generates the app icons (a black go stone on a wooden board) as PNGs, using only node built-ins.
import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}

function icon(size) {
  const raw = Buffer.alloc(size * (size * 3 + 1))
  const c = size / 2, r = size * 0.34, line = Math.max(1, size / 96)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0
    for (let x = 0; x < size; x++) {
      let [R, G, B] = [220, 179, 92] // board
      const gx = Math.abs(x - c) < line, gy = Math.abs(y - c) < line
      if (gx || gy) [R, G, B] = [74, 52, 18]
      const d = Math.hypot(x - c, y - c)
      if (d < r) {
        // stone with a soft highlight toward the upper left
        const h = Math.max(0, 1 - Math.hypot(x - (c - r * 0.35), y - (c - r * 0.35)) / (r * 0.9))
        const v = Math.round(17 + 70 * h * h)
        ;[R, G, B] = [v, v, v]
      } else if (d < r + size / 64) {
        const t = (d - r) / (size / 64) // antialias edge
        ;[R, G, B] = [R * t + 17 * (1 - t), G * t + 17 * (1 - t), B * t + 17 * (1 - t)].map(Math.round)
      }
      const o = y * (size * 3 + 1) + 1 + x * 3
      raw[o] = R; raw[o + 1] = G; raw[o + 2] = B
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 2 // 8-bit RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ])
}

for (const s of [180, 192, 512]) writeFileSync(new URL(`../public/icons/icon-${s}.png`, import.meta.url), icon(s))
