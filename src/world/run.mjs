// Run from the repository root. Substitute only the temporary adapters in memory.
import {build,createServer} from 'vite'
import {execFileSync} from 'node:child_process'
const options={plugins:[{
  name:'highland-brook',
  enforce:'pre',
  transform(code,id){
    if(id.endsWith('/src/main.tsx'))return code.replace('import { course, golfer }',
      "import { course } from './world/course.ts'\nimport { golfer }")
    if(id.endsWith('/src/engine/demo/Hud.tsx'))return code
      .replace("'./view.ts'","'../../graphics/view.ts'")
      .replace("'./fixture.ts'","'../../world/course.ts'")
      .replace('<polygon points={outline} fill="url(#stripes)"/>',
        '<polygon points={outline} fill="url(#stripes)"/><ellipse cx="90" cy={my(58)} rx="22" ry="16" fill="#5499bb"/><ellipse cx="13" cy={my(316)} rx="23" ry="21" fill="#5499bb"/>')
  }
}]}
if(process.argv.includes('--build')){
  await build(options)
  execFileSync(process.execPath,['scripts/portable.mjs'])
}else{
  const server=await createServer({...options,server:{host:'127.0.0.1',port:5187,strictPort:true}})
  await server.listen()
  server.printUrls()
}
