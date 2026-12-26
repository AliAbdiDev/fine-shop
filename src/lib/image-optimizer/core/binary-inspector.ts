import { isNull, isString } from '@sindresorhus/is';

import type { ColorSpace, ImageFormat, ImageInspection } from '../types';
import type { FileSliceReaderPort } from './ports';

export const INITIAL_SLICE_BYTES = 65_536;
export const MAX_INSPECT_BYTES = 524_288;

const HEIC_BRANDS = new Set([
  'heic',
  'heix',
  'hevc',
  'hevx',
  'heim',
  'heis',
  'hevm',
  'hevs',
  'mif1',
  'msf1',
]);

interface ParsedHeaderState {
  format: ImageFormat;
  mimeType: string;
  width: number | null;
  height: number | null;
  orientation: number;
  hasAlpha: boolean;
  isAnimated: boolean;
  isProgressive: boolean;
  hasMetadata: boolean;
  hasExif: boolean;
  hasIcc: boolean;
  hasXmp: boolean;
  colorSpace: ColorSpace;
  needsMoreData: boolean;
}

function createEmptyParsedState(
  format: ImageFormat,
  mimeType: string,
): ParsedHeaderState {
  return {
    format,
    mimeType,
    width: null,
    height: null,
    orientation: 1,
    hasAlpha: false,
    isAnimated: false,
    isProgressive: false,
    hasMetadata: false,
    hasExif: false,
    hasIcc: false,
    hasXmp: false,
    colorSpace: 'unknown',
    needsMoreData: false,
  };
}

export function createFallbackInspection(
  file: File | undefined,
  unreadable = false,
): ImageInspection {
  const claimedMimeType = isString(file?.type) ? file.type : '';
  const fileSize = typeof file?.size === 'number' ? file.size : 0;

  return {
    format: 'unknown',
    mimeType: 'application/octet-stream',
    claimedMimeType,
    bytesInspected: 0,
    fileSize,
    width: null,
    height: null,
    orientedWidth: null,
    orientedHeight: null,
    orientation: 1,
    hasAlpha: false,
    isAnimated: false,
    isProgressive: false,
    hasMetadata: false,
    hasExif: false,
    hasIcc: false,
    hasXmp: false,
    colorSpace: 'unknown',
    unreadable,
  };
}

function readUint16BE(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] ?? 0) << 8) | (bytes[offset + 1] ?? 0);
}

function readUint16LE(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] ?? 0) | ((bytes[offset + 1] ?? 0) << 8);
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    (((bytes[offset] ?? 0) << 24) |
      ((bytes[offset + 1] ?? 0) << 16) |
      ((bytes[offset + 2] ?? 0) << 8) |
      (bytes[offset + 3] ?? 0)) >>>
    0
  );
}

function readUint32LE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] ?? 0) |
      ((bytes[offset + 1] ?? 0) << 8) |
      ((bytes[offset + 2] ?? 0) << 16) |
      ((bytes[offset + 3] ?? 0) << 24)) >>>
    0
  );
}

function readInt32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] ?? 0) |
    ((bytes[offset + 1] ?? 0) << 8) |
    ((bytes[offset + 2] ?? 0) << 16) |
    ((bytes[offset + 3] ?? 0) << 24)
  );
}

function readUint16(bytes: Uint8Array, offset: number, little: boolean): number {
  return little ? readUint16LE(bytes, offset) : readUint16BE(bytes, offset);
}

function readUint32(bytes: Uint8Array, offset: number, little: boolean): number {
  return little ? readUint32LE(bytes, offset) : readUint32BE(bytes, offset);
}

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  let out = '';
  const end = Math.min(bytes.byteLength, offset + length);
  for (let i = offset; i < end; i++) {
    out += String.fromCharCode(bytes[i] ?? 0);
  }
  return out;
}

function matchAsciiAt(
  bytes: Uint8Array,
  offset: number,
  expected: string,
): boolean {
  if (offset + expected.length > bytes.byteLength) {
    return false;
  }
  for (let i = 0; i < expected.length; i++) {
    if (bytes[offset + i] !== expected.charCodeAt(i)) {
      return false;
    }
  }
  return true;
}

