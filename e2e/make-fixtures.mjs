// Makes the test video (6 s VP9 WebM; Playwright's Chromium has no H.264) and a thumbnail. Run once: node e2e/make-fixtures.mjs
// The frames are drawn by Chromium and encoded by the ffmpeg that comes with Playwright.
import { spawn } from 'node:child_process'
import { readdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

const FPS = 10
const SECONDS = 6
const cache = join(homedir(), '.cache/ms-playwright')
const ffmpegDir = readdirSync(cache).find((d) => d.startsWith('ffmpeg-'))
if (!ffmpegDir) throw new Error('Run: npx playwright install ffmpeg')

const browser = await chromium.launch()
const page = await browser.newPage()
const frames = await page.evaluate(
  ({ fps, seconds }) => {
    const canvas = document.createElement('canvas')
    canvas.width = 320
    canvas.height = 180
    const g = canvas.getContext('2d')
    const out = []
    for (let i = 0; i < fps * seconds; i++) {
      g.fillStyle = '#5b3fd9'
      g.fillRect(0, 0, 320, 180)
      g.fillStyle = '#ffb020'
      g.fillRect((i * 4) % 320, 140, 40, 20)
      g.fillStyle = '#fff'
      g.font = 'bold 48px sans-serif'
      g.fillText(`Test ad ${(i / fps).toFixed(1)}`, 16, 80)
      out.push(canvas.toDataURL('image/jpeg', 0.8).split(',')[1])
    }
    return out
  },
  { fps: FPS, seconds: SECONDS },
)
await browser.close()

writeFileSync('e2e/fixtures/thumb.jpg', Buffer.from(frames[10], 'base64'))
const ffmpeg = spawn(join(cache, ffmpegDir, 'ffmpeg-linux'), [
  '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', 'pipe:0',
  '-c:v', 'libvpx-vp9', '-b:v', '200k', '-deadline', 'realtime', '-cpu-used', '8', 'e2e/fixtures/ad.webm',
], { stdio: ['pipe', 'inherit', 'inherit'] })
for (const frame of frames) ffmpeg.stdin.write(Buffer.from(frame, 'base64'))
ffmpeg.stdin.end()
await new Promise((resolve, reject) => ffmpeg.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg ${code}`)))))
console.log('e2e/fixtures/ad.webm and thumb.jpg written')
