// Build an offline edition with Node.js. Only the three campus scenes are included.
const fs = require('node:fs')
const path = require('node:path')
const read = name => fs.readFileSync(path.join(__dirname, 'public', name))
const source = name => read(name).toString('utf8').replace(/^\uFEFF/, '')
const data = (name, mime) => 'data:' + mime + ';base64,' + read(name).toString('base64')
const scenes = JSON.parse(fs.readFileSync(path.join(__dirname,'locations.json'),'utf8').replace(/^\uFEFF/,''))
if (scenes.length !== 3 || scenes.some(s => s.image)) throw Error('Review campus assets before rebuilding')
const files = {}
for (let i=0; i<3; i++) {
  for (const suffix of ['.webp','-small.webp']) files[i+suffix] = data(i+suffix,'image/webp')
}
for (const building of [0,2]) {
  for (let floor=1; floor<=7; floor++) {
    const name = 'plans/'+building+'-'+floor+'.svg'
    files[name] = data(name, 'image/svg+xml')
  }
}
const css = source('style.css').replace(/url\(((?:ru|en)\.woff2)\)/g, (_,file)=>'url('+data(file,'font/woff2')+')')
const scripts = ['icons.js','plans/bounds.js','viewer.js','app.js','map.js']
const encode = value => JSON.stringify(value).replace(/</g,'\\u003c')
const inline = [
  'window.offlineTour={locations:'+encode(scenes)+',files:'+encode(files)+'};',
  'offlineTour.files["capture.html"]=URL.createObjectURL(new Blob(['+encode(source('capture.html'))+'],{type:"text/html;charset=utf-8"}));',
  ...scripts.map(source)
].map(js=>'<script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>').join('\n')
const html = source('index.html').replace(/<script defer[^>]*><\/script>/g,'')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
  .replaceAll('"globe.svg"','"'+data('globe.svg','image/svg+xml')+'"')
  .replace('</body>',()=>inline+'\n<!--\n'+source('manrope.txt')+'\n'+source('lucide.txt')+'\n-->\n</body>')
fs.writeFileSync(path.join(__dirname,'MIIGAiK.html'),html)

