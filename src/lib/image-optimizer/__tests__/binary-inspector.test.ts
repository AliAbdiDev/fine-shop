// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { FakeFileSliceReader } from './fake-ports';
import {
  buildBmpBytes,
  buildGifBytes,
  buildIsobmffBytes,
  buildJpegBytes,
  buildPngBytes,
  buildSvgBytes,
  buildWebpBytes,
  makeFile,
  makeSparseLargeFile,
} from './fixtures';
import {
  INITIAL_SLICE_BYTES,
  MAX_INSPECT_BYTES,
  inspectImageBytes,
} from '../core/binary-inspector';

describe('binary-inspector', () => {
  describe('bounded adaptive slice reading', () => {
    it('reads progressively past 64 KiB when JPEG SOF0 sits at ~100 KiB and never reads full multi-MB file', async () => {
      const jpegPrefix = buildJpegBytes({
        width: 1920,
        height: 1080,
        comPaddingBytes: 100_000,
      });
      const virtualSize = 10 * 1024 * 1024;
      const largeFile = makeSparseLargeFile(
        'multi-mb.jpg',
        virtualSize,
        'image/jpeg',
      );
      const reader = new FakeFileSliceReader();
      reader.registerVirtualBacking(largeFile, jpegPrefix);

      const inspection = await inspectImageBytes(largeFile, reader);

      expect(inspection.format).toBe('jpeg');
      expect(inspection.width).toBe(1920);
      expect(inspection.height).toBe(1080);
      expect(inspection.fileSize).toBe(virtualSize);
      expect(reader.readLog.length).toBeGreaterThan(1);
      expect(reader.readLog[0]?.end).toBe(INITIAL_SLICE_BYTES);
      expect(reader.maxReadEnd).toBeLessThanOrEqual(MAX_INSPECT_BYTES);
      expect(inspection.bytesInspected).toBeLessThanOrEqual(MAX_INSPECT_BYTES);
    });

    it('strictly caps reads at 512 KiB (524,288 bytes) when metadata exceeds 512 KiB', async () => {
      const hugeMetadataPrefix = buildJpegBytes({
        width: 3000,
        height: 2000,
        comPaddingBytes: 700_000,
      });
      const virtualSize = 25 * 1024 * 1024;
      const largeFile = makeSparseLargeFile(
        'huge-meta.jpg',
        virtualSize,
        'image/jpeg',
      );
      const reader = new FakeFileSliceReader();
      reader.registerVirtualBacking(largeFile, hugeMetadataPrefix);

      const inspection = await inspectImageBytes(largeFile, reader);

      expect(inspection.format).toBe('jpeg');
      expect(inspection.bytesInspected).toBe(MAX_INSPECT_BYTES);
      expect(reader.maxReadEnd).toBe(MAX_INSPECT_BYTES);
      expect(inspection.width).toBeNull();
      expect(inspection.height).toBeNull();
      expect(inspection.unreadable).toBe(false);
    });

    it('returns unreadable: true when FileSliceReader throws NotReadableError on initial slice', async () => {
      const file = makeFile(
        buildJpegBytes({ width: 100, height: 100 }),
        'unreadable.jpg',
        'image/jpeg',
      );
      const reader = new FakeFileSliceReader();
      reader.unreadableFiles.add(file);

      const inspection = await inspectImageBytes(file, reader);

      expect(inspection.unreadable).toBe(true);
      expect(inspection.format).toBe('unknown');
      expect(inspection.bytesInspected).toBe(0);
    });

    it('returns unreadable: true when NotReadableError occurs on subsequent progressive slice', async () => {
      const jpegPrefix = buildJpegBytes({
        width: 800,
        height: 600,
        comPaddingBytes: 100_000,
      });
      const file = makeFile(jpegPrefix, 'mid-fail.jpg', 'image/jpeg');
      const reader = new FakeFileSliceReader();
      reader.failOnSliceIndex = 1;

      const inspection = await inspectImageBytes(file, reader);

      expect(inspection.unreadable).toBe(true);
      expect(inspection.bytesInspected).toBe(0);
    });
  });

  describe('JPEG metadata, orientation, ICC, and progressive SOF', () => {
    it.each<{ orientation: number; swaps: boolean }>([
      { orientation: 1, swaps: false },
      { orientation: 2, swaps: false },
      { orientation: 3, swaps: false },
      { orientation: 4, swaps: false },
      { orientation: 5, swaps: true },
      { orientation: 6, swaps: true },
      { orientation: 7, swaps: true },
      { orientation: 8, swaps: true },
    ])(
      'parses EXIF orientation $orientation (swaps oriented dimensions: $swaps)',
      async ({ orientation, swaps }) => {
        const bytes = buildJpegBytes({
          width: 1200,
          height: 800,
          orientation,
          littleEndianExif: orientation % 2 === 0,
        });
        const file = makeFile(bytes, 'orient.jpg', 'image/jpeg');
        const inspection = await inspectImageBytes(
          file,
          new FakeFileSliceReader(),
        );

        expect(inspection.format).toBe('jpeg');
        expect(inspection.hasExif).toBe(true);
        expect(inspection.hasMetadata).toBe(true);
        expect(inspection.orientation).toBe(orientation);
        expect(inspection.width).toBe(1200);
        expect(inspection.height).toBe(800);
        expect(inspection.orientedWidth).toBe(swaps ? 800 : 1200);
        expect(inspection.orientedHeight).toBe(swaps ? 1200 : 800);
      },
    );

    it('skips embedded EXIF thumbnail SOF0 inside APP1 and reads real JPEG dimensions', async () => {
      const reader = new FakeFileSliceReader();
      const bytes = buildJpegBytes({
        width: 4000,
        height: 3000,
        orientation: 6,
        exifThumbnail: { width: 160, height: 120 },
      });
      const inspection = await inspectImageBytes(
        makeFile(bytes, 'with-exif-thumb.jpg', 'image/jpeg'),
        reader,
      );

      expect(inspection.format).toBe('jpeg');
      expect(inspection.width).toBe(4000);
      expect(inspection.height).toBe(3000);
      expect(inspection.orientation).toBe(6);
      expect(inspection.orientedWidth).toBe(3000);
      expect(inspection.orientedHeight).toBe(4000);
    });

    it('detects APP2 Display P3 ICC profile, XMP, and progressive SOF2 vs baseline SOF0', async () => {
      const reader = new FakeFileSliceReader();

      const p3Prog = makeFile(
        buildJpegBytes({
          width: 1000,
          height: 750,
          progressive: true,
          iccProfile: 'display-p3',
          xmp: true,
        }),
        'p3-prog.jpg',
        'image/jpeg',
      );
      const p3Inspection = await inspectImageBytes(p3Prog, reader);
      expect(p3Inspection.isProgressive).toBe(true);
      expect(p3Inspection.hasIcc).toBe(true);
      expect(p3Inspection.hasXmp).toBe(true);
      expect(p3Inspection.hasMetadata).toBe(true);
      expect(p3Inspection.colorSpace).toBe('display-p3');

      const srgbBase = makeFile(
        buildJpegBytes({
          width: 1000,
          height: 750,
          progressive: false,
          iccProfile: 'srgb',
        }),
        'srgb-base.jpg',
        'image/jpeg',
      );
      const srgbInspection = await inspectImageBytes(srgbBase, reader);
      expect(srgbInspection.isProgressive).toBe(false);
      expect(srgbInspection.hasIcc).toBe(true);
      expect(srgbInspection.colorSpace).toBe('srgb');
    });
  });

  describe('PNG chunks', () => {
    it('parses IHDR alpha, iCCP Display P3, eXIf orientation, and iTXt XMP', async () => {
      const reader = new FakeFileSliceReader();
      const pngBytes = buildPngBytes({
        width: 1024,
        height: 512,
        colorType: 6,
        iccProfile: 'display-p3',
        exifOrientation: 6,
        xmpItxt: true,
      });
      const inspection = await inspectImageBytes(
        makeFile(pngBytes, 'rich.png', 'image/png'),
        reader,
      );

      expect(inspection.format).toBe('png');
      expect(inspection.mimeType).toBe('image/png');
      expect(inspection.width).toBe(1024);
      expect(inspection.height).toBe(512);
      expect(inspection.orientation).toBe(6);
      expect(inspection.orientedWidth).toBe(512);
      expect(inspection.orientedHeight).toBe(1024);
      expect(inspection.hasAlpha).toBe(true);
      expect(inspection.hasIcc).toBe(true);
      expect(inspection.hasExif).toBe(true);
      expect(inspection.hasXmp).toBe(true);
      expect(inspection.hasMetadata).toBe(true);
      expect(inspection.colorSpace).toBe('display-p3');
      expect(inspection.isAnimated).toBe(false);
    });

    it('detects PNG tRNS alpha, tEXt metadata, and acTL animated APNG', async () => {
      const reader = new FakeFileSliceReader();
      const apng = buildPngBytes({
        width: 200,
        height: 200,
        colorType: 3,
        trns: true,
        textMetadata: true,
        animated: true,
      });
      const inspection = await inspectImageBytes(
        makeFile(apng, 'anim.png', 'image/png'),
        reader,
      );

      expect(inspection.hasAlpha).toBe(true);
      expect(inspection.hasMetadata).toBe(true);
      expect(inspection.isAnimated).toBe(true);
    });
  });

  describe('WebP containers', () => {
    it('parses lossy VP8, lossless VP8L with alpha, and extended VP8X with EXIF/XMP/ICCP/ANIM', async () => {
      const reader = new FakeFileSliceReader();

      const vp8 = await inspectImageBytes(
        makeFile(buildWebpBytes({ mode: 'vp8', width: 640, height: 360 }), 'a.webp'),
        reader,
      );
      expect(vp8.format).toBe('webp');
      expect(vp8.width).toBe(640);
      expect(vp8.height).toBe(360);
      expect(vp8.hasAlpha).toBe(false);
      expect(vp8.hasMetadata).toBe(false);

      const vp8l = await inspectImageBytes(
        makeFile(
          buildWebpBytes({
            mode: 'vp8l',
            width: 512,
            height: 256,
            hasAlpha: true,
          }),
          'b.webp',
        ),
        reader,
      );
      expect(vp8l.format).toBe('webp');
      expect(vp8l.width).toBe(512);
      expect(vp8l.height).toBe(256);
      expect(vp8l.hasAlpha).toBe(true);

      const vp8x = await inspectImageBytes(
        makeFile(
          buildWebpBytes({
            mode: 'vp8x',
            width: 1200,
            height: 900,
            hasAlpha: true,
            animated: true,
            exifOrientation: 8,
            xmp: true,
            iccProfile: 'display-p3',
          }),
          'c.webp',
        ),
        reader,
      );
      expect(vp8x.format).toBe('webp');
      expect(vp8x.width).toBe(1200);
      expect(vp8x.height).toBe(900);
      expect(vp8x.orientedWidth).toBe(900);
      expect(vp8x.orientedHeight).toBe(1200);
      expect(vp8x.hasAlpha).toBe(true);
      expect(vp8x.isAnimated).toBe(true);
      expect(vp8x.hasExif).toBe(true);
      expect(vp8x.hasXmp).toBe(true);
      expect(vp8x.hasIcc).toBe(true);
      expect(vp8x.colorSpace).toBe('display-p3');
    });
  });

  describe('GIF, BMP, HEIC/AVIF, SVG, and corrupted/truncated buffers', () => {
    it('distinguishes static GIF89a from multi-frame animated GIF89a and supports GIF87a', async () => {
      const reader = new FakeFileSliceReader();

      const staticGif = await inspectImageBytes(
        makeFile(buildGifBytes({ version: 'GIF89a', width: 300, height: 200, frames: 1 }), 's.gif'),
        reader,
      );
      expect(staticGif.format).toBe('gif');
      expect(staticGif.width).toBe(300);
      expect(staticGif.height).toBe(200);
      expect(staticGif.isAnimated).toBe(false);
      expect(staticGif.hasAlpha).toBe(true);

      const animGif = await inspectImageBytes(
        makeFile(buildGifBytes({ version: 'GIF89a', width: 300, height: 200, frames: 3 }), 'a.gif'),
        reader,
      );
      expect(animGif.format).toBe('gif');
      expect(animGif.isAnimated).toBe(true);

      const gif87 = await inspectImageBytes(
        makeFile(buildGifBytes({ version: 'GIF87a', width: 120, height: 80, frames: 1 }), 'old.gif'),
        reader,
      );
      expect(gif87.format).toBe('gif');
      expect(gif87.isAnimated).toBe(false);

      const netscapeLargeFrame = await inspectImageBytes(
        makeFile(
          buildGifBytes({
            version: 'GIF89a',
            width: 480,
            height: 270,
            frames: 1,
            appExtension: 'NETSCAPE2.0',
            frameSubBlockPadding: 70_000,
          }),
          'netscape-loop.gif',
        ),
        reader,
      );
      expect(netscapeLargeFrame.format).toBe('gif');
      expect(netscapeLargeFrame.width).toBe(480);
      expect(netscapeLargeFrame.height).toBe(270);
      expect(netscapeLargeFrame.isAnimated).toBe(true);

      const animExtsGif = await inspectImageBytes(
        makeFile(
          buildGifBytes({
            version: 'GIF89a',
            width: 240,
            height: 180,
            frames: 1,
            appExtension: 'ANIMEXTS1.0',
          }),
          'animexts.gif',
        ),
        reader,
      );
      expect(animExtsGif.format).toBe('gif');
      expect(animExtsGif.isAnimated).toBe(true);
    });

    it('parses BMP width and absolute value of negative top-down height', async () => {
      const reader = new FakeFileSliceReader();
      const bmp = await inspectImageBytes(
        makeFile(buildBmpBytes(800, -600), 'topdown.bmp', 'image/bmp'),
        reader,
      );
      expect(bmp.format).toBe('bmp');
      expect(bmp.mimeType).toBe('image/bmp');
      expect(bmp.width).toBe(800);
      expect(bmp.height).toBe(600);
    });

    it.each<{
      brand: string;
      compat: string[];
      expected: 'heic' | 'avif';
      isAnimated: boolean;
    }>([
      { brand: 'heic', compat: ['mif1'], expected: 'heic', isAnimated: false },
      { brand: 'heix', compat: [], expected: 'heic', isAnimated: false },
      { brand: 'mif1', compat: ['hevc'], expected: 'heic', isAnimated: false },
      { brand: 'avif', compat: ['mif1'], expected: 'avif', isAnimated: false },
      { brand: 'avis', compat: ['avif'], expected: 'avif', isAnimated: true },
      { brand: 'avif', compat: ['avis'], expected: 'avif', isAnimated: true },
    ])(
      'detects ISOBMFF ftyp major=$brand as $expected (animated: $isAnimated)',
      async ({ brand, compat, expected, isAnimated }) => {
        const reader = new FakeFileSliceReader();
        const bytes = buildIsobmffBytes(brand, compat);
        const inspection = await inspectImageBytes(
          makeFile(bytes, `sample.${expected}`),
          reader,
        );
        expect(inspection.format).toBe(expected);
        expect(inspection.mimeType).toBe(`image/${expected}`);
        expect(inspection.isAnimated).toBe(isAnimated);
      },
    );

    it('detects SVG with UTF-8 BOM, XML prolog, comments, doctype, and uppercase <SVG>', async () => {
      const reader = new FakeFileSliceReader();
      const svgBytes = buildSvgBytes({
        bom: true,
        xmlProlog: true,
        comment: true,
        doctype: true,
        uppercaseTag: true,
      });
      const inspection = await inspectImageBytes(
        makeFile(svgBytes, 'logo.jpg', 'image/jpeg'),
        reader,
      );
      expect(inspection.format).toBe('svg');
      expect(inspection.mimeType).toBe('image/svg+xml');
      expect(inspection.claimedMimeType).toBe('image/jpeg');
    });

    it('handles truncated and malformed headers safely without throwing', async () => {
      const reader = new FakeFileSliceReader();

      // Malformed JPEG segment length (< 2)
      const malformedJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x01, 0x00]);
      const jpegRes = await inspectImageBytes(
        makeFile(malformedJpeg, 'broken.jpg'),
        reader,
      );
      expect(jpegRes.format).toBe('jpeg');
      expect(jpegRes.width).toBeNull();

      // Truncated PNG before full IHDR
      const truncPng = new Uint8Array([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
      ]);
      const pngRes = await inspectImageBytes(
        makeFile(truncPng, 'trunc.png'),
        reader,
      );
      expect(pngRes.format).toBe('png');
      expect(pngRes.width).toBeNull();

      // Random corrupted garbage
      const garbage = new Uint8Array([0x12, 0x34, 0x56, 0x78, 0x9a, 0xbc]);
      const unknownRes = await inspectImageBytes(
        makeFile(garbage, 'garbage.bin'),
        reader,
      );
      expect(unknownRes.format).toBe('unknown');
      expect(unknownRes.mimeType).toBe('application/octet-stream');
    });
  });
});