function containsAsciiCaseInsensitive(
  bytes: Uint8Array,
  start: number,
  end: number,
  needleLower: string,
): boolean {
  const limit = Math.min(bytes.byteLength, end);
  const needleLen = needleLower.length;
  if (needleLen === 0 || limit - start < needleLen) {
    return false;
  }

  for (let i = start; i <= limit - needleLen; i++) {
    let matched = true;
    for (let j = 0; j < needleLen; j++) {
      let code = bytes[i + j] ?? 0;
      if (code >= 65 && code <= 90) {
        code += 32;
      }
      if (code !== needleLower.charCodeAt(j)) {
        matched = false;
        break;
      }
    }
    if (matched) {
      return true;
    }
  }
  return false;
}

function detectColorSpaceFromIccBytes(
  bytes: Uint8Array,
  start: number,
  end: number,
): ColorSpace {
  if (
    containsAsciiCaseInsensitive(bytes, start, end, 'display p3') ||
    containsAsciiCaseInsensitive(bytes, start, end, 'displayp3') ||
    containsAsciiCaseInsensitive(bytes, start, end, 'apple wide color') ||
    containsAsciiCaseInsensitive(bytes, start, end, 'dci-p3')
  ) {
    return 'display-p3';
  }
  if (containsAsciiCaseInsensitive(bytes, start, end, 'srgb')) {
    return 'srgb';
  }
  return 'unknown';
}

function parseTiffOrientation(
  bytes: Uint8Array,
  tiffStart: number,
  limit: number,
): number {
  if (tiffStart + 8 > limit) {
    return 1;
  }

  const b0 = bytes[tiffStart];
  const b1 = bytes[tiffStart + 1];
  let little: boolean;

  if (b0 === 0x49 && b1 === 0x49) {
    little = true;
  } else if (b0 === 0x4d && b1 === 0x4d) {
    little = false;
  } else {
    return 1;
  }

  if (readUint16(bytes, tiffStart + 2, little) !== 0x002a) {
    return 1;
  }

  const ifd0Offset = readUint32(bytes, tiffStart + 4, little);
  const ifdStart = tiffStart + ifd0Offset;
  if (ifdStart + 2 > limit) {
    return 1;
  }

  const entryCount = readUint16(bytes, ifdStart, little);
  const maxEntries = Math.min(
    entryCount,
    Math.floor((limit - (ifdStart + 2)) / 12),
  );

  for (let i = 0; i < maxEntries; i++) {
    const entryOffset = ifdStart + 2 + i * 12;
    const tag = readUint16(bytes, entryOffset, little);
    if (tag === 0x0112) {
      const value = readUint16(bytes, entryOffset + 8, little);
      if (value >= 1 && value <= 8) {
        return value;
      }
      return 1;
    }
  }

  return 1;
}

function isJpegSofMarker(marker: number): boolean {
  return (
    (marker >= 0xc0 && marker <= 0xc3) ||
    (marker >= 0xc5 && marker <= 0xc7) ||
    (marker >= 0xc9 && marker <= 0xcb) ||
    (marker >= 0xcd && marker <= 0xcf)
  );
}

