# python3 dev/vat-pack.py <bakedir> [sheet.png] : preview sheet and js/vat.js (webp data uris)
import sys,os,io,base64,json,math
from PIL import Image,ImageDraw
import numpy as np
d=sys.argv[1]; here=os.path.dirname(os.path.abspath(__file__))
ids=sorted(f[:-4] for f in os.listdir(d) if f.endswith('.png') and f[0]!='_')
def prev(id,n):
    im=Image.open(f'{d}/{id}.png').convert('RGBA'); w=im.height; a=np.asarray(im.crop((0,0,w,w))).astype(float); t=np.asarray(im.crop((w,0,2*w,w))).astype(float)[...,:1]/255
    al=a[...,3:]/255; c=a[...,:3]*(0.25+0.85*t)+np.clip((t-.88)/.12,0,1)*60; o=np.clip(c*al+np.array([150,110,70])*(1-al),0,255).astype('uint8'); return Image.fromarray(o).resize((n,n),Image.LANCZOS)
if len(sys.argv)>2:
    sel=sys.argv[3:] or ids; n=300 if len(sel)>12 else 480; k=min(8 if n==300 else 4,len(sel)); s=Image.new('RGB',(k*n,math.ceil(len(sel)/k)*n)); dr=ImageDraw.Draw(s)
    for i,x in enumerate(sel): s.paste(prev(x,n),(i%k*n,i//k*n)); dr.text((i%k*n+6,i//k*n+4),x,fill='white')
    s.save(sys.argv[2])
else:
    o={}; tot=0
    for x in ids:
        im=Image.open(f'{d}/{x}.png').convert('RGBA'); b=io.BytesIO(); im.save(b,'WEBP',quality=68,alpha_quality=60,method=6); o[x]=base64.b64encode(b.getvalue()).decode(); tot+=len(o[x])
    open(here+'/../js/vat.js','w').write('/* Objects for Ghim.Items: left half flat print colours, right half tone. Modelled and lit by dev/vat-bake.js, packed by dev/vat-pack.py */\n(function(r){const G=r.Ghim=r.Ghim||{};G.VATANH='+json.dumps(o,separators=(',',':'))+';})(window);\n'); print(len(o),tot)
