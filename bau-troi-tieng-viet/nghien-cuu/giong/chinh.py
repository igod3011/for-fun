import json,os,subprocess,sys,time
from cham import *
JS=os.path.join(os.path.dirname(os.path.abspath(__file__)),'ket.js')
T=[l for l in open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'cau/cau_chinh.txt')).read().split('\n') if l]
def f(P,d='tn'):
    subprocess.run(['node',JS,d],input='\n'.join(T)+'\n',text=True,check=True,stdout=subprocess.DEVNULL,env={**os.environ,'P':json.dumps(P)})
    return diem([f'{d}/{i}.wav' for i in range(len(T))],T,free=False)[0]
# name: (start, step, lo, hi)
K=json.load(open(sys.argv[1])); out=sys.argv[2]
P=json.load(open(out)) if os.path.exists(out) else {}
best=f(P); print('start',round(best,3),flush=True)
for sweep in range(int(sys.argv[3])):
    for k,(v0,st,lo,hi) in K.items():
        cur=P.get(k,v0); st/=1.6**sweep
        for sg in (1,-1):
            moved=False; s=st
            while True:
                x=min(hi,max(lo,cur+sg*s)); 
                if x==cur: break
                v=f({**P,k:round(x,4)})
                if v>best+0.004: best=v;P[k]=round(x,4);cur=x;moved=True;json.dump(P,open(out,'w'))
                else: break
            if moved: break
        print(sweep,k,round(cur,3),round(best,3),flush=True)