function parseJpeg(bytes: Uint8Array): ParsedHeaderState {
  const state = createEmptyParsedState('jpeg', 'image/jpeg');
  const len = bytes.byteLength;
  let offset = 2;

  while (offset < len) {
    // Skip any 0xFF fill bytes before marker code.
    while (offset < len && bytes[offset] === 0xff) {
      offset++;
    }
    if (offset >= len) {
      state.needsMoreData = true;
      break;
    }

    const marker = bytes[offset] ?? 0;
    offset++;

    // Standalone markers without length field.
    if (
      marker === 0x00 ||
      marker === 0x01 ||
      marker === 0xd8 ||
      (marker >= 0xd0 && marker <= 0xd7)
    ) {
      continue;
    }

    // Stop scanning at Start of Scan (SOS) or End of Image (EOI).
    if (marker === 0xda || marker === 0xd9) {
      state.needsMoreData = false;
      break;
    }

    if (offset + 2 > len) {
      state.needsMoreData = true;
      break;
    }

    const segLen = readUint16BE(bytes, offset);
    if (segLen < 2) {
      // Malformed JPEG segment length.
      break;
    }

    const segDataStart = offset + 2;
    const segEnd = offset + segLen;
    const availableEnd = Math.min(len, segEnd);

    if (isJpegSofMarker(marker)) {
      if (marker === 0xc2 || marker === 0xca) {
        state.isProgressive = true;
      }
      if (segDataStart + 5 <= availableEnd) {
        const h = readUint16BE(bytes, segDataStart + 1);
        const w = readUint16BE(bytes, segDataStart + 3);
        if (isNull(state.width) && isNull(state.height)) {
          state.width = w;
          state.height = h;
        }
      }
    } else if (marker === 0xe1) {
      state.hasMetadata = true;
      if (
        segDataStart + 6 <= availableEnd &&
        matchAsciiAt(bytes, segDataStart, 'Exif\0\0')
      ) {
        state.hasExif = true;
        if (segEnd <= len) {
          const parsedOrientation = parseTiffOrientation(
            bytes,
            segDataStart + 6,
            availableEnd,
          );
          if (parsedOrientation !== 1) {
            state.orientation = parsedOrientation;
          }
        }
      } else if (
        segDataStart + 29 <= availableEnd &&
        matchAsciiAt(bytes, segDataStart, 'http://ns.adobe.com/xap/1.0/\0')
      ) {
        state.hasXmp = true;
      }
    } else if (marker === 0xe2) {
      state.hasMetadata = true;
      if (
        segDataStart + 12 <= availableEnd &&
        matchAsciiAt(bytes, segDataStart, 'ICC_PROFILE\0')
      ) {
        state.hasIcc = true;
        const detected = detectColorSpaceFromIccBytes(
          bytes,
          segDataStart + 12,
          availableEnd,
        );
        if (detected === 'display-p3') {
          state.colorSpace = 'display-p3';
        } else if (detected === 'srgb' && state.colorSpace === 'unknown') {
          state.colorSpace = 'srgb';
        }
      }
    } else if ((marker >= 0xe3 && marker <= 0xef) || marker === 0xfe) {
      state.hasMetadata = true;
    }

    if (segEnd > len) {
      state.needsMoreData = true;
      break;
    }

    offset = segEnd;
  }

  return state;
}

function parsePng(bytes: Uint8Array): ParsedHeaderState {
  const state = createEmptyParsedState('png', 'image/png');
  const len = bytes.byteLength;
  let offset = 8;

  while (offset + 8 <= len) {
    const chunkLen = readUint32BE(bytes, offset);
    if (chunkLen > 0x7fff_ffff) {
      break;
    }

    const chunkType = readAscii(bytes, offset + 4, 4);
    const dataStart = offset + 8;
    const dataEnd = dataStart + chunkLen;
    const chunkEnd = dataEnd + 4;

    if (chunkType === 'IHDR') {
      if (dataStart + 13 > len) {
        state.needsMoreData = true;
        break;
      }
      state.width = readUint32BE(bytes, dataStart);
      state.height = readUint32BE(bytes, dataStart + 4);
      const colorType = bytes[dataStart + 9] ?? 0;
      if (colorType === 4 || colorType === 6) {
        state.hasAlpha = true;
      }
    } else if (chunkType === 'IDAT' || chunkType === 'IEND') {
      state.needsMoreData = false;
      break;
    } else {
      if (chunkEnd > len) {
        state.needsMoreData = true;
        break;
      }

      if (chunkType === 'tRNS') {
        state.hasAlpha = true;
      } else if (chunkType === 'iCCP') {
        state.hasIcc = true;
        state.hasMetadata = true;
        const detected = detectColorSpaceFromIccBytes(bytes, dataStart, dataEnd);
        if (detected === 'display-p3') {
          state.colorSpace = 'display-p3';
        } else if (detected === 'srgb' && state.colorSpace === 'unknown') {
          state.colorSpace = 'srgb';
        }
      } else if (chunkType === 'eXIf') {
        state.hasExif = true;
        state.hasMetadata = true;
        const orientation = parseTiffOrientation(bytes, dataStart, dataEnd);
        if (orientation !== 1) {
          state.orientation = orientation;
        }
      } else if (
        chunkType === 'tEXt' ||
        chunkType === 'zTXt' ||
        chunkType === 'iTXt'
      ) {
        state.hasMetadata = true;
        if (
          chunkType === 'iTXt' &&
          containsAsciiCaseInsensitive(
            bytes,
            dataStart,
            dataEnd,
            'xml:com.adobe.xmp',
          )
        ) {
          state.hasXmp = true;
        }
      } else if (chunkType === 'acTL') {
        state.isAnimated = true;
      }
    }

    if (chunkEnd > len) {
      state.needsMoreData = true;
      break;
    }
    offset = chunkEnd;
  }

  if (offset + 8 > len && isNull(state.width)) {
    state.needsMoreData = true;
  }

  return state;
}

