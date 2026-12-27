// node ket.js <outdir> [--cau|--hat] [giong] < lines  : one line of text -> one wav, name = line number
const fs=require('fs'),path=require('path'),T=require('../../voice.js');
const [,,out,...a]=process.argv; fs.mkdirSync(out,{recursive:true});
// P='{"sang":0.5,"NA.e.0":420}' overrides knobs or table cells
for(const [k,v] of Object.entries(JSON.parse(process.env.P||'{}'))){const p=k.split('.');if(p.length===1){T.NUM[k]=v;continue;}let o=T.bang;for(const q of p.slice(0,-1))o=o[q];o[p[p.length-1]]=v;}
const lines=fs.readFileSync(0,'utf8').split('\n').filter(Boolean); const giong=a.find(x=>!x.startsWith('--')); let ms=0,sec=0,mx=0; const moc=[];
function wav(f,x,sr){const b=Buffer.alloc(44+x.length*2);b.write('RIFF');b.writeUInt32LE(36+x.length*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(x.length*2,40);for(let i=0;i<x.length;i++)b.writeInt16LE(Math.max(-32768,Math.min(32767,Math.round(x[i]*32767))),44+i*2);fs.writeFileSync(f,b);}
lines.forEach((l,i)=>{const c=T.tach(l).flat().map(a=>a.S);const t=performance.now();const r=T.renderCau(c,{hat:a.includes('--hat'),giong});const d=performance.now()-t;ms+=d;if(i>5)mx=Math.max(mx,d);sec+=r.x.length/r.sr;moc.push(r.moc);wav(path.join(out,i+'.wav'),r.x,r.sr);});
fs.writeFileSync(path.join(out,'moc.json'),JSON.stringify({lines,moc}));
console.log(`${lines.length} files, ${(ms/lines.length).toFixed(2)} ms/file (max ${mx.toFixed(1)}), ${(sec*1000/ms).toFixed(0)}x realtime`);
