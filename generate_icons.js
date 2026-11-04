const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 512,
    height: 512,
    show: false,
    frame: false,
    transparent: true,
    webPreferences: {
      offscreen: true
    }
  });

  const sizes = [
    { name: 'tray-icon-16.png', size: 16, svgFile: 'tray-icon.svg' },
    { name: 'tray-icon-24.png', size: 24, svgFile: 'tray-icon.svg' },
    { name: 'tray-icon-32.png', size: 32, svgFile: 'tray-icon.svg' },
    { name: 'icon-48.png', size: 48, svgFile: 'icon.svg' },
    { name: 'icon-64.png', size: 64, svgFile: 'icon.svg' },
    { name: 'icon-128.png', size: 128, svgFile: 'icon.svg' },
    { name: 'icon-256.png', size: 256, svgFile: 'icon.svg' },
    { name: 'icon.png', size: 256, svgFile: 'icon.svg' },
    { name: 'tray-icon.png', size: 32, svgFile: 'tray-icon.svg' }
  ];

  for (const item of sizes) {
    const svgPath = path.join(__dirname, 'assets', item.svgFile);
    const svgContent = fs.readFileSync(svgPath, 'utf8');
    
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          * { margin: 0; padding: 0; }
          body { background: transparent; overflow: hidden; width: ${item.size}px; height: ${item.size}px; }
          svg { width: 100%; height: 100%; display: block; }
        </style>
      </head>
      <body>
        ${svgContent}
      </body>
      </html>
    `;

    win.setSize(item.size, item.size);
    await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    // Wait a brief tick for render
    await new Promise(r => setTimeout(r, 100));

    const image = await win.capturePage({ x: 0, y: 0, width: item.size, height: item.size });
    const buffer = image.toPNG();
    const outputPath = path.join(__dirname, 'assets', item.name);
    fs.writeFileSync(outputPath, buffer);
    console.log(`Generated: ${item.name} (${item.size}x${item.size})`);
  }

  console.log('All icons generated successfully!');
  app.quit();
});
