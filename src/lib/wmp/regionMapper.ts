/**
 * Region mapper for WMP skins
 * Handles parsing mapping images and detecting clickable regions by color
 */

import type { ClickableRegion, SkinElement } from '@/types/wmp';
import { getPixelColor } from './assetLoader';

/**
 * Parse a buttongroup element and create clickable regions from its mapping image
 * @param buttongroupElement - The buttongroup skin element
 * @param mappingImageData - Pixel data from the mapping image
 * @param onClickHandlers - Map of button IDs to click handlers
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
     * Region id resolution: explicit `id` attr wins (e.g. <buttonelement id="vis">),
     * then a `view.<method>();` onClick script — headspace's minimize/close
     * buttons carry no id and are addressed purely by script action, and the
     * bare tag-type fallback would give them the same colliding
     * 'buttonelement' id with no handler. After that, the WMS tag type
     * (e.g. <playelement> → 'playelement') so typed transport buttons can be
     * looked up by type, and finally a positional `button_N` index.
     */
    const viewMethod = buttonElement.onClick?.match(/^\s*view\.(\w+)\s*\(/)?.[1];
    const region: ClickableRegion = {
      id: buttonElement.id || viewMethod || buttonElement.type || `button_${regions.length}`,
      elementId: buttonElement.id,
      color: normalizeColor(buttonElement.mappingColor),
      toolTip: buttonElement.toolTip,
    };

    // Get click handler if available
    const handler = onClickHandlers.get(region.id);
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
 * @param onClickHandlers - Map of button IDs to click handlers
 * @returns Map of buttongroup IDs to their regions
 */
export function parseAllButtonGroups(
  elements: SkinElement[],
  mappingImages: Map<string, ImageData>,
  onClickHandlers: Map<string, () => void>,
): Map<string, ClickableRegion[]> {
  const regionMaps = new Map<string, ClickableRegion[]>();

  function processElements(elementList: SkinElement[]): void {
    for (const element of elementList) {
      if (element.type === 'buttongroup' && element.images?.mapping) {
        const mappingImage = mappingImages.get(element.images.mapping);
        if (mappingImage) {
          const regions = parseButtonGroup(element, mappingImage, onClickHandlers);
          const id = element.id || `buttongroup_${regionMaps.size}`;
          regionMaps.set(id, regions);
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
