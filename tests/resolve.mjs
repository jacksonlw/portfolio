// Lets `node --test` load the app's TypeScript as Next does: the `@/` alias points at src/, and
// extension-less relative imports find their .ts file.
import { existsSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { register } from 'node:module'

if (!globalThis.__resolveHookRegistered) {
  globalThis.__resolveHookRegistered = true
  register(import.meta.url)
}

const SRC = new URL('../src/', import.meta.url)

export async function resolve(specifier, context, next) {
  let url = null
  if (specifier.startsWith('@/')) url = new URL(specifier.slice(2), SRC)
  else if (/^\.\.?\//.test(specifier) && context.parentURL?.startsWith('file:'))
    url = new URL(specifier, context.parentURL)
  if (url && !/\.[cm]?[jt]sx?$/.test(url.pathname)) {
    for (const ext of ['.ts', '.tsx', '/index.ts']) {
      const file = fileURLToPath(url) + ext
      if (existsSync(file)) return next(pathToFileURL(file).href, context)
    }
  }
  return next(url ? url.href : specifier, context)
}