function parseWebp(bytes: Uint8Array): ParsedHeaderState {
  const state = createEmptyParsedState('webp', 'image/webp');
  const len = bytes.byteLength;
  let offset = 12;

  while (offset + 8 <= len) {
    const fourCC = readAscii(bytes, offset, 4);
    const chunkSize = readUint32LE(bytes, offset + 4);
    const dataStart = offset + 8;
    const dataEnd = dataStart + chunkSize;
    const paddedSize = chunkSize + (chunkSize % 2);
    const nextOffset = dataStart + paddedSize;

    if (fourCC === 'VP8 ') {
      if (dataStart + 10 > len) {
        state.needsMoreData = true;
        break;
      }
      const isKeyframe = ((bytes[dataStart] ?? 0) & 0x01) === 0;
      if (
        isKeyframe &&
        bytes[dataStart + 3] === 0x9d &&
        bytes[dataStart + 4] === 0x01 &&
        bytes[dataStart + 5] === 0x2a
      ) {
        state.width = readUint16LE(bytes, dataStart + 6) & 0x3fff;
        state.height = readUint16LE(bytes, dataStart + 8) & 0x3fff;
      }
    } else if (fourCC === 'VP8L') {
      if (dataStart + 5 > len) {
        state.needsMoreData = true;
        break;
      }
      if (bytes[dataStart] === 0x2f) {
        const bits = readUint32LE(bytes, dataStart + 1);
        state.width = (bits & 0x3fff) + 1;
        state.height = ((bits >> 14) & 0x3fff) + 1;
        if (((bits >> 28) & 1) === 1) {
          state.hasAlpha = true;
        }
      }
    } else if (fourCC === 'VP8X') {
      if (dataStart + 10 > len) {
        state.needsMoreData = true;
        break;
      }
      const flags = bytes[dataStart] ?? 0;
      if ((flags & 0x20) !== 0) {
        state.hasIcc = true;
        state.hasMetadata = true;
      }
      if ((flags & 0x10) !== 0) {
        state.hasAlpha = true;
      }
      if ((flags & 0x08) !== 0) {
        state.hasExif = true;
        state.hasMetadata = true;
      }
      if ((flags & 0x04) !== 0) {
        state.hasXmp = true;
        state.hasMetadata = true;
      }
      if ((flags & 0x02) !== 0) {
        state.isAnimated = true;
      }
      const wMinus1 =
        (bytes[dataStart + 4] ?? 0) |
        ((bytes[dataStart + 5] ?? 0) << 8) |
        ((bytes[dataStart + 6] ?? 0) << 16);
      const hMinus1 =
        (bytes[dataStart + 7] ?? 0) |
        ((bytes[dataStart + 8] ?? 0) << 8) |
        ((bytes[dataStart + 9] ?? 0) << 16);
      state.width = wMinus1 + 1;
      state.height = hMinus1 + 1;
    } else if (fourCC === 'ANIM') {
      state.isAnimated = true;
    } else if (fourCC === 'ALPH') {
      state.hasAlpha = true;
    } else if (fourCC === 'EXIF') {
      state.hasExif = true;
      state.hasMetadata = true;
      if (dataEnd <= len) {
        const orientation = parseTiffOrientation(bytes, dataStart, dataEnd);
        if (orientation !== 1) {
          state.orientation = orientation;
        }
      } else {
        state.needsMoreData = true;
      }
    } else if (fourCC === 'XMP ') {
      state.hasXmp = true;
      state.hasMetadata = true;
    } else if (fourCC === 'ICCP') {
      state.hasIcc = true;
      state.hasMetadata = true;
      const availableEnd = Math.min(len, dataEnd);
      const detected = detectColorSpaceFromIccBytes(
        bytes,
        dataStart,
        availableEnd,
      );
      if (detected === 'display-p3') {
        state.colorSpace = 'display-p3';
      } else if (detected === 'srgb' && state.colorSpace === 'unknown') {
        state.colorSpace = 'srgb';
      }
      if (dataEnd > len) {
        state.needsMoreData = true;
      }
    }

    if (nextOffset <= offset) {
      break;
    }
    if (nextOffset > len) {
      // Wait for more bytes only if we still lack dimensions or metadata chunks.
      if (isNull(state.width)) {
        state.needsMoreData = true;
      }
      break;
    }
    offset = nextOffset;
  }

  return state;
}

