/**
 * Region mapper for WMP skins
 * Turns the colours of a mapping image into controls with a shape and a handler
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
    const control = viewMethod ?? buttonElement.type;
    const onClick = onClickHandlers.get(control);

    const region: ClickableRegion = {
      id: buttonElement.id || control,
      control: onClick && control,
      onClick,
      toolTip: buttonElement.toolTip,
      tabStop: buttonElement.tabStop,
      ...traceRegion(mappingImageData, normalizeColor(buttonElement.mappingColor)),
    };

    regions.push(region);
  }

  return regions;
}

/**
 * Find a control in the mapping image by its colour: the box around it, and its
 * outline as a CSS `clip-path` inside that box, so a real button can have the
 * exact shape. Each row counts as one run, which holds for anything without
 * notches or holes in its sides.
 */
function traceRegion(
  imageData: ImageData,
  targetColor: string,
): Pick<ClickableRegion, 'bounds' | 'outline'> {
  const rows: { y: number; start: number; end: number }[] = [];

  for (let y = 0; y < imageData.height; y++) {
    let start = -1;
    let end = -1;
    for (let x = 0; x < imageData.width; x++) {
      const pixelColor = getPixelColor(imageData, x, y);
      if (!pixelColor || normalizeColor(pixelColor) !== targetColor) continue;
      if (start === -1) start = x;
      end = x + 1;
    }
    if (start !== -1) rows.push({ y, start, end });
  }
  if (rows.length === 0) return {};

  const x = Math.min(...rows.map((row) => row.start));
  const y = rows[0].y;
  const width = Math.max(...rows.map((row) => row.end)) - x;
  const height = rows[rows.length - 1].y + 1 - y;

  // Down the right side, then back up the left.
  const corners = [
    ...rows.flatMap((row) => [
      [row.end, row.y],
      [row.end, row.y + 1],
    ]),
    ...[...rows].reverse().flatMap((row) => [
      [row.start, row.y + 1],
      [row.start, row.y],
    ]),
  ];
  const points = corners.map(([px, py]) => `${px - x}px ${py - y}px`);

  return { bounds: { x, y, width, height }, outline: `polygon(${points.join(', ')})` };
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
