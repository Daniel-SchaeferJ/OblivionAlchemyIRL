import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
const op=JSON.parse(fs.readFileSync('data/raw/oblivion-plants.json','utf8'));
const rp=JSON.parse(fs.readFileSync('data/raw/real-plants.json','utf8'));
const realDir='public/images/real', iconDir='public/images/oblivion';
fs.mkdirSync(realDir,{recursive:true}); fs.mkdirSync(iconDir,{recursive:true});
const UA={'User-Agent':'Mozilla/5.0 (X11; Linux x86_64) OblivionAlchemyIRL/1.0 (take-home project)'};
async function fetchBuf(url){ const r=await fetch(url,{headers:UA}); if(!r.ok) throw new Error(`HTTP ${r.status} ${url}`); return Buffer.from(await r.arrayBuffer()); }
const report={real:[], icons:[], errors:[]};
await Promise.all(rp.map(async p=>{
  try{
    const buf=await fetchBuf(p.image_url);
    const img=sharp(buf).rotate();
    const meta=await img.metadata();
    const out=path.join(realDir, p.slug+'.webp');
    await img.resize({width:900, withoutEnlargement:true}).webp({quality:82}).toFile(out);
    const sm=fs.statSync(out).size;
    report.real.push({slug:p.slug,w:meta.width,h:meta.height,bytes:sm,srcw:p.image_width});
  }catch(e){ report.errors.push({slug:p.slug,type:'real',err:String(e).slice(0,200)}); }
}));
await Promise.all(op.map(async p=>{
  try{
    // try original file first
    const orig=p.icon_url.replace(/\/thumb\/|\/\d+px-[^/]+$/g,'').replace('images.uesp.net/','images.uesp.net/');
    let buf;
    try { buf=await fetchBuf(orig); } catch { buf=await fetchBuf(p.icon_url); }
    const img=sharp(buf);
    const meta=await img.metadata();
    const out=path.join(iconDir, p.slug+'.png');
    // keep original resolution; ensure png
    await img.png().toFile(out);
    report.icons.push({slug:p.slug,w:meta.width,h:meta.height,bytes:fs.statSync(out).size});
  }catch(e){ report.errors.push({slug:p.slug,type:'icon',err:String(e).slice(0,200)}); }
}));
fs.writeFileSync('/tmp/img_report.json', JSON.stringify(report,null,1));
const minRealW=Math.min(...report.real.map(r=>r.w||0)), minIconW=Math.min(...report.icons.map(r=>r.w||0));
console.log('real', report.real.length, 'icons', report.icons.length, 'errors', report.errors.length);
console.log('real src dims min w:', minRealW, '| output total MB:', (report.real.reduce((a,b)=>a+b.bytes,0)/1e6).toFixed(2));
console.log('icon dims:', JSON.stringify(report.icons.slice(0,3)));
console.log('errors:', JSON.stringify(report.errors.slice(0,10)));
