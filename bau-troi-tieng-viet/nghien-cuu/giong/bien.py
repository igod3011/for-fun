import json,os,subprocess,sys
from cham import *
JS=os.path.join(os.path.dirname(os.path.abspath(__file__)),'ket.js')
T=[l for l in open(os.environ.get('CAU','cauA.txt')).read().split('\n') if l]
def each(P,free=True,d='bv'):
    subprocess.run(['node',JS,d],input='\n'.join(T)+'\n',text=True,check=True,stdout=subprocess.DEVNULL,env={**os.environ,'P':json.dumps(P)})
    xs=[load(f'{d}/{i}.wav') for i in range(len(T))];L=[];C=[]
    for i,e in enc(xs):
        t=T[i:i+6]; L+=[v.mean() for v in lp(e,t)]
        if free:
            for a,g in zip(t,W.model.generate(e,[SOT]*len(t),beam_size=1,max_length=48)):
                h=chuan(TK.decode([k for k in g.sequences_ids[0] if k<TK.eot]));a=chuan(a);C.append(min(1,ed(h,a)/len(a)))
    return np.array(L),np.array(C) if free else np.zeros(len(T))
def so(V,base={}):
    b,c=each(base); print(f'gốc logP {b.mean():.3f} CER {c.mean():.3f}',flush=True)
    for n,P in V:
        l,k=each({**base,**P}); d=l-b; print(f'{n:28s} dlogP {d.mean():+.3f} ±{d.std()/len(d)**.5:.3f}  CER {k.mean():.3f} d{(k-c).mean():+.3f} ±{(k-c).std()/len(d)**.5:.3f}',flush=True)
if __name__=='__main__': so([tuple(x) for x in json.load(open(sys.argv[1]))])
