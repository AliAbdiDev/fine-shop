export function concatBytes(...parts: readonly Uint8Array[]): Uint8Array {
  let total = 0;
  for (const part of parts) {
    total += part.byteLength;
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    merged.set(part, offset);
    offset += part.byteLength;
  }
  return merged;
}

function asciiBytes(text: string): Uint8Array {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    out[i] = text.charCodeAt(i) & 0xff;
  }
  return out;
}

function uint16BE(value: number): Uint8Array {
  return new Uint8Array([(value >> 8) & 0xff, value & 0xff]);
}

function uint16LE(value: number): Uint8Array {
  return new Uint8Array([value & 0xff, (value >> 8) & 0xff]);
}

function uint32BE(value: number): Uint8Array {
  return new Uint8Array([
    (value >>> 24) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 8) & 0xff,
    value & 0xff,
  ]);
}

function uint32LE(value: number): Uint8Array {
  return new Uint8Array([
    value & 0xff,
    (value >>> 8) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 24) & 0xff,
  ]);
}

function int32LE(value: number): Uint8Array {
  return uint32LE(value | 0);
}

export function makeFile(
  data: Uint8Array | string,
  name: string,
  type = '',
  lastModified = 1_700_000_000_000,
): File {
  const bytes =
    typeof data === 'string' ? new TextEncoder().encode(data) : data;
  return new File([new Uint8Array(bytes)], name, { type, lastModified });
}

export function makeSparseLargeFile(
  name: string,
  virtualSize: number,
  type = '',
  lastModified = 1_700_000_000_000,
): File {
  const file = new File([new Uint8Array(0)], name, { type, lastModified });
  Object.defineProperty(file, 'size', {
    value: virtualSize,
    configurable: true,
  });
  return file;
}

function buildTiffOrientationPayload(
  orientation: number,
  littleEndian = true,
): Uint8Array {
  const buf = new Uint8Array(26);
  // Byte order marker ('II' or 'MM')
  buf[0] = littleEndian ? 0x49 : 0x4d;
  buf[1] = littleEndian ? 0x49 : 0x4d;

  const set16 = (offset: number, v: number) => {
    const b = littleEndian ? uint16LE(v) : uint16BE(v);
    buf.set(b, offset);
  };
  const set32 = (offset: number, v: number) => {
    const b = littleEndian ? uint32LE(v) : uint32BE(v);
    buf.set(b, offset);
  };

  set16(2, 0x002a); // TIFF magic
  set32(4, 8); // IFD0 offset
  set16(8, 1); // 1 IFD entry
  set16(10, 0x0112); // Orientation tag
  set16(12, 3); // SHORT type
  set32(14, 1); // count = 1
  set16(18, orientation); // value
  set32(22, 0); // next IFD offset = 0
  return buf;
}

export interface JpegFixtureOptions {
  readonly width?: number;
  readonly height?: number;
  readonly progressive?: boolean;
  readonly orientation?: number;
  readonly littleEndianExif?: boolean;
  readonly exifThumbnail?: { readonly width: number; readonly height: number };
  readonly iccProfile?: 'display-p3' | 'srgb' | null;
  readonly xmp?: boolean;
  readonly comPaddingBytes?: number;
  readonly includeSos?: boolean;
  readonly trailingPayloadBytes?: number;
}

