/// <reference types="vitest/config" />
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/** Writes _headers into the build output for Cloudflare Pages: the Content-Security-Policy needs the Supabase origin from the env. */
function securityHeaders(supabaseUrl: string | undefined): Plugin {
  let outDir = 'dist'
  return {
    name: 'adrate-security-headers',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      // Without a server the app shows "not configured"; the policy then allows no outside origin at all.
      const origin = supabaseUrl ? [new URL(supabaseUrl).origin] : []
      const directive = (name: string, ...sources: string[]) => [name, ...sources].join(' ')
      const csp = [
        directive('default-src', "'self'"),
        directive('script-src', "'self'"),
        // React sets style={…} through the CSSOM, which style-src does not restrict.
        directive('style-src', "'self'"),
        // Thumbnails from Supabase Storage and Google profile pictures.
        directive('img-src', "'self'", ...origin, 'https://*.googleusercontent.com'),
        // Ad videos from Supabase Storage; blob: for the admin's preview of a picked file.
        directive('media-src', "'self'", 'blob:', ...origin),
        directive('connect-src', "'self'", ...origin),
        directive('font-src', "'self'"),
        directive('object-src', "'none'"),
        directive('base-uri', "'self'"),
        directive('form-action', "'self'"),
        directive('frame-ancestors', "'none'"),
      ].join('; ')
      const headers = [
        '/*',
        `  Content-Security-Policy: ${csp}`,
        '  X-Content-Type-Options: nosniff',
        '  Referrer-Policy: no-referrer',
        '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
        '/',
        '  Cache-Control: no-cache',
        '/index.html',
        '  Cache-Control: no-cache',
        '/assets/*',
        '  Cache-Control: public, max-age=31536000, immutable',
        '',
      ].join('\n')
      writeFileSync(resolve(outDir, '_headers'), headers)
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, import.meta.dirname), ...process.env }
  return {
    plugins: [react(), securityHeaders(env.VITE_SUPABASE_URL)],
    build: {
      rolldownOptions: {
        // Libraries change less often than the app: their own file stays cached between releases.
        output: { codeSplitting: { groups: [{ name: 'vendor', test: /node_modules/ }] } },
      },
    },
    define: {
      __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync(resolve(import.meta.dirname, 'package.json'), 'utf8')).version),
    },
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts'],
    },
  }
})
