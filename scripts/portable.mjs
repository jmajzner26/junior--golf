import { readFile, writeFile } from 'node:fs/promises'

// The demo has one entry, one stylesheet and no external assets.
const html = await readFile('dist/index.html', 'utf8')
const script = html.match(/<script type="module"[^>]*src="(\/assets\/[^"]+\.js)"><\/script>/)
const style = html.match(/<link rel="stylesheet"[^>]*href="(\/assets\/[^"]+\.css)">/)
if (!script || !style) throw new Error('Unexpected Vite output. Check the portable entry.')
const js = await readFile('dist'+script[1],'utf8')
const css = await readFile('dist'+style[1],'utf8')
const portable = html
  .replace(style[0], () => '<style>'+css+'</style>')
  .replace(script[0], () => '<script type="module">'+js.replace(/<\/script/gi,'<\\/script')+'</script>')
await writeFile('dist/Road-to-D1.html',portable)

