/**
 * Reads a `.wmz` skin, which is a zip under another name.
 *
 * The browser already has the hard half of a zip reader (`DecompressionStream`),
 * so this only finds the entries. It covers what skins use: stored and deflated
 * entries, no encryption, no zip64.
 */

const END_OF_DIRECTORY = 0x06054b50;
const DIRECTORY_ENTRY = 0x02014b50;
/** The end record is 22 bytes plus a comment of at most 65535. */
const END_RECORD_SIZE = 22;
const LONGEST_END_RECORD = END_RECORD_SIZE + 0xffff;

const STORED = 0;
const DEFLATED = 8;

/** Skins come from strangers. A small file must not unpack into gigabytes. */
const MAX_UNPACKED_BYTES = 64 * 1024 * 1024;

/** `Art\Head.BMP` and `head.bmp` are the same file to a skin. */
export const entryKey = (name: string): string =>
  (name.replaceAll('\\', '/').split('/').pop() ?? '').toLowerCase();

const inflate = async (bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> => {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
};

/**
 * Unpack an archive.
 *
 * @returns the files by `entryKey`: skins refer to them by bare name, in any case
 * @throws when it is not a zip this can read
 */
export async function readSkinArchive(
  archive: ArrayBuffer,
): Promise<Map<string, Uint8Array<ArrayBuffer>>> {
  const view = new DataView(archive);

  let end = archive.byteLength - END_RECORD_SIZE;
  const earliest = Math.max(0, archive.byteLength - LONGEST_END_RECORD);
  while (end >= earliest && view.getUint32(end, true) !== END_OF_DIRECTORY) end -= 1;
  if (end < earliest) throw new Error('Not a skin archive');

  const count = view.getUint16(end + 10, true);
  let cursor = view.getUint32(end + 16, true);
  let unpacked = 0;
  const packed: { key: string; method: number; bytes: Uint8Array<ArrayBuffer> }[] = [];

  for (let i = 0; i < count; i += 1) {
    if (view.getUint32(cursor, true) !== DIRECTORY_ENTRY) throw new Error('Damaged skin archive');
    const method = view.getUint16(cursor + 10, true);
    const packedSize = view.getUint32(cursor + 20, true);
    unpacked += view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const header = view.getUint32(cursor + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(archive, cursor + 46, nameLength));
    cursor += 46 + nameLength + extraLength + commentLength;

    if (unpacked > MAX_UNPACKED_BYTES) throw new Error('Skin archive is too large');
    const key = entryKey(name);
    if (!key || (method !== STORED && method !== DEFLATED)) continue;

    // The local header repeats the name and extra field, with lengths of its own.
    const start =
      header + 30 + view.getUint16(header + 26, true) + view.getUint16(header + 28, true);
    // A copy, so that a stored entry does not keep the whole archive as its buffer.
    packed.push({ key, method, bytes: new Uint8Array(archive.slice(start, start + packedSize)) });
  }

  const files = await Promise.all(
    packed.map(
      async ({ key, method, bytes }) =>
        [key, method === DEFLATED ? await inflate(bytes) : bytes] as const,
    ),
  );
  return new Map(files);
}
