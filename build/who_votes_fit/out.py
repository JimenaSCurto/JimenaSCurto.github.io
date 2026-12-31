import numpy as np,json,itertools
from pathlib import Path
H=Path.home()/'wv'; z=np.load(H/'t29.npz'); t={k:z[k] for k in z.files}; x=json.load(open(H/'x26.json')); O=x['ord']
w,v=t['w'],t['v'].astype(int); bl=t['blank']; val=(v<7)|bl; vv=np.where(bl,6,v); K=x['k10']; P=K[:6]; IR={k:i for i,k in enumerate(x['rec'])}
P1,P3=t['P1'],t['P3']
def grp(var,*gs):
    a=t['c:'+var]; r=np.full(len(a),-1)
    for i,g in enumerate(gs):
        for q in g: r[a==O[var].index(q)]=i
    return r
sex=grp('sexo',['hombre'],['mujer']); age=t['c:edad'].astype(int); age3=grp('edad',['18-24','25-34'],['35-44','45-54'],['55-64','65+'])
rel=grp('religion',['cat_pract'],['cat_nopract'],['agn_indif','ateo'],['otra'])
cla=grp('clase',['alta_media_alta','media_media'],['media_baja'],['trabajadora'],['baja']); edu=t['c:estudios'].astype(int)
rec=t['rec'].astype(int)
kish=lambda q:float(q.sum()**2/(q*q).sum()) if (q*q).sum()>0 else 0
def vote(m):
    d=m&val; s=np.bincount(vv[d],w[d],7)   # share of valid votes, as in the official count: blank votes count with other parties
    return dict(v=[round(float(q),1) for q in 100*s/s.sum()],n=int(d.sum()),ne=int(kish(w[d])))
def cramer(a,m):
    m=m&val&(a>=0); T=np.zeros((int(a[m].max())+1,7)); np.add.at(T,(a[m].astype(int),vv[m]),w[m]); T/=T.sum(); T=T[T.sum(1)>0]; e=np.outer(T.sum(1),T.sum(0)); return float((((T-e)**2/np.where(e>0,e,1)).sum()/min(T.shape[0]-1,6))**.5)
def transfer(Q):
    o={}
    for i,k in enumerate(x['rec']):
        m=Q&val&(rec==i); s=np.bincount(np.where(bl[m],7,v[m]),w[m],8); o[k]=dict(n=int(m.sum()),ne=int(kish(w[m])),row={p:round(float(100*q/s.sum()),1) for p,q in zip(P+['otros','bn'],s)})
    return o
out={'K':K,'rec':x['rec'],'transfer':{'P1':transfer(P1),'P3':transfer(P3)}}
out['V']={k:round(cramer(t['c:'+k],P3),3) for k in ('religion','ccaa','clase','sexo','edad','estudios','ocupacion','ingresos','tamuni','nacimiento','ideologia')}; out['V1']={k:round(cramer(t['c:'+k],P1),3) for k in out['V']}; print('V',out['V'])
# cube
cube={}
for a,s,r,c in itertools.product(range(3),range(2),range(3),range(4)):
    m=P3&(age3==a)&(sex==s)&(rel==r)&(cla==c); cube[f'{a}{s}{r}{c}']=vote(m)
    cube[f'{a}{s}{r}{c}']['sh']=round(float(100*w[m].sum()/w[P3&(cla>=0)&(rel>=0)&(rel<3)&(age3>=0)].sum()),2)
out['cube']=cube
print('min n',sorted((q['n'],q['ne'],k) for k,q in cube.items())[:14])
for i,p in enumerate(P): print(p,sorted(((q['v'][i],q['n'],k) for k,q in cube.items() if q['ne']>=100),reverse=True)[:4])
# narrative
out['rel']={r:[vote(Q&(rel==r)) for Q in(P1,P3)] for r in range(3)}; 
out['relage']={f'{r}{a}':[vote(Q&(rel==r)&(age==a)) for Q in(P1,P3)] for r in range(3) for a in range(6)}
out['sexage']={f'{s}{a}':[vote(Q&(sex==s)&(age==a)) for Q in(P1,P3)] for s in range(2) for a in range(6)}
out['srel']={f'{s}{r}{a}':vote(P3&(sex==s)&(rel==r)&(age3==a)) for s in range(2) for r in range(3) for a in range(3)}
man=t['c:ocupacion']==O['ocupacion'].index('manual')
out['mancla']={c:[vote(Q&man&(t['c:clase']==c)) for Q in(P1,P3)] for c in range(5)}
out['cla']={c:[vote(Q&(t['c:clase']==c)) for Q in(P1,P3)] for c in range(5)}
out['all']=[vote(Q) for Q in(P1,P3)]
sh=lambda m,b:round(float(100*w[m&b].sum()/w[b].sum()),1)
b=P3&(t['c:religion']>=0); out['relshare']=[sh(rel==r,b) for r in range(4)]
out['young']=vote(P3&(age3==0)); out['ysex']=[vote(P3&(age3==0)&(sex==i)) for i in range(2)]
out['wc']=[vote(P3&(edu==i)&(t['c:clase']==j)) for i in (0,3) for j in (1,3,4)]
json.dump(out,open(H/'dir.json','w'),separators=(',',':'))
