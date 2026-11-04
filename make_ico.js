const fs = require('fs');
const path = require('path');

function createIcoFromPngs(pngPaths, outputPath) {
  const images = pngPaths.map(p => {
    const data = fs.readFileSync(p);
    const filename = path.basename(p);
    // extract size from filename e.g. icon-16.png or tray-icon-16.png
    const match = filename.match(/(\d+)/);
    const size = match ? parseInt(match[1], 10) : 32;
    return { size, data };
  });

  const count = images.length;
  // ICONDIR header: 6 bytes
  const headerSize = 6;
  // ICONDIRENTRY: 16 bytes per image
  const directorySize = 16 * count;
  let offset = headerSize + directorySize;

  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // ICO type
  header.writeUInt16LE(count, 4); // Count

  const entries = [];
  const buffers = [header];

  for (const img of images) {
    const entry = Buffer.alloc(16);
    const w = img.size >= 256 ? 0 : img.size;
    const h = img.size >= 256 ? 0 : img.size;
    
    entry.writeUInt8(w, 0); // Width
    entry.writeUInt8(h, 1); // Height
    entry.writeUInt8(0, 2); // Color palette
    entry.writeUInt8(0, 3); // Reserved
    entry.writeUInt16LE(1, 4); // Color planes
    entry.writeUInt16LE(32, 6); // Bits per pixel
    entry.writeUInt32LE(img.data.length, 8); // Image size in bytes
    entry.writeUInt32LE(offset, 12); // Image offset

    entries.push(entry);
    offset += img.data.length;
  }

  buffers.push(...entries);
  for (const img of images) {
    buffers.push(img.data);
  }

  const icoBuffer = Buffer.concat(buffers);
  fs.writeFileSync(outputPath, icoBuffer);
  console.log(`ICO created successfully at: ${outputPath} (${icoBuffer.length} bytes, ${count} resolutions)`);
}

const assetsDir = path.join(__dirname, 'assets');
const pngFiles = [
  path.join(assetsDir, 'tray-icon-16.png'),
  path.join(assetsDir, 'tray-icon-24.png'),
  path.join(assetsDir, 'tray-icon-32.png'),
  path.join(assetsDir, 'icon-48.png'),
  path.join(assetsDir, 'icon-64.png'),
  path.join(assetsDir, 'icon-128.png'),
  path.join(assetsDir, 'icon-256.png')
];

createIcoFromPngs(pngFiles, path.join(assetsDir, 'icon.ico'));
