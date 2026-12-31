import sys,os,json,math,tempfile,shutil
from pathlib import Path
sys.dont_write_bytecode=True
R=Path(sys.argv[1]); sys.path.insert(0,str(R/'build'))
import worries_29n as B, numpy as np
obs=Path(sys.argv[2]); tmp=Path(tempfile.mkdtemp())
_e=B._copias(obs,tmp); [os.chmod(f,0o644) for f in tmp.glob("*.sqlite")]; os.environ.update(_e); sys.path[:0]=[str(obs/'herramientas'),str(obs/'backend')]
from cis_contraste_provincial import _base
from observatorio.cis import foto_actual as FA
from observatorio.cis.servicio import ServicioCIS
svc=ServicioCIS(tmp/'cis.sqlite',solo_lectura=True)
M=FA.marco(svc,_base()); mk=FA._mascaras(M); t=M['t']
keep={k:t[k] for k in ['w','v','alt','rec','edad_num','ideo_num','ed']+['c:'+v for v in FA.VARIABLES]}
np.savez(str(Path.home()/'wv/t26.npz'),P1=mk['P1'],P2=mk['P2'],P3=mk['P3'],**keep)
json.dump({'ord':FA.ORD,'k10':FA.K10,'rec':FA.REC,'transfer':FA._transferencia(M,mk),'second':FA._segunda(M,mk),'drivers':FA._impulsores(M,mk),'meta':[{k:(v if isinstance(v,(int,str,bool,type(None))) else str(v)) for k,v in e.items()} for e in M['meta']]},open(Path.home()/'wv/x26.json','w'),ensure_ascii=False)
shutil.rmtree(tmp)
print(len(t['w']))
