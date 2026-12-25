/**
 * Asset loader for WMP skins
 * Handles loading images, applying colour-key transparency, and caching
 */

import type { SkinAssets, SkinDefinition, SkinElement, ImageInfo } from '@/types/wmp';
import type { SkinFiles } from './skinSource';

/**
 * The colour WMP skins use for "punch this out" when they say nothing else.
 * Universal enough across the era that a BMP with no declared key is safe to
 * treat this way, and BMP carries no alpha channel to consult instead.
 */
const DEFAULT_COLOR_KEY = '#FF00FF';

/** Drawing one on a canvas keeps only its first frame, and it has transparency of its own. */
const ANIMATED = /\.gif$/i;

/** The key is whatever colour the top left pixel has. */
const CORNER_KEY = 'AUTO';

/** The names skins use instead of a hex code. */
const NAMED_COLORS: Partial<Record<string, string>> = {
  BLACK: '#000000',
  BLUE: '#0000FF',
  FUCHSIA: '#FF00FF',
  GREEN: '#008000',
  MAGENTA: '#FF00FF',
  RED: '#FF0000',
  WHITE: '#FFFFFF',
};

/** Paints one colour key instead of leaving it clear. */
interface Backdrop {
  key: string;
  color: string;
}

/**
 * Load all assets for a skin
 * @param urlOf - Where each file of the skin can be read from
 * @param skinDef - Parsed skin definition
 * @returns Loaded assets with images and mappings
 */
export async function loadSkinAssets(
  urlOf: SkinFiles['urlOf'],
  skinDef: SkinDefinition,
): Promise<SkinAssets> {
  const images = new Map<string, ImageInfo>();
  const mappings = new Map<string, ImageData>();

  // Collect all unique image filenames from every view in the skin
  const imageKeys = new Map<string, Set<string>>();
  const mappingFiles = new Set<string>();
  const backdrops = new Map<string, Backdrop>();

  for (const view of skinDef.views) {
    collectImageFiles(view.elements, imageKeys, mappingFiles, backdrops, []);
  }

  // Load all regular images
  const imagePromises = Array.from(imageKeys).map(async ([filename, declared]) => {
    try {
      const imageInfo = await loadImage(
        urlOf(filename),
        colorKeysFor(filename, declared),
        backdrops.get(filename),
      );
      images.set(filename, imageInfo);
    } catch (error) {
      console.warn(`Failed to load image ${filename}:`, error);
    }
  });

  // Load all mapping images
  const mappingPromises = Array.from(mappingFiles).map(async (filename) => {
    try {
      const imageData = await loadMappingImage(urlOf(filename));
      mappings.set(filename, imageData);
    } catch (error) {
      console.warn(`Failed to load mapping image ${filename}:`, error);
    }
  });

  await Promise.all([...imagePromises, ...mappingPromises]);

  return { images, mappings };
}

/**
 * Decide which colours to punch out of an image: the ones declared for it, and
 * magenta, which skins of every format leave undeclared.
 *
 * Pure red is not one of the defaults. headspace declares it as a
 * `clippingColor`, but other skins have red in their art.
 */
function colorKeysFor(filename: string, declared: Set<string>): string[] {
  if (declared.size === 0 && ANIMATED.test(filename)) return [];
  return [...new Set([...declared, DEFAULT_COLOR_KEY])];
}

/**
 * Recursively collect image filenames and the colour keys that apply to them.
 *
 * Keys are inherited down the tree: a `<subview>` declaring a clippingColor
 * expects it to apply to the art its children draw, not only to its own
 * background.
 */
function collectImageFiles(
  elements: SkinElement[],
  imageKeys: Map<string, Set<string>>,
  mappingFiles: Set<string>,
  backdrops: Map<string, Backdrop>,
  inheritedKeys: string[],
): void {
  for (const element of elements) {
    const keys = [...inheritedKeys];
    if (element.colors?.transparencyColor) keys.push(element.colors.transparencyColor);
    if (element.colors?.clippingColor) keys.push(element.colors.clippingColor);

    const images = element.images;
    if (images) {
      const drawn = [
        images.default,
        images.hover,
        images.down,
        images.disabled,
        images.background,
        images.foreground,
        images.thumb,
        images.thumbHover,
        images.thumbDown,
      ];

      for (const filename of drawn) {
        if (!filename) continue;
        const existing = imageKeys.get(filename) ?? new Set<string>();
        for (const key of keys) existing.add(key.toUpperCase());
        imageKeys.set(filename, existing);
      }

      /*
       * `clippingColor` cuts the element's outline, its backgroundColor
       * included. CSS would fill the whole box, so the backgroundColor goes
       * into the bitmap, where `transparencyColor` lets it show.
       */
      const { backgroundColor, transparencyColor, clippingColor } = element.colors ?? {};
      if (images.background && clippingColor && transparencyColor && backgroundColor) {
        backdrops.set(images.background, {
          key: transparencyColor.toUpperCase(),
          color: backgroundColor,
        });
      }

      // Mapping images are read as pixel data, never colour-keyed.
      if (images.mapping) mappingFiles.add(images.mapping);
    }

    if (element.children && element.children.length > 0) {
      collectImageFiles(element.children, imageKeys, mappingFiles, backdrops, keys);
    }
  }
}

