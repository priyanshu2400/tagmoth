// Regenerates the gallery images in src/templates/thumbs after a template changes.
// Run it with both local Workers running: node scripts/thumbnails.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

const app = 'http://127.0.0.1:8787'
const slugs = ['portfolio', 'timer', 'invitation', 'palette', 'menu', 'cloud-hop', 'report', 'resume', 'alpine-days']
const out = new URL('../src/templates/thumbs/', import.meta.url)
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const page = await browser.newPage({ viewport: { width: 1000, height: 700 }, reducedMotion: 'reduce' })
for (const slug of slugs) {
  await page.goto(app + '/examples/' + slug)
  const frame = page.locator('iframe')
  await frame.waitFor()
  // Fill a 16:9 window, without the example toolbar.
  await page.setViewportSize({ width: 1000, height: 563 })
  await frame.evaluate(element => { element.style.cssText = 'position:fixed;inset:0;width:1000px;height:563px;z-index:9' })
  await page.waitForTimeout(700)
  const shot = (await page.screenshot()).toString('base64')
  const webp = await page.evaluate(async data => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + data
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 800
    canvas.height = 450
    const pen = canvas.getContext('2d')
    pen.imageSmoothingQuality = 'high'
    pen.drawImage(image, 0, 0, 800, 450)
    return canvas.toDataURL('image/webp', 0.82).split(',')[1]
  }, shot)
  writeFileSync(new URL(slug + '.webp', out), Buffer.from(webp, 'base64'))
  console.log(slug, Math.round(webp.length * 0.75 / 1024) + ' KiB')
}
await browser.close()
