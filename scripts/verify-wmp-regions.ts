/**
 * Regression check for the WMS skin interpreter.
 *
 * Two things are asserted:
 *
 *  1. Every skin in the registry parses, yields a sized view, and produces the
 *     transport elements the player wires handlers to. This is the guard that
 *     the parser stayed generic rather than drifting back toward headspace.
 *  2. Every skin's click regions can be found the way the renderer finds them,
 *     from the buttongroup element, and call the right handler. Building the
 *     regions is not enough: they once resolved handlers and were still
 *     unreachable. `e2e/player.spec.ts` checks the same thing with real clicks.
 *
 * The parser needs no DOM, so unlike the previous version of this script there
 * is no DOMParser shim here.
 *
 * Run: npx tsx scripts/verify-wmp-regions.ts
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { parseSkinManifest, walkElements } from '../src/lib/wmp/skinParser';
import { decodeSkinText } from '../src/lib/wmp/skinSource';
import {
  parseAllButtonGroups,
  REGION_HANDLER_KEYS,
  type RegionHandlerKey,
} from '../src/lib/wmp/regionMapper';
import { resolveLayout } from '../src/lib/wmp/layout';
import { SKINS } from '../src/lib/wmp/skinRegistry';
import type { SkinAssets, SkinDefinition, SkinElement } from '../src/types/wmp';

/** The rest of `REGION_HANDLER_KEYS` is for skins that have more buttons. */
const INSTALLED_SKINS_HAVE: RegionHandlerKey[] = [
  'playelement',
  'pausebutton',
  'stopelement',
  'nextelement',
  'prevelement',
  'minimize',
  'close',
];

const failures: string[] = [];

function fail(message: string): void {
  failures.push(message);
}

/** Read a manifest off disk exactly as the browser loader would decode it. */
function readManifest(skinId: string, manifest: string): string {
  const bytes = readFileSync(join(__dirname, '..', 'public', 'assets', 'skins', skinId, manifest));
  return decodeSkinText(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
  );
}

function collect(definition: SkinDefinition): SkinElement[] {
  const all: SkinElement[] = [];
  walkElements(definition.view.elements, (element) => all.push(element));
  return all;
}

/** Every registered skin must parse into something renderable. */
function checkSkinParses(skinId: string, manifest: string): SkinDefinition | null {
  let definition: SkinDefinition;

  try {
    definition = parseSkinManifest(readManifest(skinId, manifest));
  } catch (error) {
    fail(`[${skinId}] failed to parse: ${(error as Error).message}`);
    return null;
  }

  if (definition.view.width <= 0 || definition.view.height <= 0) {
    fail(`[${skinId}] main view has no size (${definition.view.width}x${definition.view.height})`);
  }

  const elements = collect(definition);
  if (elements.length === 0) {
    fail(`[${skinId}] parsed zero elements`);
  }

  const hasTransport = elements.some(
    (element) => element.type === 'playelement' || element.type === 'pausebutton',
  );
  if (!hasTransport) {
    fail(`[${skinId}] no play/pause element found`);
  }

  console.log(
    `[${skinId}] theme=${JSON.stringify(definition.theme.id)} ` +
      `views=${definition.views.length} ` +
      `size=${definition.view.width}x${definition.view.height} ` +
      `elements=${elements.length}`,
  );

  return definition;
}

/**
 * `jscript:` positions must resolve to real coordinates.
 *
 * Runs with an empty asset map, so expressions depending on an image's natural
 * size stay unresolved here; those are reported rather than failed. What must
 * hold is that sibling-geometry arithmetic resolves at all, since the
 * pre-interpreter renderer collapsed every one of these to 0.
 */
function checkLayoutResolves(skinId: string, definition: SkinDefinition): void {
  const expressions: Array<{ element: SkinElement; axis: 'left' | 'top' }> = [];

  walkElements(definition.view.elements, (element) => {
    for (const axis of ['left', 'top'] as const) {
      if (typeof element.position[axis] === 'string') {
        expressions.push({ element, axis });
      }
    }
  });

  if (expressions.length === 0) {
    console.log(`[${skinId}] no jscript positions`);
    return;
  }

  const emptyAssets: SkinAssets = { images: new Map(), mappings: new Map() };
  resolveLayout(definition, emptyAssets);

  // An expression that resolved produces a coordinate; one that did not falls
  // back to 0, which is also what the old renderer produced for all of them.
  const resolved = expressions.filter(
    ({ element, axis }) => (element.resolved?.[axis] ?? 0) !== 0,
  ).length;

  console.log(
    `[${skinId}] jscript positions: ${resolved}/${expressions.length} resolved to a coordinate`,
  );

  if (resolved === 0) {
    fail(`[${skinId}] no jscript position resolved; layout evaluation is broken`);
  }
}

/** Every control in the skin must be reachable and wired to its own handler. */
function checkRegions(skinId: string, definition: SkinDefinition): void {
  const elements = collect(definition);
  const groups = elements.filter((element) => element.type === 'buttongroup');

  let called: RegionHandlerKey | null = null;
  const handlers = new Map<string, () => void>(
    REGION_HANDLER_KEYS.map((key) => [
      key,
      () => {
        called = key;
      },
    ]),
  );

  // Bounds scanning is irrelevant to handler resolution; empty pixel data
  // makes traceRegion a no-op.
  const stubImageData = {
    width: 0,
    height: 0,
    data: new Uint8ClampedArray(0),
  } as ImageData;
  const mappings = new Map(groups.map((group) => [group.images?.mapping ?? '', stubImageData]));
  const regionMap = parseAllButtonGroups(definition.view.elements, mappings, handlers);

  const reached = new Set<string>();
  for (const group of groups) {
    // The lookup WMPSubview does.
    const regions = regionMap.get(group);
    if (!regions) {
      fail(`[${skinId}] buttongroup ${group.images?.mapping} has no regions`);
      continue;
    }
    for (const region of regions) {
      called = null;
      region.onClick?.();
      if (called) reached.add(called);
      console.log(`[${skinId}] region ${region.id} -> ${called ?? 'nothing'}`);
    }
  }

  // Headspace draws Pause as a button of its own, outside any group.
  if (elements.some((element) => element.type === 'pausebutton' && element.images?.default)) {
    reached.add('pausebutton');
  }

  for (const key of INSTALLED_SKINS_HAVE) {
    if (!reached.has(key)) fail(`[${skinId}] no control reaches "${key}"`);
  }
}

function main(): void {
  for (const skin of SKINS) {
    const definition = checkSkinParses(skin.id, skin.manifest);
    if (!definition) continue;

    checkLayoutResolves(skin.id, definition);

    checkRegions(skin.id, definition);
  }

  if (failures.length) {
    console.error('RED:');
    for (const failure of failures) console.error(`  - ${failure}`);
    process.exit(1);
  }

  console.log('GREEN: every registered skin parses and its controls are reachable');
}

main();