/**
 * Load a single image and return image info with dimensions.
 *
 * @param colorKeys - Hex colours to punch to alpha 0. Empty leaves the image
 *   untouched, which is what alpha-carrying formats want.
 * @param backdrop - A key to paint over rather than punch out
 * @returns Object with URL and dimensions
 */
export async function loadImage(
  url: string,
  colorKeys: string[] = [DEFAULT_COLOR_KEY],
  backdrop?: Backdrop,
): Promise<{ url: string; width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous'; // Enable CORS for canvas processing

    img.onload = () => {
      const natural = { width: img.naturalWidth, height: img.naturalHeight };

      // Nothing to punch out: hand back the original URL and skip the canvas
      // round-trip entirely, which also keeps the image out of a data: URI.
      if (colorKeys.length === 0) {
        resolve({ url, ...natural });
        return;
      }

      try {
        const canvas = document.createElement('canvas');
        canvas.width = natural.width;
        canvas.height = natural.height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ url, ...natural });
          return;
        }

        ctx.drawImage(img, 0, 0);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;

        const targets = colorKeys.flatMap((key) => {
          const rgb = key === CORNER_KEY ? { r: data[0], g: data[1], b: data[2] } : hexToRgb(key);
          const fill = backdrop?.key === key ? hexToRgb(backdrop.color) : null;
          return rgb ? [{ ...rgb, fill }] : [];
        });

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];

          // Small tolerance absorbs the rounding older encoders introduced.
          const keyed = targets.find(
            (target) =>
              Math.abs(r - target.r) <= 5 &&
              Math.abs(g - target.g) <= 5 &&
              Math.abs(b - target.b) <= 5,
          );

          if (keyed?.fill) {
            data[i] = keyed.fill.r;
            data[i + 1] = keyed.fill.g;
            data[i + 2] = keyed.fill.b;
          } else if (keyed) {
            data[i + 3] = 0;
          }
        }

        ctx.putImageData(imageData, 0, 0);

        resolve({ url: canvas.toDataURL('image/png'), ...natural });
      } catch (error) {
        console.warn(`Failed to process transparency for ${url}:`, error);
        resolve({ url, ...natural });
      }
    };

    img.onerror = () => {
      console.warn(`Failed to load image: ${url}`);
      resolve({ url, width: 0, height: 0 });
    };

    img.src = url;
  });
}

/**
 * Load a mapping image and extract pixel data for region detection
 * @returns ImageData with pixel information
 */
export async function loadMappingImage(url: string): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous'; // Enable CORS if needed

    img.onload = () => {
      // Create a canvas to extract pixel data
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Failed to get 2D context'));
        return;
      }

      // Draw image to canvas
      ctx.drawImage(img, 0, 0);

      // Extract pixel data
      try {
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        resolve(imageData);
      } catch (error) {
        reject(new Error(`Failed to extract image data: ${String(error)}`));
      }
    };

    img.onerror = () => {
      reject(new Error(`Failed to load mapping image: ${url}`));
    };

    img.src = url;
  });
}

/**
 * Convert a skin's colour to RGB
 * @param hex - "#FF00FF", "FF00FF" or a name
 * @returns RGB object or null if invalid
 */
function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const cleanHex = (NAMED_COLORS[hex.toUpperCase()] ?? hex).replace(/^#/, '');

  // `none`, for one. parseInt would read the hex digits a word starts with.
  if (!/^[0-9a-f]{6}$/i.test(cleanHex)) return null;
  const bigint = parseInt(cleanHex, 16);

  return {
    r: (bigint >> 16) & 255,
    g: (bigint >> 8) & 255,
    b: bigint & 255,
  };
}

/**
 * Get the color at a specific pixel in ImageData
 * @param imageData - The ImageData to sample
 * @param x - X coordinate
 * @param y - Y coordinate
 * @returns Hex color string or null if out of bounds
 */
export function getPixelColor(imageData: ImageData, x: number, y: number): string | null {
  if (x < 0 || x >= imageData.width || y < 0 || y >= imageData.height) {
    return null;
  }

  const index = (y * imageData.width + x) * 4;
  const r = imageData.data[index];
  const g = imageData.data[index + 1];
  const b = imageData.data[index + 2];

  // Convert to hex
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`.toUpperCase();
}
