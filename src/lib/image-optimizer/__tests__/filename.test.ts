// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { buildOutputFilename } from '../core/filename';

describe('buildOutputFilename', () => {
  it.each<{
    label: string;
    input: string;
    ext: 'webp' | 'jpg';
    expected: string;
  }>([
    {
      label: 'preserves Persian / Unicode characters and swaps extension to webp',
      input: 'کفش-چرم.png',
      ext: 'webp',
      expected: 'کفش-چرم.webp',
    },
    {
      label: 'preserves Persian multi-dot filenames with jpg fallback extension',
      input: 'کیف.دستی.مجلسی.jpeg',
      ext: 'jpg',
      expected: 'کیف.دستی.مجلسی.jpg',
    },
    {
      label: 'preserves Unicode emoji and spaces safely',
      input: 'summer shoe 2026.HEIC',
      ext: 'webp',
      expected: 'summer shoe 2026.webp',
    },
    {
      label: 'preserves dotfiles without trailing extension',
      input: '.photo',
      ext: 'webp',
      expected: '.photo.webp',
    },
    {
      label: 'replaces extension on dotfiles that include an extension',
      input: '.photo.png',
      ext: 'webp',
      expected: '.photo.webp',
    },
    {
      label: 'preserves dotfile with jpg target extension',
      input: '.env',
      ext: 'jpg',
      expected: '.env.jpg',
    },
    {
      label: 'handles multi-dot filenames replacing only the last extension',
      input: 'product.v2.final.png',
      ext: 'webp',
      expected: 'product.v2.final.webp',
    },
    {
      label: 'appends extension when original filename has none',
      input: 'product-image',
      ext: 'webp',
      expected: 'product-image.webp',
    },
    {
      label: 'strips POSIX path traversal components',
      input: '../../etc/../../a.png',
      ext: 'webp',
      expected: 'a.webp',
    },
    {
      label: 'strips Windows path traversal and backslashes',
      input: '..\\..\\Users\\admin\\photo.jpg',
      ext: 'webp',
      expected: 'photo.webp',
    },
    {
      label: 'strips traversal sequences embedded inside filename',
      input: '..secret..photo.png',
      ext: 'jpg',
      expected: 'secretphoto.jpg',
    },
    {
      label: 'strips null bytes and ASCII control characters',
      input: 'shoe\0\x01\x1f\x7f-pic.png',
      ext: 'webp',
      expected: 'shoe-pic.webp',
    },
    {
      label: 'falls back to image.<ext> for empty string',
      input: '',
      ext: 'webp',
      expected: 'image.webp',
    },
    {
      label: 'falls back to image.<ext> for whitespace-only input',
      input: '   \t\n  ',
      ext: 'jpg',
      expected: 'image.jpg',
    },
    {
      label: 'falls back to image.<ext> for single dot',
      input: '.',
      ext: 'webp',
      expected: 'image.webp',
    },
    {
      label: 'falls back to image.<ext> for double dot',
      input: '..',
      ext: 'jpg',
      expected: 'image.jpg',
    },
    {
      label: 'falls back to image.<ext> when directory path ends with slash',
      input: '/var/uploads/',
      ext: 'webp',
      expected: 'image.webp',
    },
  ])('$label', ({ input, ext, expected }) => {
    expect(buildOutputFilename(input, ext)).toBe(expected);
  });

  it('supports preserving original File lastModified when constructing output File', () => {
    const lastModified = 1_712_345_678_901;
    const original = new File([new Uint8Array([1, 2, 3])], 'کفش-چرم.png', {
      type: 'image/png',
      lastModified,
    });

    const outName = buildOutputFilename(original.name, 'webp');
    const output = new File([new Uint8Array([4, 5])], outName, {
      type: 'image/webp',
      lastModified: original.lastModified,
    });

    expect(output.name).toBe('کفش-چرم.webp');
    expect(output.type).toBe('image/webp');
    expect(output.lastModified).toBe(lastModified);
  });
});
