import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
const op=JSON.parse(fs.readFileSync('data/raw/oblivion-plants.json','utf8'));
const outDir='public/images/ingame'; fs.mkdirSync(outDir,{recursive:true});
const UA={'User-Agent':'Mozilla/5.0 (X11; Linux x86_64) OblivionAlchemyIRL/1.0 (take-home project)'};
const report={ok:[],fail:[],dims:[]};
async function run(p){
  try{
    const html=await (await fetch(p.page,{headers:UA})).text();
    const srcs=[...html.matchAll(/src="(\/\/images\.uesp\.net\/[^"]+\.(?:jpg|jpeg|png))"/g)].map(m=>'https:'+m[1]);
    const cands=srcs.filter(u=>/(?:OBR?)-(?:flora|ingredient|item)-/i.test(u) && !/icon-/i.test(u));
    // expand thumbs to originals
    const origs=[...new Set(cands.map(u=>u.replace(/\/thumb\//,'/').replace(/\/\d+px-[^/]+$/,'') ))];
    let best=null;
    for(const u of origs.slice(0,6)){
      try{
        const r=await fetch(u,{headers:UA}); if(!r.ok) continue;
        const buf=Buffer.from(await r.arrayBuffer());
        const meta=await sharp(buf).metadata();
        if(!meta.width||!meta.height) continue;
        const score=meta.width*meta.height;
        if(!best||score>best.score) best={u,buf,meta,score};
      }catch{}
    }
    if(!best) { report.fail.push(p.slug); return; }
    const out=path.join(outDir,p.slug+'.webp');
    await sharp(best.buf).resize({width:960,withoutEnlargement:true}).webp({quality:82}).toFile(out);
    report.ok.push({slug:p.slug,src:best.u,w:best.meta.width,h:best.meta.height,outw:Math.min(960,best.meta.width),bytes:fs.statSync(out).size});
  }catch(e){ report.fail.push(p.slug+': '+String(e).slice(0,80)); }
}
let i=0; const workers=Array.from({length:8},async()=>{ while(i<op.length){ await run(op[i++]); } });
await Promise.all(workers);
fs.writeFileSync('/tmp/ingame_report.json',JSON.stringify(report,null,1));
console.log('ok',report.ok.length,'fail',report.fail.length);
console.log('dims sample:', report.ok.slice(0,6).map(x=>`${x.slug}:${x.w}x${x.h}`).join(' | '));
console.log('fails:', report.fail.slice(0,10));
