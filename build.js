// Bundle the trainer as a portable HTML file. No packages or network access needed.
const fs=require('node:fs');
const crypto=require('node:crypto');
const path=require('node:path');

function generate(root=__dirname){
  const read=name=>fs.readFileSync(path.join(root,name),'utf8').replace(/\r\n/g,'\n');
  const scene='data:image/svg+xml;base64,'+Buffer.from(read('hills.svg')).toString('base64');
  const summit='data:image/svg+xml;base64,'+Buffer.from(read('summit.svg')).toString('base64');
  const scripts=[];
  const html=read('index.html')
    .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,name)=>'<style>'+read(name).replace('hills.svg',scene).replace('summit.svg',summit)+'</style>')
    .replace(/<script defer src="([^"]+)"><\/script>/g,(_,name)=>{scripts.push(read(name));return '';});
  const bundle=scripts.join('\n;\n');
  if(/<\/script/i.test(bundle))throw Error('Inline script contains a script closing tag.');
  const hash=crypto.createHash('sha256').update(bundle).digest('base64');
  return Buffer.from(html
    .replace("default-src 'self';","default-src 'none'; script-src 'sha256-"+hash+"';")
    .replace('</body>',()=>'<script>'+bundle+'</script>\n</body>'));
}

module.exports={generate};
if(require.main===module){
  const args=process.argv.slice(2);
  const target=path.join(__dirname,'Riichi Lab.html');
  if(!args.length)fs.writeFileSync(target,generate());
  else if(args.length===1&&args[0]==='--check'){
    if(fs.existsSync(target)&&fs.readFileSync(target).equals(generate())){
      console.log('Portable build matches byte-for-byte.');
    }else{
      console.error('Riichi Lab.html is missing or differs from the source. Run node build.js and review the diff.');
      process.exitCode=1;
    }
  }else{
    console.error('Usage: node build.js [--check]');
    process.exitCode=1;
  }
}
