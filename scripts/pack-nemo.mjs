// node scripts/pack-nemo.mjs /path/to/Little-Nemo.html
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const output = process.argv[2]
if (!output?.endsWith('.html')) throw new Error('Choose a new .html file for the book.')
const root = new URL('../public/nemo/', import.meta.url)
const read = path => readFileSync(new URL(path, root))
const files = {}
const types = { jpg: 'image/jpeg', ttf: 'font/ttf' }
for (const file of readdirSync(root, {recursive: true})) {
  const type = types[file.split('.').pop()]
  if (type) files[file.replaceAll('\\','/')] = 'data:' + type + ';base64,' + read(file).toString('base64')
}

// Inline the original bytes so a local browser can use the scans as WebGL textures.
const font = 'BerkshireSwash-Regular.ttf'
const css = read('book.css').toString().replace(font, files[font])
delete files[font]
const scripts = [`window.bookFiles = ${JSON.stringify(files)}`]
if (process.argv.includes('--compare')) scripts.push('window.compareLayouts = true')
const html = read('../nemo.html').toString()
  .replace('<link rel="stylesheet" href="nemo/book.css">', () => `<style>/*${read('OFL.txt')}*/\n${css}</style>`)
  .replace(/<script defer src="nemo\/(\w+\.js)"><\/script>/g, (_, file) => {
    scripts.push(read(file).toString())
    return ''
  })
  .replace('</body>', () => `<script>\n${scripts.join('\n')}\n</script>\n</body>`)
writeFileSync(output, html, {flag: 'wx'})
console.log(`Wrote ${output} (${(Buffer.byteLength(html) / 1e6).toFixed(1)} MB)`)