function skipGifSubBlocks(bytes: Uint8Array, startOffset: number): number {
  let offset = startOffset;
  const len = bytes.byteLength;
  while (offset < len) {
    const blockSize = bytes[offset++] ?? 0;
    if (blockSize === 0) {
      return offset;
    }
    offset += blockSize;
  }
  return len + 1;
}

function parseGif(bytes: Uint8Array): ParsedHeaderState {
  const state = createEmptyParsedState('gif', 'image/gif');
  const len = bytes.byteLength;
  if (len < 13) {
    state.needsMoreData = true;
    return state;
  }

  state.width = readUint16LE(bytes, 6);
  state.height = readUint16LE(bytes, 8);
  state.hasAlpha = true;

  const packed = bytes[10] ?? 0;
  const hasGct = (packed & 0x80) !== 0;
  const gctSize = hasGct ? 3 * (1 << ((packed & 0x07) + 1)) : 0;

  let offset = 13 + gctSize;
  let imageCount = 0;

  while (offset < len) {
    const introducer = bytes[offset++] ?? 0;
    if (introducer === 0x3b) {
      state.needsMoreData = false;
      break;
    }
    if (introducer === 0x2c) {
      imageCount++;
      if (imageCount >= 2) {
        state.isAnimated = true;
        state.needsMoreData = false;
        break;
      }
      if (offset + 9 > len) {
        state.needsMoreData = true;
        break;
      }
      const lctPacked = bytes[offset + 8] ?? 0;
      const hasLct = (lctPacked & 0x80) !== 0;
      const lctSize = hasLct ? 3 * (1 << ((lctPacked & 0x07) + 1)) : 0;
      offset += 9 + lctSize;
      if (offset >= len) {
        state.needsMoreData = true;
        break;
      }
      // Skip LZW minimum code size byte and image data sub-blocks.
      offset += 1;
      offset = skipGifSubBlocks(bytes, offset);
      if (offset > len) {
        state.needsMoreData = true;
        break;
      }
    } else if (introducer === 0x21) {
      if (offset >= len) {
        state.needsMoreData = true;
        break;
      }
      const label = bytes[offset] ?? 0;
      offset += 1;

      // Detect NETSCAPE2.0 / ANIMEXTS1.0 even when frame 1 exceeds the slice cap.
      if (label === 0xff) {
        if (offset >= len) {
          state.needsMoreData = true;
          break;
        }
        const appBlockSize = bytes[offset] ?? 0;
        if (appBlockSize === 11) {
          if (offset + 1 + 11 > len) {
            state.needsMoreData = true;
            break;
          }
          if (
            matchAsciiAt(bytes, offset + 1, 'NETSCAPE2.0') ||
            matchAsciiAt(bytes, offset + 1, 'ANIMEXTS1.0')
          ) {
            state.isAnimated = true;
            state.needsMoreData = false;
            break;
          }
        }
      }

      offset = skipGifSubBlocks(bytes, offset);
      if (offset > len) {
        state.needsMoreData = true;
        break;
      }
    } else {
      break;
    }
  }

  return state;
}

