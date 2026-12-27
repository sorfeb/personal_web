/**
 * WMP Subview - Renders a subview container with children
 */

'use client';

import type { SkinElement, SkinAssets, ClickableRegion, WMPPlayerState } from '@/types/wmp';
import {
  evaluateModelCondition,
  parseAttributeExpression,
  readModelPath,
} from '@/lib/wmp/expression';
import { WMPButton, type SkinControl } from './WMPButton';
import { WMPScreen } from './WMPScreen';
import { WMPSlider } from './WMPSlider';
import styles from './WMPSubview.module.css';

type DrawerState = 'eqDrawerOpen' | 'playlistDrawerOpen';

/** headspace's drawers. Its script slides them; here the player's state does. */
const DRAWERS: Partial<Record<string, { state: DrawerState; closed: number; open: number }>> = {
  sEqEar: { state: 'eqDrawerOpen', closed: 207, open: 0 },
  sPlEar: { state: 'playlistDrawerOpen', closed: 277, open: 488 },
};

/** What a closed drawer holds behind the head, out of sight and so out of reach. */
const INSIDE_DRAWER: Partial<Record<string, DrawerState>> = {
  sEqView: 'eqDrawerOpen',
  bEqClose: 'eqDrawerOpen',
  bPlClose: 'playlistDrawerOpen',
};

/**
 * headspace declares Pause last but draws it over Play, so Tab has to find it
 * among the transport buttons. Its z-index is explicit: the picture is the same.
 */
const inTabOrder = (children: SkinElement[]): SkinElement[] => {
  const pause = children.find((child) => child.type === 'pausebutton');
  const transport = children.find((child) =>
    child.children?.some((button) => button.type === 'playelement'),
  );
  if (!pause || !transport) return children;
  return children
    .filter((child) => child !== pause)
    .flatMap((child) => (child === transport ? [pause, child] : [child]));
};

interface WMPSubviewProps {
  element: SkinElement;
  assets: SkinAssets;
  clickRegions: Map<SkinElement, ClickableRegion[]>;
  topLevelControls: Map<string, SkinControl>;
  playerState: WMPPlayerState;
  /** WMP object graph that `wmpprop:` bindings resolve against. Built once per
   *  state change in WMPCanvas and threaded down rather than rebuilt per node. */
  playerModel: Record<string, unknown>;
  onSeek: (time: number) => void;
  onVolumeChange: (volume: number) => void;
  /** The parent's picture, when this one is to be cut to its outline. */
  stencil?: string;
}

/**
 * A JPEG has no clear pixels, so skins lay one over a picture that does. A screen
 * that fills a clipped frame has the outline of that frame, not its box.
 */
const needsStencil = (child: SkinElement, frame: SkinElement) =>
  child.isScreen
    ? Boolean(frame.colors?.clippingColor) && child.dimensions?.width === frame.dimensions?.width
    : Boolean(child.colors?.clippingColor) && /\.jpe?g$/i.test(child.images?.default ?? '');

