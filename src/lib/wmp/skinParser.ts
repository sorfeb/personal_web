/**
 * Windows Media Player skin parser.
 *
 * Turns a `.wms` manifest into a `SkinDefinition`. The work splits three ways:
 *
 *   skinSource.ts      bytes -> text (BOM sniffing, windows-1252 default)
 *   wmsDocument.ts     text  -> node tree (tolerant SGML, not XML)
 *   this file          nodes -> SkinDefinition (via the attribute schema)
 *
 * Nothing here is specific to any one skin. Element and attribute support
 * lives in `attributeSchema.ts` as data, so a skin that uses an attribute no
 * other skin uses is a table row rather than a new branch.
 */

import type { SkinDefinition, SkinElement, SkinTheme, SkinView } from '@/types/wmp';
import { ELEMENT_TAGS, specFor, type Coercion } from './attributeSchema';
import { parseAttributeExpression } from './expression';
import { commandFromScript, startsPlayback } from './skinCommands';
import type { ScreenKind } from './skinRegistry';
import { parseWmsDocument, findFirst, type WmsNode } from './wmsDocument';

/** Assign into a dotted path, creating intermediate objects as needed. */
function assignPath(target: Record<string, unknown>, path: string, value: unknown): void {
  const segments = path.split('.');
  let cursor = target;

  for (let i = 0; i < segments.length - 1; i += 1) {
    const segment = segments[i];
    if (typeof cursor[segment] !== 'object' || cursor[segment] === null) {
      cursor[segment] = {};
    }
    cursor = cursor[segment] as Record<string, unknown>;
  }

  cursor[segments[segments.length - 1]] = value;
}

/**
 * Apply a coercion. Returns `undefined` for values that should not be set at
 * all, which keeps unparseable numbers from becoming NaN in the tree.
 */
function coerce(raw: string, kind: Coercion): unknown {
  switch (kind) {
    case 'string':
      return raw;

    case 'int': {
      const parsed = parseInt(raw, 10);
      return Number.isNaN(parsed) ? undefined : parsed;
    }

    case 'boolean':
      return raw.toLowerCase() === 'true';

    case 'numberOrBinding': {
      // A binding keeps its source text; the renderer resolves it live.
      if (parseAttributeExpression(raw).kind !== 'literal') return raw;
      const parsed = parseFloat(raw);
      return Number.isNaN(parsed) ? raw : parsed;
    }

    case 'position': {
      // `jscript:` arithmetic is preserved verbatim and resolved by
      // `resolveLayout` once image dimensions are known.
      if (parseAttributeExpression(raw).kind !== 'literal') return raw;
      const parsed = parseInt(raw, 10);
      return Number.isNaN(parsed) ? 0 : parsed;
    }

    case 'booleanOrBinding': {
      if (parseAttributeExpression(raw).kind !== 'literal') return raw;
      return raw.toLowerCase() === 'true';
    }

    default:
      return raw;
  }
}

/**
 * Convert one WMS node into a SkinElement, recursing into its children.
 * Returns null for tags that carry no UI.
 */
export function parseElement(node: WmsNode): SkinElement | null {
  const mapping = ELEMENT_TAGS[node.tag];
  if (!mapping) {
    // Settings tags and anything unrecognised contribute nothing to render.
    return null;
  }

  const element: SkinElement = {
    type: mapping.type,
    position: { left: 0, top: 0 },
    dimensions: {},
    images: {},
    colors: {},
    children: [],
  };

  if (mapping.role) {
    element.role = mapping.role;
  }

  for (const [name, value] of node.attrs) {
    const spec = specFor(name, mapping.type);
    if (!spec) continue;

    const coerced = coerce(value, spec.coerce);
    if (coerced !== undefined) {
      assignPath(element as unknown as Record<string, unknown>, spec.target, coerced);
    }
  }

  /*
   * A tag whose name is itself the binding (`<currentPositionText>`) supplies
   * one only when the element did not declare a value of its own.
   */
  if (mapping.implicitBinding && element.textValue === undefined) {
    element.textValue = mapping.implicitBinding;
  }

  element.command = mapping.command ?? commandFromScript(element.onClick);

  for (const child of node.children) {
    const parsed = parseElement(child);
    if (parsed) {
      element.children!.push(parsed);
    }
  }

  return element;
}

/** Drawn behind everything else, negative z-indexes included. */
const BACKGROUND_LAYER = -10_000;

/** The window's own picture, as an element like any other. */
function parseViewBackground(node: WmsNode): SkinElement | null {
  const background = node.attrs.get('backgroundimage');
  if (!background) return null;

  return {
    type: 'subview',
    position: { left: 0, top: 0, zIndex: BACKGROUND_LAYER },
    images: { background },
    colors: {
      backgroundColor: node.attrs.get('backgroundcolor'),
      transparencyColor: node.attrs.get('transparencycolor'),
      clippingColor: node.attrs.get('clippingcolor'),
    },
  };
}

