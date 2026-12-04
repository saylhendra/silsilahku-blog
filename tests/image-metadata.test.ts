import { describe, expect, it } from 'vitest'
import {
  imageMetadataStatus,
  jpegMetadataStatus,
  pngMetadataStatus,
  webpMetadataStatus,
} from '../server/utils/pure/image'

/** A JPEG segment: marker + big-endian length (2 + payload) + payload. */
const seg = (marker: number, payload: number[]) => [0xFF, marker, (payload.length + 2) >> 8, (payload.length + 2) & 0xFF, ...payload]
const SOI = [0xFF, 0xD8]
const SOS = [0xFF, 0xDA, 0x00, 0x02, 0x11, 0x22]
const EXIF = [...new TextEncoder().encode('Exif'), 0, 0, 1, 2]
const jpeg = (...parts: number[][]) => new Uint8Array([...SOI, ...parts.flat()])

/** A PNG chunk: length (BE) + type + data + 4 CRC bytes (not checked). */
const chunk = (type: string, data: number[] = []) => {
  const len = data.length
  return [len >>> 24, (len >> 16) & 0xFF, (len >> 8) & 0xFF, len & 0xFF, ...new TextEncoder().encode(type), ...data, 0, 0, 0, 0]
}
const PNG_SIG = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]
const png = (...parts: number[][]) => new Uint8Array([...PNG_SIG, ...parts.flat()])

/** A RIFF chunk: fourcc + size (LE) + data + pad byte when the size is odd. */
const riff = (type: string, data: number[]) => {
  const len = data.length
  return [...new TextEncoder().encode(type), len & 0xFF, (len >> 8) & 0xFF, (len >> 16) & 0xFF, len >>> 24, ...data, ...(len % 2 ? [0] : [])]
}
const webp = (...parts: number[][]) => {
  const body = parts.flat()
  const size = body.length + 4
  return new Uint8Array([...new TextEncoder().encode('RIFF'), size & 0xFF, (size >> 8) & 0xFF, 0, 0, ...new TextEncoder().encode('WEBP'), ...body])
}

describe('jpegMetadataStatus', () => {
  it('passes a JPEG with only APP0 (JFIF) and tables, as the browser compressor writes', () => {
    expect(jpegMetadataStatus(jpeg(seg(0xE0, [0x4A, 0x46, 0x49, 0x46, 0]), seg(0xDB, [1, 2, 3]), SOS))).toBe('clean')
  })

  it('finds an EXIF APP1 segment', () => {
    expect(jpegMetadataStatus(jpeg(seg(0xE0, [1]), seg(0xE1, EXIF), SOS))).toBe('metadata')
  })

  it('treats any APP1 (also XMP) as metadata', () => {
    expect(jpegMetadataStatus(jpeg(seg(0xE1, [...new TextEncoder().encode('http://ns.adobe.com/xap/1.0/'), 0]), SOS))).toBe('metadata')
  })

  it('ignores APP1-looking bytes after the start of scan', () => {
    expect(jpegMetadataStatus(jpeg(SOS, seg(0xE1, EXIF)))).toBe('clean')
  })

  it('skips fill bytes and standalone markers, and stops at EOI', () => {
    expect(jpegMetadataStatus(jpeg([0xFF, 0xFF, 0xD0], [0xFF, 0x01], seg(0xE0, [1]), [0xFF, 0xD9]))).toBe('clean')
  })

  it('reports broken marker chains as invalid', () => {
    expect(jpegMetadataStatus(new Uint8Array([0x89, 0x50, 0x4E, 0x47]))).toBe('invalid')
    expect(jpegMetadataStatus(jpeg([0x00, 0x00]))).toBe('invalid')
    expect(jpegMetadataStatus(jpeg([0xFF, 0xE0, 0x00]))).toBe('invalid')
    expect(jpegMetadataStatus(jpeg([0xFF, 0xE0, 0x00, 0x01]))).toBe('invalid')
    expect(jpegMetadataStatus(jpeg([0xFF, 0xE0, 0x00, 0x09, 0x00]))).toBe('invalid')
    expect(jpegMetadataStatus(jpeg([0xFF, 0xFF]))).toBe('invalid')
    expect(jpegMetadataStatus(jpeg(seg(0xE0, [1])))).toBe('invalid')
  })
})

describe('pngMetadataStatus', () => {
  it('passes a PNG without eXIf', () => {
    expect(pngMetadataStatus(png(chunk('IHDR', [0, 0, 0, 1]), chunk('IDAT', [1, 2]), chunk('IEND')))).toBe('clean')
  })

  it('finds an eXIf chunk', () => {
    expect(pngMetadataStatus(png(chunk('IHDR', [0]), chunk('eXIf', [1, 2]), chunk('IEND')))).toBe('metadata')
  })

  it('reports truncated or unterminated files as invalid', () => {
    expect(pngMetadataStatus(png(chunk('IHDR', [0, 0, 0, 1])))).toBe('invalid')
    expect(pngMetadataStatus(png([0, 0, 0, 50, 0x49, 0x44, 0x41, 0x54, 1]))).toBe('invalid')
  })
})

describe('webpMetadataStatus', () => {
  it('passes a WebP without EXIF/XMP and handles odd-size padding', () => {
    expect(webpMetadataStatus(webp(riff('VP8X', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), riff('VP8 ', [1, 2, 3])))).toBe('clean')
  })

  it('finds EXIF and XMP chunks', () => {
    expect(webpMetadataStatus(webp(riff('VP8X', [0, 0]), riff('EXIF', [1, 2])))).toBe('metadata')
    expect(webpMetadataStatus(webp(riff('VP8 ', [0, 0]), riff('XMP ', [1, 2])))).toBe('metadata')
  })

  it('reports broken files as invalid', () => {
    expect(webpMetadataStatus(new Uint8Array(12))).toBe('invalid')
    expect(webpMetadataStatus(webp(riff('VP8 ', [1, 2]), [1, 2, 3]))).toBe('invalid')
    expect(webpMetadataStatus(webp([...new TextEncoder().encode('VP8 '), 99, 0, 0, 0, 1, 2]))).toBe('invalid')
  })
})

describe('imageMetadataStatus', () => {
  it('dispatches on the sniffed type', () => {
    expect(imageMetadataStatus(jpeg(seg(0xE1, EXIF), SOS), 'jpg')).toBe('metadata')
    expect(imageMetadataStatus(png(chunk('IEND')), 'png')).toBe('clean')
    expect(imageMetadataStatus(webp(riff('EXIF', [1])), 'webp')).toBe('metadata')
  })
})
