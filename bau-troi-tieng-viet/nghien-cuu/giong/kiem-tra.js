// node kiem-tra.js : renders every star and all lines of Kiều (spoken + sung); fails on NaN, silence, clipping, clicks at the edges
global.window=global; require('../../data/am.js'); require('../../data/kieu.js'); const T=require('../../voice.js');
let hong=0,dem=0,ms=0,cham=0,lon=0; const loi={};
function xem(ten,x){dem++;let e=0,p=0,xau=null,im=0,im0=0;for(let i=0;i<x.length;i++){const v=x[i];if(!Number.isFinite(v)){xau='NaN';break;}e+=v*v;const a=Math.abs(v);if(a>p)p=a;if(a<1e-4){im++;if(im>im0)im0=im;}else im=0;}
  if(!xau){const r=Math.sqrt(e/Math.max(1,x.length));if(!x.length||r<0.02)xau='câm';else if(p>0.97)xau='vỡ';else if(Math.abs(x[0])>0.002||Math.abs(x[x.length-1])>0.002)xau='lụp bụp đầu/cuối';else if(im0>T.SR*0.35)xau='đứt quãng';}
  lon=Math.max(lon,p);if(xau){hong++;(loi[xau]=loi[xau]||[]).push(ten);}}
function mot(ten,ds,o){const t=performance.now();const r=T.renderCau(ds,o);const d=performance.now()-t;ms+=d;xem(ten,r.x);return d;}
let am=0;AM.s.forEach(s=>{const S=T.phanTich(s[0]);if(!S){hong++;(loi['không đọc được']=loi['không đọc được']||[]).push(s[0]);return;}const d=mot(s[0],[S]);if(++am>50)cham=Math.max(cham,d);});
console.log(`${am} âm tiết, trung bình ${(ms/am).toFixed(2)} ms, chậm nhất ${cham.toFixed(1)} ms, đỉnh ${lon.toFixed(3)}`);
for(const hat of [false,true]){ms=0;let n=0;KIEU.lines.forEach((l,i)=>{T.tach(l).forEach((c,j)=>{n++;mot((hat?'hát ':'')+(i+1)+': '+l,c.map(a=>a.S),{hat,viTri:i});});});console.log(`${KIEU.lines.length} câu Kiều ${hat?'hát':'đọc'}, ${(ms/n).toFixed(1)} ms mỗi vế, đỉnh ${lon.toFixed(3)}`);}
for(const k in loi)console.log(k,loi[k].length,loi[k].slice(0,8));
console.log(hong?`HỎNG ${hong}/${dem}`:`ĐẠT ${dem}/${dem}`);process.exit(hong?1:0);
