# forced choice inside minimal sets, in a carrier phrase; prior of the recogniser removed per column
import subprocess,os
from cham import *
KHUNG='từ này là %s'
SETS={
'thanh ma':'ma mà mả mã má mạ','thanh la':'la là lả lã lá lạ','thanh bao':'bao bào bảo bão báo bạo','thanh tu':'tu tù tủ tũ tú tụ','thanh nghi':'nghi nghì nghỉ nghĩ nghí nghị','thanh vân':'vân vần vẩn vẫn vấn vận',
'nguyên âm mở':'ti tê te ta tơ tư tu tô to tia tưa tua','nguyên âm n':'tin tên ten tan tăn tân tơn tun tôn ton tiên tươn tuôn','nguyên âm m':'chim chêm chem cham chăm châm chơm chum chôm chom chiêm chươm chuôm',
'phụ âm a':'ba đa ma na nha nga la va da xa cha ta tha ca kha ga ha pha a','phụ âm ô':'bố đố mố nố nhố ngố lố vố dố xố chố tố thố cố khố gố hố phố ố','phụ âm i':'bí đí mí ní nhí nghí lí ví dí xí chí tí thí kí khí ghí hí phí í',
'cuối la':'la lam lan lang lanh lai lao lay lau','cuối tă':'tắp tắt tắc tách tám tán táng tánh','cuối bô':'bô bôi bôm bôn bông bốc bốt bốp','cuối i':'tí tím tín tính tích tít típ tíu','cuối ươ':'lưa lươm lươn lương lươi lươu lược lướt lướp',
'đệm':'ha hoa kê quê he hoe lan loan tân tuân hên huyên ki quy','xs':'xa sa xinh sinh xong song','trch':'cha tra chong trong chên trên','dr':'da ra dồi rồi dung rung'}
SETS={k:v.split() for k,v in SETS.items()}
JS=os.path.join(os.path.dirname(os.path.abspath(__file__)),'ket.js')
def ve(d,args=[],esp=False,sets=SETS):
    L=[KHUNG%w for v in sets.values() for w in v]
    if esp:
        os.makedirs(d,exist_ok=True)
        for i,l in enumerate(L): subprocess.run(['espeak-ng','-v','vi','-s','140','-w',f'{d}/{i}.wav',l])
    else: subprocess.run(['node',JS,d]+args,input='\n'.join(L)+'\n',text=True,check=True,stdout=subprocess.DEVNULL)
def chay(d,sets=SETS,show=True):
    fs=[];off={}
    for k,v in sets.items(): off[k]=len(fs); fs+=range(len(fs),len(fs)+len(v))
    E=[None]*len(fs); xs=[load(f'{d}/{i}.wav') for i in fs]
    for i,e in enc(xs):
        a=np.array(e)
        for j in range(a.shape[0]): E[i+j]=a[j]
    tot=0;ok=0;res={}
    for k,v in sets.items():
        M=np.zeros((len(v),len(v)))
        for r in range(len(v)):
            e=ctranslate2.StorageView.from_array(np.ascontiguousarray(np.repeat(E[off[k]+r][None],len(v),0)))
            M[r]=[x.sum() for x in lp(e,[(KHUNG%w).capitalize()+'.' for w in v])]
        C=M-M.mean(0,keepdims=True); p=C.argmax(1); g=(p==np.arange(len(v))).sum(); 
        mg=np.mean([C[i,i]-np.max(np.delete(C[i],i)) for i in range(len(v))])
        res[k]=(g,len(v),mg); ok+=g;tot+=len(v)
        if show: print(f'{k:14s} {g}/{len(v)} biên {mg:+.2f}  ',' '.join(f'{v[i]}>{v[p[i]]}' for i in range(len(v)) if p[i]!=i))
    print(d,'TỔNG',ok,'/',tot,f'{ok/tot:.3f}'); return res
if __name__=='__main__':
    esp='--esp' in sys.argv; d='fc_e' if esp else 'fc'+os.environ.get('N',''); ve(d,esp=esp); chay(d)
