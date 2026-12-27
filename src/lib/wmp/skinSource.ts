import { entryKey, readSkinArchive } from './skinArchive';
import {
  archiveUrl,
  type ArchivedSkin,
  type InstalledSkin,
  type SkinManifest,
} from './skinRegistry';

/**
 * Byte-level loading for .wms manifests.
 *
 * Skins of this era were authored in whatever the tool of the day emitted, and
 * the ones in `public/assets/skins` disagree:
 *
 *   headspace.wms  windows-1252, no BOM   (© in the copyright comment)
 *   cerulean.wms   windows-1252, no BOM
 *   MediaBay.wms   windows-1252, no BOM
 *   Corona.wms     UTF-16LE with BOM
 *   wood.wms       UTF-16LE with BOM
 *
 * `Response.text()` assumes UTF-8 and turns both of the last two into mojibake
 * that fails to parse, so we take the bytes and pick a decoder ourselves.
 */

/**
 * Decode manifest bytes to text.
 *
 * A BOM is authoritative when present. Without one, WMS predates UTF-8's
 * spread, so windows-1252 is the correct default rather than a fallback: it
 * maps every byte, which means decoding never throws and a mis-guess costs at
 * most a wrong glyph inside a comment.
 */
export function decodeSkinText(bytes: ArrayBuffer): string {
  const head = new Uint8Array(bytes.slice(0, 3));

  if (head[0] === 0xff && head[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes.slice(2));
  }
  if (head[0] === 0xfe && head[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(bytes.slice(2));
  }
  if (head[0] === 0xef && head[1] === 0xbb && head[2] === 0xbf) {
    return new TextDecoder('utf-8').decode(bytes.slice(3));
  }

  return new TextDecoder('windows-1252').decode(bytes);
}

/** An opened skin: its manifest, and where to read each picture from. */
export interface SkinFiles {
  manifest: string;
  /** Empty for a file the skin names but does not have. */
  urlOf: (filename: string) => string;
  /** Lets go of the memory the pictures take. */
  close: () => void;
}

/** The Archive can take ten seconds to answer. After this it will not. */
const DOWNLOAD_TIMEOUT_MS = 60_000;

const download = async (url: string): Promise<ArrayBuffer> => {
  const response = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`${response.status} for ${url}`);
  return response.arrayBuffer();
};

/** The Archive now and then drops a file halfway, and sends it whole the next time. */
const ATTEMPTS = 3;

const downloadWithRetries = async (url: string, attempts = ATTEMPTS): Promise<ArrayBuffer> => {
  try {
    return await download(url);
  } catch (error) {
    if (attempts <= 1) throw error;
    return downloadWithRetries(url, attempts - 1);
  }
};

/** Installed with the site, already unpacked. */
async function openInstalled(skin: InstalledSkin): Promise<SkinFiles> {
  const folder = `/assets/skins/${skin.id}`;
  return {
    manifest: decodeSkinText(await download(`${folder}/${skin.manifest}`)),
    urlOf: (filename) => `${folder}/${filename}`,
    close: () => {},
  };
}

/** Fetched from the Internet Archive and unpacked here. */
async function openArchived(skin: ArchivedSkin): Promise<SkinFiles> {
  const files = await readSkinArchive(await downloadWithRetries(archiveUrl(skin.item, skin.file)));
  const manifest = [...files].find(([name]) => name.endsWith('.wms'))?.[1];
  if (!manifest) throw new Error(`${skin.file} has no manifest`);

  const urls = new Map<string, string>();
  return {
    manifest: decodeSkinText(manifest.buffer),
    urlOf: (filename) => {
      const key = entryKey(filename);
      const bytes = files.get(key);
      if (!bytes) return '';
      const url = urls.get(key) ?? URL.createObjectURL(new Blob([bytes]));
      urls.set(key, url);
      return url;
    },
    close: () => urls.forEach((url) => URL.revokeObjectURL(url)),
  };
}

export const openSkin = (skin: SkinManifest): Promise<SkinFiles> =>
  'item' in skin ? openArchived(skin) : openInstalled(skin);
