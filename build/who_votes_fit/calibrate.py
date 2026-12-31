# Fits the last twelve months of CIS interviews to the official count of 29 November 2026, region by region and party by party,
# keeping sex, age, education and 2023 vote as they were. Writes ~/wv/t29.npz (same rows as t26.npz, new weights and parties).
import json,numpy as np
from pathlib import Path
H=Path.home()/'wv'; F=json.load(open(H/'official.json'))
NAMED=['psoe','pp','vox','fa','salf','podemos','erc','junts','bildu','pnv','bng','cc','adelante','teruelexiste','pacma','resto']
FA={'sumar','compromis','iu','masmadrid','upc'}
def load():
    z=np.load(H/'t26.npz'); t={k:z[k] for k in z.files}; X=np.load(H/'extra26.npz'); return t,X,json.load(open(H/'x26.json'))
def party(t,X):
    I=X['intencion']; r=t['c:ccaa'].astype(int)+1; q=np.full(len(I),'',dtype='U14'); d=t['v']<7
    q[d]='resto'
    for p in NAMED: q[d&(I==p)]=p
    q[d&np.isin(I,list(FA))]='fa'; q[d&(I=='upn')]='pp'; q[d&(I=='podemos')&(r==5)]='fa'
    return q
def fit(t,q,Q,rounds=60,verbose=False):
    w=t['w'].copy(); r=t['c:ccaa'].astype(int)+1; d=Q&(q!='')&(w>0); ix=np.flatnonzero(d); W=w[ix].copy(); S0=W.sum()
    R=r[ix]; P=q[ix]; cell=np.empty(len(ix),int); tg=[]; notes=[]
    for a in range(1,20):
        o=F['R'][str(a)]; T={p:o.get(p,0) for p in NAMED}
        for p in NAMED:
            if p=='resto': continue
            n=((R==a)&(P==p)).sum()
            if T[p]>0 and n<8:                      # nobody to stand for them: count with the rest
                if verbose and T[p]>.003*o['_val']: notes.append((a,p,int(n),round(100*T[p]/o['_val'],2)))
                T['resto']+=T[p]; T[p]=0; P=np.where((R==a)&(P==p),'resto',P)
        for p in NAMED:
            m=(R==a)&(P==p)
            if m.any():
                cell[m]=len(tg); tg.append(T[p])
            elif T[p]>0 and verbose: notes.append((a,p,'none',T[p]))
    tg=np.array(tg,float); tg*=S0/tg.sum()
    marg=[(cell,tg)]
    for g in (t['c:sexo'].astype(int)*10+t['c:edad'],t['c:estudios'].astype(int)+1,t['rec'].astype(int)+1):
        g=g[ix]; u,j=np.unique(g,return_inverse=True); marg.append((j,np.bincount(j,W)))
    for i in range(rounds):
        for j,T in marg[1:]+marg[:1]:
            s=np.bincount(j,W,len(T)); f=np.divide(T,s,out=np.zeros(len(T)),where=s>0); W*=f[j]
    if verbose: print('not represented',notes); print('drift of the other margins',[round(float(np.abs(np.bincount(j,W,len(T))-T).sum()/T.sum()*100),3) for j,T in marg])
    w2=np.zeros(len(w)) if False else w.copy(); w2[ix]=W
    return w2,ix,P
kish=lambda q:float(q.sum()**2/(q*q).sum())
if __name__=='__main__':
    t,X,x=load(); q=party(t,X); bl=X['intencion']=='#blanco'
    K={'psoe':0,'pp':1,'vox':2,'fa':3,'podemos':4,'salf':5}; v=t['v'].copy()
    for p in np.unique(q[q!='']): v[q==p]=K.get(p,6)
    q[bl]='blank'; NAMED.append('blank')
    for a in range(1,20):
        o=F['R'][str(a)]; o['blank']=o['_val']-sum(o.get(p,0) for p in NAMED[:-1])-o.get('geroabai',0); o['resto']=o.get('resto',0)+o.get('geroabai',0)
    w,ix,P=fit(t,q,t['P3'],rounds=200,verbose=True); W=w[ix]
    off=F['tot']; print('fit against the official count',{p:(round(100*W[P==p].sum()/W.sum(),2),round(100*(off.get(p,0) if p!='blank' else sum(F['R'][str(a)]['blank'] for a in range(1,20)))/off['_val'],2)) for p in NAMED}); print('effective',round(kish(t['w'][ix])),round(kish(W)))
    t.update(w=w,w0=t['w'],v=v,blank=bl); np.savez(H/'t29.npz',party=q,**t)
