import json,sys,os,collections
O=sys.argv[1]; b=json.load(open(O+'/TFG/Datos/Historico/descargas/ministerio/20261221/29n-provisional-congreso-bruto/29n-provisional-congreso-bruto.json'))
print(b['nota'],b['leido_en'],b['faltan'] if len(str(b['faltan']))<300 else 'faltan..'); print(json.dumps(b['candidaturas'],ensure_ascii=False)[:3500])
C={1:'04 11 14 18 21 23 29 41',2:'22 44 50',3:'33',4:'07',5:'35 38',6:'39',7:'02 13 16 19 45',8:'05 09 24 34 37 40 42 47 49',9:'08 17 25 43',10:'03 12 46',11:'06 10',12:'15 27 32 36',13:'28',14:'30',15:'31',16:'01 20 48',17:'26',18:'51',19:'52'}
CP={p:c for c,s in C.items() for p in s.split()}
M={'1':'psoe','7':'pp','67':'pp','6':'vox','3':'salf','12':'podemos','13':'fa','25':'fa','30':'fa','77':'fa','43':'erc','42':'junts','133':'bildu','70':'pnv','109':'bng','28':'cc','21':'teruelexiste','66':'geroabai','4':'adelante','5':'pacma'}
R=collections.defaultdict(collections.Counter); T=collections.defaultdict(collections.Counter); tot=collections.Counter()
for k,m in b['municipios'].items():
    r=CP[k[:2]]; pop=m['censoNoche']/.76; t=0 if pop<10000 else 1 if pop<50000 else 2 if pop<100000 else 3 if pop<400000 else 4
    for c,n in m['partidos'].items(): q=M.get(b['candidaturas'].get(c,{}).get('agrupacion',c),'resto'); R[r][q]+=n; T[f'{r}|{t}'][q]+=n; tot[q]+=n
    for d in (R[r],T[f'{r}|{t}']): d['_val']+=m['votosValidos']; d['_censo']+=m['censoNoche']; d['_tot']+=m['votosTotales']
    tot['_val']+=m['votosValidos']; tot['_tot']+=m['votosTotales']; tot['_censo']+=m['censoNoche']
print(dict(tot)); print({k:round(100*v/tot['_val'],2) for k,v in tot.items()})
json.dump({'R':R,'T':T,'tot':tot},open(__import__('pathlib').Path.home()/'wv/official.json','w'))
for r in sorted(R): print(r,{k:round(100*v/R[r]['_val'],1) for k,v in R[r].most_common() if v>.004*R[r]['_val']})
