/**
 * Region mapper for WMP skins
 * Handles parsing mapping images and detecting clickable regions by color
 */

import type { ClickableRegion, SkinElement } from '@/types/wmp';
import { getPixelColor } from './assetLoader';

/**
 * What a buttongroup region can do. Transport keys are element types from
 * `ELEMENT_TAGS`; minimize/close come from a region's `view.<method>()` script.
 */
export const REGION_HANDLER_KEYS = [
  'playelement',
  'pausebutton',
  'stopelement',
  'nextelement',
  'prevelement',
  'minimize',
  'close',
] as const;

export type RegionHandlerKey = (typeof REGION_HANDLER_KEYS)[number];

/**
 * Parse a buttongroup element and create clickable regions from its mapping image
 * @param buttongroupElement - The buttongroup skin element
 * @param mappingImageData - Pixel data from the mapping image
 * @param onClickHandlers - Click handlers by `REGION_HANDLER_KEYS`
 * @returns Array of clickable regions
 */
export function parseButtonGroup(
  buttongroupElement: SkinElement,
  mappingImageData: ImageData,
  onClickHandlers: Map<string, () => void>,
): ClickableRegion[] {
  const regions: ClickableRegion[] = [];

  if (!buttongroupElement.children) {
    return regions;
  }

  // Process each button element in the group
  for (const buttonElement of buttongroupElement.children) {
    if (!buttonElement.mappingColor) {
      continue;
    }

    /*
     * What a region does comes from its `view.<method>();` script or its tag
     * type. An `id` only names it: cerulean calls its play button `bgPlay`,
     * headspace gives its own none.
     */
    const viewMethod = buttonElement.onClick?.match(/^\s*view\.(\w+)\s*\(/)?.[1];
    const region: ClickableRegion = {
      id: buttonElement.id || viewMethod || buttonElement.type,
      elementId: buttonElement.id,
      color: normalizeColor(buttonElement.mappingColor),
      toolTip: buttonElement.toolTip,
    };

    // Get click handler if available
    const handler = onClickHandlers.get(viewMethod ?? buttonElement.type);
    if (handler) {
      region.onClick = handler;
    }

    // Calculate bounds by scanning the mapping image
    const bounds = calculateColorBounds(mappingImageData, region.color);
    if (bounds) {
      region.bounds = bounds;
    }

    regions.push(region);
  }

  return regions;
}

/**
 * Calculate the bounding box of a specific color in an image
 * @param imageData - The image data to scan
 * @param targetColor - The color to find (hex string)
 * @returns Bounding box or null if color not found
 */
function calculateColorBounds(
  imageData: ImageData,
  targetColor: string,
): { x: number; y: number; width: number; height: number } | null {
  let minX = imageData.width;
  let minY = imageData.height;
  let maxX = 0;
  let maxY = 0;
  let found = false;

  // Scan all pixels
  for (let y = 0; y < imageData.height; y++) {
    for (let x = 0; x < imageData.width; x++) {
      const pixelColor = getPixelColor(imageData, x, y);
      if (pixelColor && normalizeColor(pixelColor) === targetColor) {
        found = true;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }

  if (!found) {
    return null;
  }

  return {
    x: minX,
    y: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}

/**
 * Detect which region is at a specific point
 * @param regions - Array of clickable regions
 * @param x - X coordinate (relative to buttongroup)
 * @param y - Y coordinate (relative to buttongroup)
 * @param mappingImageData - Pixel data from the mapping image
 * @returns The region at that point, or null
 */
export function getRegionAtPoint(
  regions: ClickableRegion[],
  x: number,
  y: number,
  mappingImageData: ImageData,
): ClickableRegion | null {
  // Get the color at this pixel
  const pixelColor = getPixelColor(mappingImageData, Math.floor(x), Math.floor(y));
  if (!pixelColor) {
    return null;
  }

  const normalizedColor = normalizeColor(pixelColor);

  // Find matching region
  return regions.find((region) => region.color === normalizedColor) || null;
}

/**
 * Normalize a color string to uppercase hex format
 * @param color - Color string (can be "#FF0000" or "FF0000")
 * @returns Normalized color (e.g., "#FF0000")
 */
function normalizeColor(color: string): string {
  let normalized = color.toUpperCase();
  if (!normalized.startsWith('#')) {
    normalized = `#${normalized}`;
  }
  return normalized;
}

/**
 * Parse all buttongroups in a skin and create region maps
 * @param elements - Skin elements to parse
 * @param mappingImages - Map of mapping image filenames to ImageData
 * @param onClickHandlers - Click handlers by `REGION_HANDLER_KEYS`
 * @returns Regions keyed by the buttongroup element itself. Most groups have no
 *   id, so any derived name is one the renderer has to guess.
 */
export function parseAllButtonGroups(
  elements: SkinElement[],
  mappingImages: Map<string, ImageData>,
  onClickHandlers: Map<string, () => void>,
): Map<SkinElement, ClickableRegion[]> {
  const regionMaps = new Map<SkinElement, ClickableRegion[]>();

  function processElements(elementList: SkinElement[]): void {
    for (const element of elementList) {
      if (element.type === 'buttongroup' && element.images?.mapping) {
        const mappingImage = mappingImages.get(element.images.mapping);
        if (mappingImage) {
          regionMaps.set(element, parseButtonGroup(element, mappingImage, onClickHandlers));
        }
      }

      // Recurse into children
      if (element.children && element.children.length > 0) {
        processElements(element.children);
      }
    }
  }

  processElements(elements);
  return regionMaps;
}
