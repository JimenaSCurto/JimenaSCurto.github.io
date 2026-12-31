# Region and education added to the mixes of "How do people like you vote?". Key: age, sex, religion, class, region of residence (a to r, Ceuta and Melilla together), education. x = not considered.
# Ada Colau was only rated in the October 2026 survey: her mark is left at 0 (the page hides it) below 60 effective interviews.
# Writes the mixes with 60 or more effective interviews, and which smaller parties make up "other parties" wherever those lead.
import json,itertools
A=open(__file__.replace('people_region.py','people_depth.py')).read().split('out={}')[0].replace("__file__.replace('people_depth.py','out.py')","__file__.replace('people_region.py','out.py')"); exec(A)
I=t['party']; cc=t['c:ccaa'].astype(int)+1
R=[[1],[2],[3],[4],[16],[5],[6],[7],[8],[9],[18,19],[11],[12],[17],[13],[14],[15],[10]]; assert O['ccaa']==[str(i) for i in range(1,20)]
NM=dict(erc='ERC',bildu='EH Bildu',bng='BNG',junts='Junts',pnv='PNV',pacma='PACMA',adelante='Adelante Andalucía',cc='Coalición Canaria',teruelexiste='Teruel Existe')
nat=json.load(open(H/'people.json'))
def parts(m):
    q=m&val; T=w[q].sum(); r=[[NM[p],round(float(100*w[q&(I==p)].sum()/T),1),int((q&(I==p)).sum())] for p in NM]
    return [x[:2] for x in sorted(r,key=lambda x:-x[1]) if x[1]>=1 and x[2]>=10][:5]
cu={};de={}
for ri in range(-1,18):
    B0=P3&(np.isin(cc,R[ri]) if ri>=0 else True); ix=np.flatnonzero(B0)
    # work on the region's rows only
    g=dict(edu=edu,w=w,v=v,age3=age3,sex=sex,rel=rel,cla=cla,I=I,vv=vv,val=val,bl=bl); S={a:b[ix] for a,b in g.items()}; Ys=[y[ix] for y in Y]; oks=[b[ix] for b in ok]; es=[e[ix] for e in eco]; eo=[e[ix] for e in eok]; hs=[h[ix] for h in has]; wo=wok[ix]
    sv=(w,v,I,vv,val,bl); w,v,I,vv,val,bl=[S[a] for a in('w','v','I','vv','val','bl')]
    for k in itertools.product('x012','x01','x0123','x0123','x0123'):
        m=np.ones(len(ix),bool)
        for a,q in zip(('age3','sex','rel','cla','edu'),k):
            if q!='x': m&=S[a]==int(q)
        key=''.join(k[:4])+('x' if ri<0 else 'abcdefghijklmnopqr'[ri])+k[4]
        if not (m&val).any(): continue
        q=vote(m)
        if key[4:]=='xx': assert q==nat[key[:4]],key
        if q['ne']<60: continue
        if q['v'][6]>=max(q['v'][:6]): q['o']=parts(m)
        cu[key]=q
        L=[mean(np.nan_to_num(y),m&b) for y,b in zip(Ys,oks)]; E=[mean(100.*np.isin(e,['1','2']),m&b) for e,b in zip(es,eo)]; mw=m&wo; we=int(kish(w[mw])); le=int(min(q[2] for q in L[1:])); me=int(min(q[2] for q in E))
        if min(we,le,me)<60: continue
        de[key]=dict(l=[[round(a[0],2),round(a[1],2),round(100*float(w[m&b&(y==1)].sum()/w[m&b].sum()),1)] if a[2]>=60 else [0,0,0] for a,y,b in zip(L,Ys,oks)],le=le,m=[[round(a[0],1),round(a[1],1)] for a in E],me=me,w=[round(float(100*w[mw&h].sum()/w[mw].sum()),1) for h in hs],we=we)
    w,v,I,vv,val,bl=sv
D36='0123456789abcdefghijklmnopqrstuvwxyz'
def e(x,n):
    x=int(round(x)); r=''
    for _ in range(n): r=D36[x%36]+r; x//=36
    assert x==0; return r
V=''.join(k+''.join(e(a*10,2) for a in q['v'])+e(q['n'],4)+e(min(q['ne'],46655),3) for k,q in cu.items())
Dz=''.join(k+''.join(e(a*100,2)+e(b*100,2)+e(c*10,2) for a,b,c in q['l'])+''.join(e(a*10,2) for a,_ in q['m'])+''.join(e(a*10,2) for a in q['w'])+e(q['le'],3)+e(q['me'],3)+e(q['we'],3) for k,q in de.items())
np_=[k for k,q in cu.items() if q.get('o')==[]]
print('with Colau',sum(q['l'][0][0]>0 for q in de.values())); print('vote mixes',len(cu),len(V),'opinion mixes',len(de),len(Dz),'others lead',sum('o' in q for q in cu.values()),'without a named party',len(np_),np_[:12],'education shares',[round(float(100*w[P3&(edu==i)].sum()/w[P3].sum()),1) for i in range(4)],O['estudios'])
json.dump(dict(V=V,D=Dz,O={k:q['o'] for k,q in cu.items() if 'o' in q}),open(H/'people_region.json','w'),separators=(',',':'),ensure_ascii=False)
json.dump({k:[cu[k],de.get(k)] for k in list(cu)[::97]},open(str(H/'region_check.json'),'w'))
