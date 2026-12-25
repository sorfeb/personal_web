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

interface SkinBase {
  /** Stable id, and the persisted preference. */
  id: string;
  /** Shown in the skin picker. */
  label: string;
  /** Author credit, shown in the picker so attribution travels with the art. */
  credit: string;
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
}

export interface ArchivedSkin extends SkinBase {
  /** The Internet Archive item, and the `.wmz` in it. */
  item: string;
  file: string;
  /** Whether the Archive has a picture of it. */
  hasPreview: boolean;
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
    width: 760,
    height: 394,
    body: { left: 261, top: 0, width: 234, height: 394 },
  },
  {
    id: 'cerulean',
    label: 'Cerulean',
    manifest: 'cerulean.wms',
    credit: 'Microsoft Corporation',
    width: 237,
    height: 412,
    body: { left: 0, top: 106, width: 237, height: 306 },
  },
];

export const DEFAULT_SKIN: SkinManifest = SKINS[0];

export const previewUrl = (skin: SkinManifest): string | null =>
  'item' in skin && skin.hasPreview
    ? archiveUrl(
        PREVIEW_ITEM,
        `${skin.file
          .split('/')
          .pop()
          ?.replace(/\.wmz$/i, '')}_thumb.jpg`,
      )
    : null;

/** Look up a skin by id, falling back to the default for one that is gone. */
export async function findSkin(id: string): Promise<SkinManifest> {
  const installed = SKINS.find((skin) => skin.id === id);
  if (installed) return installed;
  // Every page loads this module, and few visitors need the list.
  const { default: archived } = await import('./archiveSkins.json');
  return (archived as ArchivedSkin[]).find((skin) => skin.id === id) ?? DEFAULT_SKIN;
}
