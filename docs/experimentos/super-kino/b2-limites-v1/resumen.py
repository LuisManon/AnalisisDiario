import json,math,hashlib
from math import comb as C
from pathlib import Path
d=Path(__file__).parent
data=json.loads((d/'limits-241226.json').read_text())
prior=json.loads((d.parent/'v14-b1-b2/v14b-241226.json').read_text())
assert data['meta']['protocol']==hashlib.sha256((d/'PROTOCOLO.md').read_bytes()).hexdigest()
assert data['meta']['data']==prior['meta']['data']
r=data['records']
assert len(r)==700
for x,y in zip(r,prior['records'],strict=True):
    assert (x['date'],x['seed'])==(y['date'],y['seed'])
    assert x['hist'][1]==y['hist'][1] and x['freq'][11:22]==y['freq'][11:22]
    assert sum(x['events'])==10000
    assert sum(t for k,t in enumerate(x['events']) if k&2)==sum(t for k,t in enumerate(y['events']) if k&2)
    for i,h in enumerate(x['overlaps']):
        assert sum(h)==19900 and not any(h[i+4:])
masks=list(map(sum,zip(*(x['events'] for x in r))))
p=[80,0,0,0,0,60,300,1000,10000,200000,25000000]
N=7000000
def joint(k):
    return sum(C(k,a)*C(10-k,b)*C(10-k,c)*C(64+k,20-a-b-c)
        for a in range(k+1) for b in range(11-k) for c in range(11-k)
        if a+b>=9 and a+c>=9)/C(84,20)
single=(C(20,9)*64+C(20,10))/C(84,10)
assert math.isclose(joint(10),single)
print('upper per million',200e6*single)
for i in range(4):
    overlaps=list(map(sum,zip(*(x['overlaps'][i] for x in r))))
    penalty=sum(joint(k)*v for k,v in enumerate(overlaps))/700
    print('cap',i+3,'max',max(k for k,v in enumerate(overlaps) if v),'penalty/million',penalty*1e6,'lower',(200*single-penalty)*1e6)
    for mode in ['sim','hist','original']:
        counts=[x['freq'][i*11:i*11+11] if mode=='sim' else x['hist'][i] for x in r if mode!='original' or not x['seed']]
        hits=list(map(sum,zip(*counts)))
        n=N if mode=='sim' else len(counts)
        assert sum(hits)==n*200
        gross=sum(a*b for a,b in zip(hits,p))
        events=sum(v for j,v in enumerate(masks) if j&(1<<i)) if mode=='sim' else sum(sum(t[9:])>0 for t in counts)
        print(mode,hits[6:],events,gross,gross*70/n,round(gross/n/50-100,4),'no9+',sum(a*b for a,b in zip(hits[:9],p))*70/n)
        if mode=='hist':print([(x['date'],x['seed']) for x in r if sum(x['hist'][i][9:])])
    delta=[int(bool(k&(1<<i)))-int(bool(k&2)) for k in range(16)]
    diff=sum(a*b for a,b in zip(delta,masks))/N
    w=2.4*math.sqrt((sum(a*a*b for a,b in zip(delta,masks))/N-diff**2)/(N-1))
    print('difference vs 4', [round(t*1e6,2) for t in (diff,diff-w,diff+w)])
