import { isEmptyString, isString } from '@sindresorhus/is';

function stripControlChars(input: string): string {
  let result = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code > 0x1f && code !== 0x7f) {
      result += input[i] ?? '';
    }
  }
  return result;
}

export function buildOutputFilename(
  originalName: string,
  targetExtension: 'webp' | 'jpg',
): string {
  const safeInput = isString(originalName) ? originalName : '';

  // Remove null bytes and ASCII control characters before path splitting.
  const withoutControls = stripControlChars(safeInput);

  // Strip directory components using both POSIX and Windows separators.
  const segments = withoutControls.split(/[/\\]/);
  const leaf = (segments[segments.length - 1] ?? '').trim();

  // Strip any remaining '..' traversal sequences.
  const withoutTraversal = leaf.replace(/\.\.+/g, '').trim();

  if (
    isEmptyString(withoutTraversal) ||
    withoutTraversal === '.' ||
    withoutTraversal === '..'
  ) {
    return `image.${targetExtension}`;
  }

  const lastDotIndex = withoutTraversal.lastIndexOf('.');
  let baseName: string;

  if (lastDotIndex > 0) {
    baseName = withoutTraversal.slice(0, lastDotIndex).trim();
  } else {
    // Preserve dotfiles without extension (e.g. '.photo' -> '.photo.webp').
    baseName = withoutTraversal;
  }

  if (isEmptyString(baseName) || baseName === '.' || baseName === '..') {
    return `image.${targetExtension}`;
  }

  return `${baseName}.${targetExtension}`;
}
