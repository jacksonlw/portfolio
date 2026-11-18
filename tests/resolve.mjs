// Lets `node --test` load the site's TypeScript as Next does: the `@/` alias and extensionless
// relative imports both resolve to the .ts file.
import { existsSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'

const SRC = path.resolve(fileURLToPath(import.meta.url), '../../src')

export async function resolve(specifier, context, next) {
  let target = null
  if (specifier.startsWith('@/')) target = path.join(SRC, specifier.slice(2))
  else if (specifier.startsWith('.') && context.parentURL?.startsWith('file:'))
    target = path.resolve(
      path.dirname(fileURLToPath(context.parentURL)),
      specifier
    )
  if (target && !path.extname(target)) {
    for (const f of [
      `${target}.ts`,
      `${target}.tsx`,
      path.join(target, 'index.ts')
    ])
      if (existsSync(f)) return next(pathToFileURL(f).href, context)
  }
  if (target) return next(pathToFileURL(target).href, context)
  return next(specifier, context)
}
