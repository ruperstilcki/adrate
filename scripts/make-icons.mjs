// Renders public/icons/*.png from the launcher star (the same art as the Android icon). Run: node scripts/make-icons.mjs
import { chromium } from '@playwright/test'

const star = 'M54,30 L59.64,46.23 L76.83,46.58 L63.13,56.97 L68.11,73.42 L54,63.6 L39.89,73.42 L44.87,56.97 L31.17,46.58 L48.36,46.23 Z'
// "any": rounded tile. "maskable": full-bleed square, the star inside the 80 % safe zone.
const svg = (maskable) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="18 18 72 72" width="100%" height="100%">` +
  `<rect x="18" y="18" width="72" height="72" rx="${maskable ? 0 : 16}" fill="#5B3FD9"/>` +
  `<path fill="#FFB020" d="${star}" transform="${maskable ? 'translate(54 54) scale(0.8) translate(-54 -54)' : ''}"/></svg>`

const browser = await chromium.launch()
const page = await browser.newPage()
for (const [file, size, maskable] of [
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['maskable-512.png', 512, true],
]) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<body style="margin:0;background:transparent">${svg(maskable)}</body>`)
  await page.screenshot({ path: `public/icons/${file}`, omitBackground: true })
}
await browser.close()
console.log('public/icons written')