export function buildJpegBytes(options: JpegFixtureOptions = {}): Uint8Array {
  const width = options.width ?? 800;
  const height = options.height ?? 600;
  const parts: Uint8Array[] = [new Uint8Array([0xff, 0xd8])];

  if (options.orientation !== undefined || options.exifThumbnail !== undefined) {
    const tiff = buildTiffOrientationPayload(
      options.orientation ?? 1,
      options.littleEndianExif ?? true,
    );
    const thumbParts: Uint8Array[] = [];
    if (options.exifThumbnail) {
      const thumbSof = concatBytes(
        new Uint8Array([8]),
        uint16BE(options.exifThumbnail.height),
        uint16BE(options.exifThumbnail.width),
        new Uint8Array([3, 1, 0x11, 0, 2, 0x11, 1, 3, 0x11, 1]),
      );
      thumbParts.push(
        new Uint8Array([0xff, 0xd8, 0xff, 0xc0]),
        uint16BE(thumbSof.byteLength + 2),
        thumbSof,
        new Uint8Array([0xff, 0xd9]),
      );
    }
    const payload = concatBytes(asciiBytes('Exif\0\0'), tiff, ...thumbParts);
    parts.push(
      new Uint8Array([0xff, 0xe1]),
      uint16BE(payload.byteLength + 2),
      payload,
    );
  }

  if (options.xmp) {
    const xmpPayload = concatBytes(
      asciiBytes('http://ns.adobe.com/xap/1.0/\0'),
      asciiBytes('<x:xmpmeta/>'),
    );
    parts.push(
      new Uint8Array([0xff, 0xe1]),
      uint16BE(xmpPayload.byteLength + 2),
      xmpPayload,
    );
  }

  if (options.iccProfile) {
    const label =
      options.iccProfile === 'display-p3'
        ? 'Display P3'
        : 'sRGB IEC61966-2.1';
    const iccPayload = concatBytes(
      asciiBytes('ICC_PROFILE\0'),
      new Uint8Array([1, 1]),
      asciiBytes(label),
    );
    parts.push(
      new Uint8Array([0xff, 0xe2]),
      uint16BE(iccPayload.byteLength + 2),
      iccPayload,
    );
  }

  if (options.comPaddingBytes && options.comPaddingBytes > 0) {
    let remaining = options.comPaddingBytes;
    while (remaining > 0) {
      const chunkPayloadSize = Math.min(remaining, 60_000);
      parts.push(
        new Uint8Array([0xff, 0xfe]),
        uint16BE(chunkPayloadSize + 2),
        new Uint8Array(chunkPayloadSize),
      );
      remaining -= chunkPayloadSize;
    }
  }

  const sofMarker = options.progressive ? 0xc2 : 0xc0;
  // SOF frame: precision (1B) + height (2B) + width (2B) + 3 components (1 + 3*3 = 10B)
  const sofPayload = concatBytes(
    new Uint8Array([8]),
    uint16BE(height),
    uint16BE(width),
    new Uint8Array([3, 1, 0x11, 0, 2, 0x11, 1, 3, 0x11, 1]),
  );
  parts.push(
    new Uint8Array([0xff, sofMarker]),
    uint16BE(sofPayload.byteLength + 2),
    sofPayload,
  );

  if (options.includeSos ?? true) {
    parts.push(new Uint8Array([0xff, 0xda, 0x00, 0x08, 1, 1, 0, 0, 0x3f, 0]));
    if (options.trailingPayloadBytes && options.trailingPayloadBytes > 0) {
      parts.push(new Uint8Array(options.trailingPayloadBytes));
    }
    parts.push(new Uint8Array([0xff, 0xd9]));
  }

  return concatBytes(...parts);
}

function buildPngChunk(type: string, data: Uint8Array): Uint8Array {
  return concatBytes(
    uint32BE(data.byteLength),
    asciiBytes(type),
    data,
    new Uint8Array(4),
  );
}

export interface PngFixtureOptions {
  readonly width?: number;
  readonly height?: number;
  readonly colorType?: number;
  readonly trns?: boolean;
  readonly iccProfile?: 'display-p3' | 'srgb' | null;
  readonly exifOrientation?: number;
  readonly textMetadata?: boolean;
  readonly xmpItxt?: boolean;
  readonly animated?: boolean;
  readonly idatSize?: number;
}

export function buildPngBytes(options: PngFixtureOptions = {}): Uint8Array {
  const signature = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);

  const ihdrData = concatBytes(
    uint32BE(options.width ?? 640),
    uint32BE(options.height ?? 480),
    new Uint8Array([8, options.colorType ?? 2, 0, 0, 0]),
  );

  const chunks: Uint8Array[] = [signature, buildPngChunk('IHDR', ihdrData)];

  if (options.animated) {
    chunks.push(buildPngChunk('acTL', concatBytes(uint32BE(2), uint32BE(0))));
  }

  if (options.trns) {
    chunks.push(buildPngChunk('tRNS', new Uint8Array([0x00, 0xff])));
  }

  if (options.iccProfile) {
    const label =
      options.iccProfile === 'display-p3' ? 'Display P3' : 'sRGB';
    chunks.push(
      buildPngChunk(
        'iCCP',
        concatBytes(asciiBytes(label), new Uint8Array([0, 0])),
      ),
    );
  }

  if (options.exifOrientation !== undefined) {
    chunks.push(
      buildPngChunk(
        'eXIf',
        buildTiffOrientationPayload(options.exifOrientation, true),
      ),
    );
  }

  if (options.textMetadata) {
    chunks.push(buildPngChunk('tEXt', asciiBytes('Author\0FineShop')));
  }

  if (options.xmpItxt) {
    chunks.push(
      buildPngChunk('iTXt', asciiBytes('XML:com.adobe.xmp\0\0\0\0\0<xmp/>')),
    );
  }

  chunks.push(
    buildPngChunk('IDAT', new Uint8Array(options.idatSize ?? 16)),
    buildPngChunk('IEND', new Uint8Array(0)),
  );

  return concatBytes(...chunks);
}