/**
 * Note what stays out of sight. A literal `visible="false"` is a starting value
 * that the skin's script flips, usually for a panel. One around the Play button
 * is an entrance animation, and without the script it would never end.
 *
 * @returns whether playback can be started from inside `elements`
 */
function markHidden(elements: SkinElement[], isTopLevel: boolean): boolean {
  let canPlay = false;
  for (const element of elements) {
    const holdsPlay = markHidden(element.children ?? [], false) || startsPlayback(element.command);
    // Text inside a panel is a readout waiting for its first value.
    const isPanel = isTopLevel || element.type !== 'text';
    element.startsHidden = element.visible === false && isPanel && !holdsPlay;
    canPlay ||= holdsPlay;
  }
  return canPlay;
}

/** Parse a single `<view>` node. */
function parseView(node: WmsNode): SkinView {
  const view: SkinView = {
    id: node.attrs.get('id'),
    width: parseInt(node.attrs.get('width') ?? '0', 10) || 0,
    height: parseInt(node.attrs.get('height') ?? '0', 10) || 0,
    // A clipped window's fill follows its outline, so assetLoader paints it.
    backgroundColor: node.attrs.has('clippingcolor')
      ? undefined
      : node.attrs.get('backgroundcolor'),
    titleBar: node.attrs.get('titlebar') === 'true',
    resizable: node.attrs.get('resizable') === 'true' || node.attrs.get('resizeable') === 'true',
    scriptFile: node.attrs.get('scriptfile'),
    elements: [],
  };

  const background = parseViewBackground(node);
  if (background) view.elements.push(background);

  for (const child of node.children) {
    const parsed = parseElement(child);
    if (parsed) {
      view.elements.push(parsed);
    }
  }
  markHidden(view.elements, true);

  return view;
}

/** Collect every `<view>` descendant in document order. */
function collectViews(node: WmsNode, into: WmsNode[] = []): WmsNode[] {
  for (const child of node.children) {
    if (child.tag === 'view') {
      into.push(child);
      // A <view> never nests another, so no need to descend further.
      continue;
    }
    collectViews(child, into);
  }
  return into;
}

/**
 * Parse manifest text into a skin definition.
 *
 * @throws when the manifest has no `<theme>` or no `<view>`, which are the two
 *   things every WMS must have for the player to show anything.
 */
export function parseSkinManifest(source: string): SkinDefinition {
  const document = parseWmsDocument(source);

  const themeNode = findFirst(document, 'theme');
  if (!themeNode) {
    throw new Error('Invalid skin manifest: no <theme> element');
  }

  const theme: SkinTheme = {
    id: themeNode.attrs.get('id') ?? 'unknown',
    title: themeNode.attrs.get('title'),
    author: themeNode.attrs.get('author'),
    copyright: themeNode.attrs.get('copyright'),
  };

  const viewNodes = collectViews(themeNode);
  if (viewNodes.length === 0) {
    throw new Error('Invalid skin manifest: no <view> element');
  }

  const views = viewNodes.map(parseView);
  const canPlay = (view: SkinView) => {
    let found = false;
    walkElements(view.elements, (element) => {
      found ||= startsPlayback(element.command);
    });
    return found;
  };

  return { theme, view: views.find(canPlay) ?? views[0], views };
}

/**
 * Mark where the album cover goes: the skin's first element of that kind. WMP
 * kept these hidden until something played, so being hidden does not count
 * against one. Being inside a hidden panel does.
 */
export function markScreen({ view }: SkinDefinition, kind: ScreenKind): void {
  const visit = (elements: SkinElement[], frame?: SkinElement): boolean =>
    elements.some((element) => {
      if (element.type !== kind) {
        return !element.startsHidden && visit(element.children ?? [], element);
      }
      // `jscript:frame.width`, which is not worth evaluating: it means "all of it".
      if (!element.dimensions?.width) element.dimensions = frame?.dimensions;
      element.isScreen = true;
      element.startsHidden = false;
      return true;
    });
  visit(view.elements);
}

/** Depth-first search for an element by id. */
export function findElementById(skinDef: SkinDefinition, id: string): SkinElement | null {
  function search(elements: SkinElement[]): SkinElement | null {
    for (const element of elements) {
      if (element.id === id) return element;
      const found = element.children ? search(element.children) : null;
      if (found) return found;
    }
    return null;
  }

  return search(skinDef.view.elements);
}

/** Walk every element in a view, depth-first. */
export function walkElements(elements: SkinElement[], visit: (element: SkinElement) => void): void {
  for (const element of elements) {
    visit(element);
    if (element.children) walkElements(element.children, visit);
  }
}
