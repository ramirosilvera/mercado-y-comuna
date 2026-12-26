// Dibuja el ícono original (engranaje y balanza de dos colores) y lo exporta en PNG.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { writeFileSync } from 'node:fs';
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<rect width="100" height="100" fill="#23221c"/>
<path d="M50 12 A38 38 0 0 0 50 88 Z" fill="#c4553d"/>
<path d="M50 12 A38 38 0 0 1 50 88 Z" fill="#2f7f9e"/>
<circle cx="50" cy="50" r="22" fill="#e9dfc3"/>
<g fill="#23221c"><rect x="47.5" y="34" width="5" height="32"/><rect x="34" y="39" width="32" height="4"/>
<path d="M28 52h14a7 7 0 0 1-14 0z"/><path d="M58 52h14a7 7 0 0 1-14 0z"/><rect x="40" y="64" width="20" height="4"/></g>
</svg>`;
const b = await chromium.launch();
const p = await b.newPage();
for (const [size, out] of [[180, 'web/icono-180.png'], [192, 'web/icono-192.png'], [512, 'web/icono-512.png'], [1024, 'ios/Assets.xcassets/AppIcon.appiconset/icono-1024.png'], [192, 'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png']]) {
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(`<style>body{margin:0}svg{display:block;width:${size}px}</style>${svg}`);
  writeFileSync(out, await p.screenshot());
}
await b.close();
