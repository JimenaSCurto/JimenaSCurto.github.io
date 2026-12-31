# What people think, for every mix of answers on "How do people like you vote?": marks for four leaders, own and Spain's economy, problems that affect them.
# Needs ~/wv/extra26.npz from extra.py. Last twelve months (P3), everyone interviewed, not only decided voters. x = any answer.
import json,itertools
exec(open(__file__.replace('people_depth.py','out.py')).read().split('# cube')[0])
X=np.load(H/'extra26.npz'); LD=['ada_colau','pedro_sanchez','alberto_nunez_feijoo','santiago_abascal']
Y=[X['lider_'+l] for l in LD]; ok=[~np.isnan(y) for y in Y]; eco=[X['ecoper'],X['ecoesp']]; eok=[np.isin(e,list('12345')) for e in eco]
own=[X[f'personal{i}'] for i in (1,2,3)]; wok=(own[0]!='~')&(own[0]!=''); CODES='7 8 6 9 18 22 20 3 1 35 24 78 12 80 13 11'.split()
has=[np.logical_or.reduce([o==c for o in own]) for c in CODES]
def mean(y,m):
    W=w[m]; mu=float((W*y[m]).sum()/W.sum()); k=kish(W); return mu,float(((W*(y[m]-mu)**2).sum()/W.sum()/k)**.5),k
out={}
for k in itertools.product('x012','x01','x0123','x0123'):
    m=P3.copy()
    for a,q in zip((age3,sex,rel,cla),k):
        if q!='x': m=m&(a==int(q))
    L=[mean(np.nan_to_num(y),m&b) for y,b in zip(Y,ok)]; b4=m&np.logical_or.reduce(ok)
    E=[mean(100.*np.isin(e,['1','2']),m&b) for e,b in zip(eco,eok)]; mw=m&wok
    out[''.join(k)]=dict(l=[[round(q[0],2),round(q[1],2),round(100*float(w[m&b&(y==1)].sum()/w[m&b].sum()),1)] for q,y,b in zip(L,Y,ok)],ln=int(b4.sum()),le=int(min(q[2] for q in L)),
      m=[[round(q[0],1),round(q[1],1)] for q in E],mn=int((m&eok[0]).sum()),me=int(min(q[2] for q in E)),
      w=[round(float(100*w[mw&h].sum()/w[mw].sum()),1) for h in has],wn=int(mw.sum()),we=int(kish(w[mw])))
print('surveys',{n:len(set(t['ed'][P3&b])) for n,b in(('leaders',ok[1]),('eco',eok[0]),('own',wok),('all',P3))})
print(out['xxxx']); print({a:(sum(q[a]<60 for q in out.values()),sum(60<=q[a]<100 for q in out.values())) for a in('le','me','we')})
json.dump(out,open(H/'people_depth.json','w'),separators=(',',':'))
