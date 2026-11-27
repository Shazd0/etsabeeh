import fs from 'node:fs'
import path from 'node:path'
import postcss from 'postcss'
import tailwind from '@tailwindcss/postcss'

const file = path.resolve('src/index.css')
const css = fs.readFileSync(file, 'utf8')
console.log('start', JSON.stringify(css.slice(0, 60)))
console.time('tailwind')
const result = await postcss([tailwind()]).process(css, { from: file })
console.timeEnd('tailwind')
console.log('out', result.css.length)
console.log('messages', result.messages.map((m) => m.type + ' ' + (m.dir || m.file || '')).slice(0, 20))
