import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { posix, resolve } from 'node:path'
import type { Plugin, ResolvedConfig } from 'vite'

async function filesIn(root: string, directory = ''): Promise<string[]> {
  const entries = await readdir(resolve(root, directory), { withFileTypes: true })
  const paths = await Promise.all(entries.map(entry => {
    const path = posix.join(directory, entry.name)
    return entry.isDirectory() ? filesIn(root, path) : [path]
  }))
  return paths.flat()
}

// Ship every generated chunk (including lazy pages and workers) and follow
// local references into public/, leaving unused source artwork off the wire.
export function offlineRelease(): Plugin {
  let config: ResolvedConfig
  return {
    name: 'offline-release',
    apply: 'build',
    configResolved(resolved) { config = resolved },
    async writeBundle(output) {
      const root = resolve(config.root, output.dir ?? config.build.outDir)
      const files = (await filesIn(root)).filter(file => !file.endsWith('.map') && !/^sw(?:-[a-f0-9]+)?\.js$/.test(file) && file !== 'release.json')
      const generated = config.build.assetsDir + '/'
      const included = new Set(files.filter(file => file === 'index.html' || file.startsWith(generated)))
      const entries: [string, string][] = []
      // Set iteration also visits entries added when walking CSS or manifest references.
      for (const file of included) {
        const bytes = await readFile(resolve(root, file))
        entries.push(['/' + file, 'sha256-' + createHash('sha256').update(bytes).digest('base64')])
        if (!/\.(?:html|css|js|json|webmanifest)$/.test(file)) continue
        const content = bytes.toString('utf8')
        for (const candidate of files) {
          if (included.has(candidate)) continue
          const relative = posix.relative(posix.dirname(file), candidate)
          if (content.includes('/' + candidate) || content.includes(relative)) included.add(candidate)
        }
      }
      entries.sort(([a], [b]) => a.localeCompare(b, 'en'))
      const template = await readFile(resolve(config.root, 'pwa-build/service-worker.js'), 'utf8')
      const manifest = JSON.stringify(entries)
      const version = createHash('sha256').update(template).update(manifest).digest('hex').slice(0, 20)
      const worker = template
        .replace("'__RELEASE_CACHE__'", JSON.stringify('shapes-release-' + version))
        .replace('/*__RELEASE_FILES__*/ []', () => manifest)
      await writeFile(resolve(root, 'sw.js'), worker)
      // Immutable worker URLs keep browser lifecycle checks from silently
      // installing a release that the player chose to defer. sw.js upgrades
      // existing installations to this consent-based update flow.
      const workerPath = '/sw-' + version + '.js'
      await writeFile(resolve(root, workerPath.slice(1)), worker)
      await writeFile(resolve(root, 'release.json'), JSON.stringify({ version, worker: workerPath }))
    },
  }
}
