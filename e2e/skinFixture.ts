import { crc32, deflateRawSync } from 'node:zlib';

/** A 24-bit bitmap, the format most skins are drawn in. */
const bitmap = (
  width: number,
  height: number,
  colorAt: (x: number, y: number) => [red: number, green: number, blue: number],
): Buffer => {
  const rowSize = Math.ceil((width * 3) / 4) * 4;
  const file = Buffer.alloc(54 + rowSize * height);
  file.write('BM');
  file.writeUInt32LE(file.length, 2);
  file.writeUInt32LE(54, 10);
  file.writeUInt32LE(40, 14);
  file.writeInt32LE(width, 18);
  file.writeInt32LE(height, 22);
  file.writeUInt16LE(1, 26);
  file.writeUInt16LE(24, 28);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [red, green, blue] = colorAt(x, y);
      // Rows run upwards, colours backwards.
      file.set([blue, green, red], 54 + (height - 1 - y) * rowSize + x * 3);
    }
  }
  return file;
};

const zip = (files: Record<string, Buffer>): Buffer => {
  const locals: Buffer[] = [];
  const directory: Buffer[] = [];
  let offset = 0;
  for (const [index, [name, bytes]] of Object.entries(files).entries()) {
    // Real skins hold both kinds of entry.
    const method = index % 2 ? 0 : 8;
    const packed = method ? deflateRawSync(bytes) : bytes;
    const shared = Buffer.alloc(26);
    shared.writeUInt16LE(20, 0);
    shared.writeUInt16LE(method, 4);
    shared.writeUInt32LE(crc32(bytes), 10);
    shared.writeUInt32LE(packed.length, 14);
    shared.writeUInt32LE(bytes.length, 18);
    shared.writeUInt16LE(name.length, 22);

    const local = Buffer.concat([Buffer.from('PK\x03\x04'), shared, Buffer.from(name), packed]);
    const entry = Buffer.alloc(14);
    entry.writeUInt32LE(offset, 10);
    directory.push(
      Buffer.concat([Buffer.from('PK\x01\x02\x14\x00'), shared, entry, Buffer.from(name)]),
    );
    locals.push(local);
    offset += local.length;
  }
  const entries = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.write('PK\x05\x06');
  end.writeUInt16LE(directory.length, 8);
  end.writeUInt16LE(directory.length, 10);
  end.writeUInt32LE(entries.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, entries, end]);
};

/** Left half of the transport is Play, right half Pause. */
const LEFT = '#00FF00';
const RIGHT = '#0000FF';

/**
 * A skin drawn for the tests, with the habits that real ones have: a preview
 * before the main window, a window as big as its picture, a colour given by
 * name, names in the wrong case, a panel that a script would open, and a
 * decoration lying over the buttons.
 */
export const SKIN_ARCHIVE = zip({
  'test.wms': Buffer.from(`
    <theme title="Test" author="Nobody">
      <view id="preview" backgroundImage="body.bmp" />
      <view id="main" backgroundImage="Body.BMP" clippingColor="red">
        <buttongroup left="20" top="20" image="keys.bmp" mappingImage="map.bmp">
          <buttonelement mappingColor="${LEFT}" onClick="jscript:player.controls.play();" />
          <buttonelement mappingColor="${RIGHT}" onClick="player.controls.pause()" />
        </buttongroup>
        <subview id="panel" visible="false" backgroundImage="body.bmp" zIndex="5" />
        <subview id="glare" backgroundImage="glare.bmp" zIndex="9" passThrough="true" />
      </view>
    </theme>`),
  // A clear corner, to tell the outline from the box.
  'body.bmp': bitmap(240, 120, (x, y) => (x < 10 && y < 10 ? [255, 0, 0] : [40, 60, 90])),
  'keys.bmp': bitmap(80, 40, (x) => (x < 40 ? [90, 200, 90] : [200, 200, 90])),
  'map.bmp': bitmap(80, 40, (x) => (x < 40 ? [0, 255, 0] : [0, 0, 255])),
  'glare.bmp': bitmap(240, 120, () => [255, 0, 255]),
});
