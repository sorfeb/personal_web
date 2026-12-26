/**
 * The skins the player can wear.
 *
 * Two are installed with the site. The rest stay on the Internet Archive, which
 * keeps them for everyone: their artwork belongs to many owners and none of it
 * is licensed for us to publish, so the visitor's browser fetches a skin from
 * there when it is chosen. `archiveSkins.json` lists the ones that were opened,
 * looked at and played here.
 *
 * A `.wmz` is a zip whose manifest name has no relation to the archive name:
 * `9SeriesDefault.wmz` contains `Corona.wms`.
 */

/** What the wardrobe sorts the skins by, in its order. */
export const SKIN_GROUPS = [
  { value: 'games', label: 'Games' },
  { value: 'screen', label: 'Film & TV' },
  { value: 'music', label: 'Music' },
  { value: 'microsoft', label: 'Microsoft' },
  { value: 'brands', label: 'Brands' },
  { value: 'originals', label: 'Originals' },
] as const;

/** The two elements WMP drew pictures in: visualizations and video. */
export type ScreenKind = 'effects' | 'video';

export type SkinGroup = (typeof SKIN_GROUPS)[number]['value'];

interface SkinBase {
  /** Stable id, and the persisted preference. */
  id: string;
  /** Shown in the skin picker. */
  label: string;
  /** Author credit, shown in the picker so attribution travels with the art. */
  credit: string;
  group: SkinGroup;
  /** Whether the Archive has a picture of it. */
  hasPreview: boolean;
  /**
   * Which of its elements shows the album cover. Absent where that looked wrong:
   * some skins keep the element behind their art, or lay it over the controls.
   */
  screen?: ScreenKind;
  /**
   * Nominal view size from the manifest, used to centre the window and to size
   * its shell before the skin has finished parsing. The parsed view is authoritative afterwards.
   */
  width: number;
  height: number;
  /**
   * The part of the view that is always drawn, without drawers. The rest can be
   * transparent, so this is what has to stay on screen when the window is dragged.
   */
  body: { left: number; top: number; width: number; height: number };
}

export interface InstalledSkin extends SkinBase {
  /** The `.wms` inside `public/assets/skins/<id>/`. Not derivable from `id`. */
  manifest: string;
  /** Its file on the Archive, where its picture is. */
  archivedAs: string;
}

export interface ArchivedSkin extends SkinBase {
  /** The Internet Archive item, and the `.wmz` in it. */
  item: string;
  file: string;
}

export type SkinManifest = InstalledSkin | ArchivedSkin;

/** Where the skins come from, for people. */
export const ARCHIVE_PAGE = 'https://archive.org/details/windows-media-player-skins-archive';
/** A second item, with a screenshot of each skin in the real player. */
const PREVIEW_ITEM = 'windowsmediaplayerskinscollection';

/** Unlike `/download/`, this address lets other sites read the file. */
export const archiveUrl = (item: string, file: string): string =>
  `https://archive.org/cors/${item}/${file.split('/').map(encodeURIComponent).join('/')}`;

export const SKINS: InstalledSkin[] = [
  {
    id: 'headspace',
    label: 'Headspace',
    manifest: 'headspace.wms',
    credit: 'Microsoft Corporation',
    group: 'microsoft',
    hasPreview: true,
    archivedAs: 'Headspace.wmz',
    screen: 'effects',
    width: 760,
    height: 394,
    body: { left: 261, top: 0, width: 234, height: 394 },
  },
  {
    id: 'cerulean',
    label: 'Cerulean',
    manifest: 'cerulean.wms',
    credit: 'Microsoft Corporation',
    group: 'microsoft',
    hasPreview: true,
    archivedAs: 'cerulean.wmz',
    width: 237,
    height: 412,
    body: { left: 0, top: 106, width: 237, height: 306 },
  },
];

export const DEFAULT_SKIN: SkinManifest = SKINS[0];

/** A screenshot of it, when the Archive has one. The small ones are JPEGs, whose edges are smeared. */
export const previewUrl = (skin: SkinManifest): string | null => {
  if (!skin.hasPreview) return null;
  const name = 'item' in skin ? (skin.file.split('/').pop() ?? '') : skin.archivedAs;
  return archiveUrl(PREVIEW_ITEM, name.replace(/\.wmz$/i, '.png'));
};

/** Look up a skin by id, falling back to the default for one that is gone. */
export async function findSkin(id: string): Promise<SkinManifest> {
  const installed = SKINS.find((skin) => skin.id === id);
  if (installed) return installed;
  // Every page loads this module, and few visitors need the list.
  const { default: archived } = await import('./archiveSkins.json');
  return (archived as ArchivedSkin[]).find((skin) => skin.id === id) ?? DEFAULT_SKIN;
}