function parseBmp(bytes: Uint8Array): ParsedHeaderState {
  const state = createEmptyParsedState('bmp', 'image/bmp');
  if (bytes.byteLength < 26) {
    state.needsMoreData = true;
    return state;
  }

  const dibSize = readUint32LE(bytes, 14);
  if (dibSize >= 12) {
    if (dibSize === 12) {
      state.width = readUint16LE(bytes, 18);
      state.height = readUint16LE(bytes, 20);
    } else {
      state.width = readInt32LE(bytes, 18);
      state.height = Math.abs(readInt32LE(bytes, 22));
    }
  }
  return state;
}

function parseIsobmff(bytes: Uint8Array): ParsedHeaderState | null {
  if (bytes.byteLength < 12 || !matchAsciiAt(bytes, 4, 'ftyp')) {
    return null;
  }

  const boxSize = readUint32BE(bytes, 0);
  const limit =
    boxSize >= 12 ? Math.min(bytes.byteLength, boxSize) : bytes.byteLength;
  const brands: string[] = [];

  if (limit >= 12) {
    brands.push(readAscii(bytes, 8, 4).toLowerCase());
  }
  for (let offset = 16; offset + 4 <= limit; offset += 4) {
    brands.push(readAscii(bytes, offset, 4).toLowerCase());
  }

  if (brands.includes('avis')) {
    const state = createEmptyParsedState('avif', 'image/avif');
    state.isAnimated = true;
    return state;
  }
  if (brands.includes('avif')) {
    return createEmptyParsedState('avif', 'image/avif');
  }
  for (const brand of brands) {
    if (HEIC_BRANDS.has(brand)) {
      return createEmptyParsedState('heic', 'image/heic');
    }
  }

  return null;
}

function isSvgTextPrefix(bytes: Uint8Array): boolean {
  const maxPrefix = Math.min(bytes.byteLength, 8192);
  let pos = 0;

  // Skip optional UTF-8 BOM.
  if (
    maxPrefix >= 3 &&
    bytes[0] === 0xef &&
    bytes[1] === 0xbb &&
    bytes[2] === 0xbf
  ) {
    pos = 3;
  }

  const text = new TextDecoder('utf-8', { fatal: false }).decode(
    bytes.subarray(pos, maxPrefix),
  );
  const lower = text.toLowerCase();
  let idx = 0;

  while (idx < lower.length) {
    while (idx < lower.length && /\s/.test(lower[idx] ?? '')) {
      idx++;
    }
    if (lower.startsWith('<?xml', idx)) {
      const endPi = lower.indexOf('?>', idx + 5);
      if (endPi === -1) {
        return false;
      }
      idx = endPi + 2;
      continue;
    }
    if (lower.startsWith('<!--', idx)) {
      const endComment = lower.indexOf('-->', idx + 4);
      if (endComment === -1) {
        return false;
      }
      idx = endComment + 3;
      continue;
    }
    if (lower.startsWith('<!doctype', idx)) {
      const endDoctype = lower.indexOf('>', idx + 9);
      if (endDoctype === -1) {
        return false;
      }
      idx = endDoctype + 1;
      continue;
    }
    break;
  }

  if (!lower.startsWith('<svg', idx)) {
    return false;
  }
  const afterTag = lower[idx + 4];
  return (
    afterTag === undefined ||
    afterTag === '>' ||
    afterTag === '/' ||
    /\s/.test(afterTag)
  );
}

