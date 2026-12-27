// Bundle the trainer as a portable HTML file. No packages or network access needed.
const fs=require('node:fs');
const crypto=require('node:crypto');
const read=name=>fs.readFileSync(name,'utf8').replace(/\r\n/g,'\n');
const scene='data:image/svg+xml;base64,'+Buffer.from(read('hills.svg')).toString('base64');
const summit='data:image/svg+xml;base64,'+Buffer.from(read('summit.svg')).toString('base64');
const scripts=[];
const html=read('index.html')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,name)=>'<style>'+read(name).replace('hills.svg',scene).replace('summit.svg',summit)+'</style>')
  .replace(/<script defer src="([^"]+)"><\/script>/g,(_,name)=>{scripts.push(read(name));return '';});
const bundle=scripts.join('\n;\n');
if(/<\/script/i.test(bundle))throw Error('Inline script contains a script closing tag.');
const hash=crypto.createHash('sha256').update(bundle).digest('base64');
fs.writeFileSync('Riichi Lab.html',html
  .replace("default-src 'self';","default-src 'none'; script-src 'sha256-"+hash+"';")
  .replace('</body>',()=>'<script>'+bundle+'</script>\n</body>'));