export function buildSilentPngPayload(width = 100, height = 100): Uint8Array {
  return buildPngBytes({ width, height, colorType: 6, idatSize: 32 });
}

function buildRiffChunk(fourCC: string, data: Uint8Array): Uint8Array {
  const padding = data.byteLength % 2 === 1 ? new Uint8Array([0]) : new Uint8Array(0);
  return concatBytes(asciiBytes(fourCC), uint32LE(data.byteLength), data, padding);
}

export interface WebpFixtureOptions {
  readonly mode?: 'vp8' | 'vp8l' | 'vp8x';
  readonly width?: number;
  readonly height?: number;
  readonly hasAlpha?: boolean;
  readonly animated?: boolean;
  readonly exifOrientation?: number;
  readonly xmp?: boolean;
  readonly iccProfile?: 'display-p3' | 'srgb' | null;
  readonly payloadPadding?: number;
}

export function buildWebpBytes(options: WebpFixtureOptions = {}): Uint8Array {
  const mode = options.mode ?? 'vp8';
  const width = options.width ?? 800;
  const height = options.height ?? 600;
  const chunks: Uint8Array[] = [];

  if (mode === 'vp8') {
    const vp8Data = new Uint8Array(12 + (options.payloadPadding ?? 0));
    vp8Data[0] = 0x00; // keyframe
    vp8Data[3] = 0x9d;
    vp8Data[4] = 0x01;
    vp8Data[5] = 0x2a;
    vp8Data.set(uint16LE(width & 0x3fff), 6);
    vp8Data.set(uint16LE(height & 0x3fff), 8);
    chunks.push(buildRiffChunk('VP8 ', vp8Data));
  } else if (mode === 'vp8l') {
    const wMinus1 = (width - 1) & 0x3fff;
    const hMinus1 = (height - 1) & 0x3fff;
    const alphaBit = options.hasAlpha ? 1 : 0;
    const bits = wMinus1 | (hMinus1 << 14) | (alphaBit << 28);
    const vp8lData = concatBytes(
      new Uint8Array([0x2f]),
      uint32LE(bits >>> 0),
      new Uint8Array(options.payloadPadding ?? 8),
    );
    chunks.push(buildRiffChunk('VP8L', vp8lData));
  } else {
    let flags = 0;
    if (options.iccProfile) flags |= 0x20;
    if (options.hasAlpha) flags |= 0x10;
    if (options.exifOrientation !== undefined) flags |= 0x08;
    if (options.xmp) flags |= 0x04;
    if (options.animated) flags |= 0x02;

    const wMinus1 = width - 1;
    const hMinus1 = height - 1;
    const vp8xData = new Uint8Array([
      flags,
      0,
      0,
      0,
      wMinus1 & 0xff,
      (wMinus1 >> 8) & 0xff,
      (wMinus1 >> 16) & 0xff,
      hMinus1 & 0xff,
      (hMinus1 >> 8) & 0xff,
      (hMinus1 >> 16) & 0xff,
    ]);
    chunks.push(buildRiffChunk('VP8X', vp8xData));

    if (options.iccProfile) {
      const label =
        options.iccProfile === 'display-p3' ? 'Display P3' : 'sRGB';
      chunks.push(buildRiffChunk('ICCP', asciiBytes(label)));
    }
    if (options.animated) {
      chunks.push(buildRiffChunk('ANIM', new Uint8Array(6)));
    }
    if (options.exifOrientation !== undefined) {
      chunks.push(
        buildRiffChunk(
          'EXIF',
          buildTiffOrientationPayload(options.exifOrientation, true),
        ),
      );
    }
    if (options.xmp) {
      chunks.push(buildRiffChunk('XMP ', asciiBytes('<x:xmpmeta/>')));
    }
    if (options.payloadPadding && options.payloadPadding > 0) {
      chunks.push(buildRiffChunk('VP8 ', new Uint8Array(options.payloadPadding)));
    }
  }

  const body = concatBytes(...chunks);
  return concatBytes(
    asciiBytes('RIFF'),
    uint32LE(4 + body.byteLength),
    asciiBytes('WEBP'),
    body,
  );
}

