# judge: mean log P(true text | audio) + CER / syllable error of free transcription
import os,sys,re,unicodedata; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from asrlib import *
import ctranslate2
from faster_whisper import WhisperModel
from faster_whisper.tokenizer import Tokenizer
W=WhisperModel(os.environ['WHISPER_CT2'],device='cpu',compute_type='int8',cpu_threads=4)
TK=Tokenizer(W.hf_tokenizer,True,task='transcribe',language='vi')
NF=int(__import__('os').environ.get('NF','1000'))
def feats(xs):   # shorter window than 30 s: ~5x faster, scores within ~0.2
    nf=NF if NF>=3000 else min(NF,max(400,int(max(len(x) for x in xs)/160)+120)); F=[]
    for x in xs:
        x=np.concatenate([np.zeros(4800,np.float32),x]); x=np.pad(x[:nf*160],(0,max(0,nf*160-len(x)))); F.append(W.feature_extractor(x)[:,:nf])
    return ctranslate2.StorageView.from_array(np.ascontiguousarray(np.stack(F).astype(np.float32)))
def enc(xs,b=6):
    for i in range(0,len(xs),b): yield i,W.model.encode(feats(xs[i:i+b]))
SOT=[TK.sot,TK.language,TK.transcribe,TK.no_timestamps] if hasattr(TK,'language') else None
SOT=list(TK.sot_sequence)+[TK.no_timestamps]
def lp(e,texts):
    tk=[TK.encode(' '+t) for t in texts]
    r=W.model.align(e,SOT,tk,[e.shape[1]]*len(tk))
    return [np.log(np.maximum(1e-9,a.text_token_probs)) for a in r]
def chuan(s): return re.sub(r'\s+',' ',re.sub(r'[^\w ]',' ',unicodedata.normalize('NFC',s).lower())).strip()
def ed(a,b):
    d=list(range(len(b)+1))
    for i,x in enumerate(a,1):
        p,d[0]=d[0],i
        for j,y in enumerate(b,1): p,d[j]=d[j],min(d[j]+1,d[j-1]+1,p+(x!=y))
    return d[-1]
def diem(files,texts,free=True,show=False):
    xs=[load(f) for f in files]; L=[];ce=cn=se=sn=0
    for i,e in enc(xs):
        T=texts[i:i+6]; L+=[v.mean() for v in lp(e,T)]
        if free:
            r=W.model.generate(e,[SOT]*len(T),beam_size=5,max_length=80,suppress_blank=True)
            for t,g in zip(T,r):
                h=chuan(TK.decode([k for k in g.sequences_ids[0] if k<TK.eot])); t=chuan(t)
                ce+=ed(h,t);cn+=len(t);se+=ed(h.split(),t.split());sn+=len(t.split())
                if show: print('  ',t,'=>',h)
    return np.mean(L),ce/max(1,cn),se/max(1,sn)
if __name__=='__main__':
    d,txt=sys.argv[1:3]; T=[l for l in open(txt).read().split('\n') if l]
    print(d,'logP %.3f CER %.2f SER %.2f'%diem([f'{d}/{i}.wav' for i in range(len(T))],T,show='-v' in sys.argv))
