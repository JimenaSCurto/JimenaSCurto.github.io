# Vote for every mix of answers on "How do people like you vote?"; x = any answer. Key: age, sex, religion, class.
import json,itertools
src=open(__file__.replace('people.py','out.py')).read().split('# cube')[0]; exec(src)
out={}
for k in itertools.product('x012','x01','x0123','x0123'):
    m=P3.copy()
    for a,q in zip((age3,sex,rel,cla),k):
        if q!='x': m=m&(a==int(q))
    out[''.join(k)]=vote(m)
old=json.load(open(H/'dir.json'))['cube']
print(len(out),'mismatch with cube',sum(out[k]['v']!=q['v'] or out[k]['n']!=q['n'] for k,q in old.items()))
print(out['xxxx']); print('thin',sum(q['ne']<100 for q in out.values()), 'other religion thin',sum(q['ne']<100 for k,q in out.items() if k[2]=='3'),'lowest',sorted((q['n'],q['ne'],k) for k,q in out.items())[:8])
print({k:(q['n'],q['ne'],q['v']) for k,q in out.items() if k in('xx3x','0x3x','x03x','00xx','01xx','x1xx')})
json.dump(out,open(H/'people.json','w'),separators=(',',':'))