export function buildGifBytes(options: {
  readonly version?: 'GIF87a' | 'GIF89a';
  readonly width?: number;
  readonly height?: number;
  readonly frames?: number;
  readonly appExtension?: 'NETSCAPE2.0' | 'ANIMEXTS1.0' | null;
  readonly frameSubBlockPadding?: number;
} = {}): Uint8Array {
  const version = options.version ?? 'GIF89a';
  const width = options.width ?? 320;
  const height = options.height ?? 240;
  const frames = options.frames ?? 1;

  const parts: Uint8Array[] = [
    asciiBytes(version),
    uint16LE(width),
    uint16LE(height),
    new Uint8Array([0x00, 0x00, 0x00]), // No GCT
  ];

  if (options.appExtension) {
    // Application Extension block (0x21 0xFF 0x0B <11-byte id> 0x03 0x01 0x00 0x00 0x00)
    parts.push(
      new Uint8Array([0x21, 0xff, 0x0b]),
      asciiBytes(options.appExtension),
      new Uint8Array([0x03, 0x01, 0x00, 0x00, 0x00]),
    );
  }

  for (let i = 0; i < frames; i++) {
    if (version === 'GIF89a') {
      // Graphic Control Extension
      parts.push(new Uint8Array([0x21, 0xf9, 0x04, 0x00, 0x0a, 0x00, 0x00, 0x00]));
    }
    const subBlocks: Uint8Array[] = [];
    let remaining = options.frameSubBlockPadding ?? 0;
    while (remaining > 0) {
      const size = Math.min(remaining, 255);
      subBlocks.push(new Uint8Array([size]), new Uint8Array(size));
      remaining -= size;
    }
    // Image Descriptor + LZW min code size + optional padding sub-blocks + 1 sub-block + terminator
    parts.push(
      new Uint8Array([
        0x2c,
        0x00,
        0x00,
        0x00,
        0x00,
        ...uint16LE(width),
        ...uint16LE(height),
        0x00,
        0x02,
      ]),
      ...subBlocks,
      new Uint8Array([0x01, 0x00, 0x00]),
    );
  }

  parts.push(new Uint8Array([0x3b]));
  return concatBytes(...parts);
}

export function buildBmpBytes(width = 640, height = 480): Uint8Array {
  const header = new Uint8Array(54);
  header[0] = 0x42; // 'B'
  header[1] = 0x4d; // 'M'
  header.set(uint32LE(54), 2);
  header.set(uint32LE(54), 10);
  header.set(uint32LE(40), 14); // BITMAPINFOHEADER
  header.set(int32LE(width), 18);
  header.set(int32LE(height), 22);
  header.set(uint16LE(1), 26); // planes
  header.set(uint16LE(24), 28); // bpp
  return header;
}

export function buildIsobmffBytes(
  majorBrand: string,
  compatibleBrands: readonly string[] = [],
): Uint8Array {
  const boxSize = 16 + compatibleBrands.length * 4;
  return concatBytes(
    uint32BE(boxSize),
    asciiBytes('ftyp'),
    asciiBytes(majorBrand.padEnd(4, ' ').slice(0, 4)),
    uint32BE(0),
    ...compatibleBrands.map((b) => asciiBytes(b.padEnd(4, ' ').slice(0, 4))),
  );
}

export function buildSvgBytes(options: {
  readonly bom?: boolean;
  readonly xmlProlog?: boolean;
  readonly comment?: boolean;
  readonly doctype?: boolean;
  readonly uppercaseTag?: boolean;
} = {}): Uint8Array {
  const parts: string[] = [];
  if (options.xmlProlog) {
    parts.push('<?xml version="1.0" encoding="UTF-8"?>\n');
  }
  if (options.comment) {
    parts.push('<!-- vector icon -->\n');
  }
  if (options.doctype) {
    parts.push('<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n');
  }
  const tag = options.uppercaseTag ? 'SVG' : 'svg';
  parts.push(`<${tag} xmlns="http://www.w3.org/2000/svg" width="100" height="100"></${tag}>`);
  const utf8 = new TextEncoder().encode(parts.join(''));
  if (options.bom) {
    return concatBytes(new Uint8Array([0xef, 0xbb, 0xbf]), utf8);
  }
  return utf8;
}

export function buildHtmlBytes(): Uint8Array {
  return new TextEncoder().encode('<!DOCTYPE html><html><body>not an image</body></html>');
}