function parseHeaderBytes(
  bytes: Uint8Array,
  claimedMimeType: string,
): ParsedHeaderState {
  const len = bytes.byteLength;

  if (len >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return parseJpeg(bytes);
  }

  if (
    len >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return parsePng(bytes);
  }

  if (len >= 12 && matchAsciiAt(bytes, 0, 'RIFF') && matchAsciiAt(bytes, 8, 'WEBP')) {
    return parseWebp(bytes);
  }

  if (len >= 6 && (matchAsciiAt(bytes, 0, 'GIF87a') || matchAsciiAt(bytes, 0, 'GIF89a'))) {
    return parseGif(bytes);
  }

  if (len >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return parseBmp(bytes);
  }

  const isobmff = parseIsobmff(bytes);
  if (!isNull(isobmff)) {
    return isobmff;
  }

  const normalizedMime = claimedMimeType.toLowerCase().split(';')[0]?.trim() ?? '';
  if (isSvgTextPrefix(bytes) || normalizedMime === 'image/svg+xml') {
    return createEmptyParsedState('svg', 'image/svg+xml');
  }

  return createEmptyParsedState('unknown', 'application/octet-stream');
}

function concatUint8Arrays(a: Uint8Array, b: Uint8Array): Uint8Array {
  const merged = new Uint8Array(a.byteLength + b.byteLength);
  merged.set(a, 0);
  merged.set(b, a.byteLength);
  return merged;
}

export async function inspectImageBytes(
  file: File,
  fileReader: FileSliceReaderPort,
): Promise<ImageInspection> {
  const claimedMimeType = isString(file.type) ? file.type : '';
  const fileSize = file.size;

  if (fileSize === 0) {
    return {
      ...createFallbackInspection(file, false),
      fileSize: 0,
      bytesInspected: 0,
    };
  }

  const maxToRead = Math.min(fileSize, MAX_INSPECT_BYTES);
  let buffer: Uint8Array;

  try {
    buffer = await fileReader.readSlice(
      file,
      0,
      Math.min(maxToRead, INITIAL_SLICE_BYTES),
    );
  } catch {
    return createFallbackInspection(file, true);
  }

  let parsed = parseHeaderBytes(buffer, claimedMimeType);

  while (parsed.needsMoreData && buffer.byteLength < maxToRead) {
    const nextEnd = Math.min(
      maxToRead,
      Math.max(buffer.byteLength * 2, buffer.byteLength + INITIAL_SLICE_BYTES),
    );
    if (nextEnd <= buffer.byteLength) {
      break;
    }

    let nextSlice: Uint8Array;
    try {
      nextSlice = await fileReader.readSlice(file, buffer.byteLength, nextEnd);
    } catch {
      return createFallbackInspection(file, true);
    }

    if (nextSlice.byteLength === 0) {
      break;
    }

    buffer = concatUint8Arrays(buffer, nextSlice);
    parsed = parseHeaderBytes(buffer, claimedMimeType);
  }

  const shouldSwapDimensions =
    parsed.orientation === 5 ||
    parsed.orientation === 6 ||
    parsed.orientation === 7 ||
    parsed.orientation === 8;

  const orientedWidth =
    !isNull(parsed.width) && !isNull(parsed.height)
      ? shouldSwapDimensions
        ? parsed.height
        : parsed.width
      : null;

  const orientedHeight =
    !isNull(parsed.width) && !isNull(parsed.height)
      ? shouldSwapDimensions
        ? parsed.width
        : parsed.height
      : null;

  return {
    format: parsed.format,
    mimeType: parsed.mimeType,
    claimedMimeType,
    bytesInspected: buffer.byteLength,
    fileSize,
    width: parsed.width,
    height: parsed.height,
    orientedWidth,
    orientedHeight,
    orientation: parsed.orientation,
    hasAlpha: parsed.hasAlpha,
    isAnimated: parsed.isAnimated,
    isProgressive: parsed.isProgressive,
    hasMetadata: parsed.hasMetadata,
    hasExif: parsed.hasExif,
    hasIcc: parsed.hasIcc,
    hasXmp: parsed.hasXmp,
    colorSpace: parsed.colorSpace,
    unreadable: false,
  };
}
