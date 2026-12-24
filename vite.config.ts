import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** Writes sw.js after the build, listing every published file so the game works offline. */
function offline(): Plugin {
  let out = 'dist';
  return {
    name: 'offline',
    apply: 'build',
    configResolved(c) {
      out = c.build.outDir;
    },
    closeBundle() {
      const files = readdirSync(out, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile() && f.name !== 'sw.js')
        .map((f) => join(f.parentPath, f.name).slice(join(out, '/').length).replaceAll('\\', '/'))
        .sort();
      const hash = createHash('sha256');
      for (const f of files) hash.update(f).update(readFileSync(join(out, f)));
      const worker = readFileSync('src/ui/sw.js', 'utf8')
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('[/* FILES */]', JSON.stringify(['./', ...files.filter((f) => f !== 'index.html')]));
      writeFileSync(join(out, 'sw.js'), worker);
    },
  };
}

// relative paths, so the game runs from any folder, such as /MinimaRisk/
export default defineConfig({ base: './', plugins: [offline()] });
