# Reads the extra CIS questions (leaders, president, personal problems, economy) row by row, aligned with the vote table. Writes only ~/wv/extra26.npz.
import sys,os,json,tempfile,shutil,re
from pathlib import Path
sys.dont_write_bytecode=True
R=Path(sys.argv[1]); sys.path.insert(0,str(R/'build')); import worries_29n as B
import numpy as np
H=Path.home()/'wv'; obs=Path(sys.argv[2]); tmp=Path(tempfile.mkdtemp()); _e=B._copias(obs,tmp); [os.chmod(f,0o644) for f in tmp.glob("*.sqlite")]; os.environ.update(_e); sys.path[:0]=[str(obs/'herramientas'),str(obs/'backend')]
from observatorio.cis import foto_actual as FA
from observatorio.cis.servicio import ServicioCIS
svc=ServicioCIS(tmp/'cis.sqlite',solo_lectura=True); meta=json.load(open(H/'x26.json'))['meta']
K=['sexo','intencion','prefpte','ecoper','ecoesp','personal1','personal2','personal3','problema1','problema2','problema3','lider:pedro_sanchez','lider:alberto_nunez_feijoo','lider:ada_colau','lider:santiago_abascal','probvoto','confianza_pte','confianza_opos','cercania','tenencia']
o={k:[] for k in K}; lab={}
for e in meta:
    keep=np.array([FA._voto10(x) for x in svc.columna(e['estudio'],'intencion')])>=0
    for k in K:
        x=svc.columna(e['estudio'],k); num=k.startswith('lider') or k=='probvoto'
        if x is None: x=np.full(len(keep),np.nan if num else '~',dtype=float if num else object)
        o[k].append(np.array([np.nan if q is None else float(q) for q in x])[keep] if num else np.array(['' if q is None else str(q) for q in x],dtype='U32')[keep] if x[0]!='~' or len(set(map(str,x)))>1 else np.full(keep.sum(),'~',dtype='U32'))
for (es,) in svc._con().execute("select escala from cis_items where variable='PPERSONAL1'") if hasattr(svc,'_con') else []: lab.update(json.loads(es))
o={k:np.concatenate(v) for k,v in o.items()}
t=np.load(H/'t26.npz'); print(len(t['v']),len(o['sexo']),'sex codes',np.unique(t['c:sexo'],return_counts=True), {s:np.unique(t['c:sexo'][o['sexo']==s],return_counts=True) for s in np.unique(o['sexo'])})
np.savez_compressed(H/'extra26.npz',**{k.replace(':','_'):v for k,v in o.items()}); shutil.rmtree(tmp,ignore_errors=True)
P3=t['P3']; 
for k,v in o.items():
    if v.dtype.kind=='U': a=P3&(v!='~'); u,c=np.unique(v[a],return_counts=True); print(k,a.sum(),sorted(zip(c.tolist(),u.tolist()))[::-1][:16])
    else: a=P3&~np.isnan(v); print(k,a.sum(),np.unique(v[a],return_counts=True))