export function WMPSubview({
  element,
  assets,
  clickRegions,
  topLevelControls,
  playerState,
  playerModel,
  onSeek,
  onVolumeChange,
  stencil,
}: WMPSubviewProps) {
  // Whatever the skin says about showing it: there is always a cover to show.
  if (element.isScreen) {
    const { width, height } = element.dimensions ?? {};
    const place = {
      ...element.resolved,
      width,
      height,
      zIndex: element.position.zIndex,
      maskImage: stencil && `url(${stencil})`,
    };
    return <WMPScreen state={playerState} style={place} />;
  }

  const isHidden = evaluateModelCondition(element.visible, playerModel) === false;
  const isButton =
    element.type === 'button' || element.type === 'buttongroup' || element.type === 'pausebutton';
  if (isHidden && !isButton) return null;
  // The drawers' parts start hidden too, but those we do slide out.
  if (element.startsHidden && !(element.id && element.id in INSIDE_DRAWER)) return null;

  /*
   * `resolved` is filled by `resolveLayout` after assets load, and carries
   * jscript arithmetic (`left="jscript:balance.left+3"`) already evaluated to
   * pixels. The literal-position fallback covers an element whose expression
   * was cyclic or outside the arithmetic grammar.
   */
  const left =
    element.resolved?.left ??
    (typeof element.position.left === 'number' ? element.position.left : 0);
  const top =
    element.resolved?.top ?? (typeof element.position.top === 'number' ? element.position.top : 0);

  // Get background image if any
  const backgroundImageInfo = element.images?.background
    ? assets.images.get(element.images.background)
    : undefined;

  const drawer = DRAWERS[element.id ?? ''];

  // Render based on element type
  if (isButton) {
    /*
     * Buttongroups receive their per-region map (regionMapper output).
     * Top-level buttons (including <pausebutton>, which is not nested in any
     * group) receive the id-keyed control map so their clicks can fire.
     */
    return (
      <WMPButton
        element={element}
        assets={assets}
        clickRegions={clickRegions.get(element)}
        topLevelControls={topLevelControls}
        playerModel={playerModel}
        left={left}
        top={top}
        isHidden={isHidden}
        stencil={stencil}
      />
    );
  }

  if (element.type === 'slider') {
    return (
      <WMPSlider
        element={element}
        assets={assets}
        left={left}
        top={top}
        playerState={playerState}
        onSeek={onSeek}
        onVolumeChange={onVolumeChange}
      />
    );
  }

  if (element.type === 'text') {
    /*
     * Resolve `wmpprop:` bindings against the projected object model rather
     * than string-matching a handful of known paths, so a skin binding to
     * something headspace never used still renders.
     */
    const expression = parseAttributeExpression(element.textValue || '');

    let textValue: string;
    if (expression.kind === 'wmpprop') {
      const bound = readModelPath(playerModel, expression.source);
      // Only primitives have a readable text form.
      const isPrimitive = ['string', 'number', 'boolean'].includes(typeof bound);
      textValue = isPrimitive ? `${bound as string | number | boolean}` : '';
    } else {
      textValue = expression.kind === 'literal' ? expression.source : '';
    }
    const color = element.colors?.foregroundColor || '#FFFFFF';
    const fontSize = element.fontSize || 12;

    // Don't render if text is empty
    if (!textValue) {
      return null;
    }

    return (
      <div
        data-part="wmp-text"
        className={styles.text}
        style={{
          left,
          top,
          color,
          fontSize,
          zIndex: element.position.zIndex,
          width: element.dimensions?.width,
        }}
      >
        {textValue}
      </div>
    );
  }

  // For other element types (subview, effects, video, playlist, etc.)
  // Render as container with children
  return (
    <div
      className={`${styles.subview} ${drawer ? styles.drawer : ''}`}
      style={{
        left: drawer ? (playerState[drawer.state] ? drawer.open : drawer.closed) : left,
        top,
        width: element.dimensions?.width ?? backgroundImageInfo?.width,
        height: element.dimensions?.height ?? backgroundImageInfo?.height,
        zIndex: element.position.zIndex,
        opacity: element.alphaBlend === undefined ? undefined : element.alphaBlend / 255,
        // A window of its own: digits, for one, are a long strip seen through a small one.
        overflow: element.dimensions?.width && element.dimensions.height ? 'hidden' : undefined,
        // A clipped subview's fill follows its outline, so assetLoader paints it.
        backgroundColor: element.colors?.clippingColor
          ? undefined
          : element.colors?.backgroundColor,
      }}
    >
      {/* An element of its own, so that what the skin puts at a negative z-index
          lies behind the picture: a screen, seen through the hole for it. */}
      {backgroundImageInfo && (
        <div
          className={styles.picture}
          style={{
            backgroundImage: `url(${backgroundImageInfo.url})`,
            backgroundRepeat: element.backgroundTiled ? 'repeat' : 'no-repeat',
          }}
        />
      )}
      {inTabOrder(element.children ?? []).map((child, index) => {
        const key = child.id || `child_${index}`;
        const view = (
          <WMPSubview
            key={key}
            element={child}
            assets={assets}
            clickRegions={clickRegions}
            topLevelControls={topLevelControls}
            playerState={playerState}
            playerModel={playerModel}
            onSeek={onSeek}
            onVolumeChange={onVolumeChange}
            stencil={needsStencil(child, element) ? backgroundImageInfo?.url : undefined}
          />
        );

        const inside = INSIDE_DRAWER[child.id ?? ''];
        if (!inside) return view;
        return (
          <div key={key} className={playerState[inside] ? undefined : styles.tucked}>
            {view}
          </div>
        );
      })}
    </div>
  );
}
