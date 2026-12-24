import json,math,hashlib
from pathlib import Path
d=Path(__file__).parent
data=json.loads((d/'v14b-241226.json').read_text())
prior=json.loads((d.parent/'b1-b4-v1/b14-241226.json').read_text())
v=json.loads((d.parent/'hibrida-100-60-40/hibrida-241226.json').read_text())
assert data['meta']['protocol']==hashlib.sha256((d/'PROTOCOLO.md').read_bytes()).hexdigest()
assert data['meta']['data']==prior['meta']['data']
r=data['records']
assert len(r)==700
for x,y,z in zip(r,prior['records'],v['financial'],strict=True):
    assert (x['date'],x['seed'])==(y['date'],y['seed'])==(z['date'],z['seed'])
    assert x['hist']==y['hist'][:2]+[z['v14']['hits']]
    assert x['freq'][:22]==y['freq'][:22]
    assert sum(x['events'])==10000
    for k in range(4):assert sum(x['events'][k::4])==sum(y['events'][k::4])
masks=list(map(sum,zip(*(x['events'] for x in r))))
p=[80,0,0,0,0,60,300,1000,10000,200000,25000000]
N=7000000
for i,name in enumerate(['B1','B2','V14']):
    print(name)
    for mode in ['sim','hist','original']:
        counts=[x['freq'][i*11:i*11+11] if mode=='sim' else x['hist'][i] for x in r if mode!='original' or not x['seed']]
        hits=list(map(sum,zip(*counts)))
        n=N if mode=='sim' else len(counts)
        assert sum(hits)==n*200
        gross=sum(a*b for a,b in zip(hits,p))
        events=sum(v for j,v in enumerate(masks) if j&(1<<i)) if mode=='sim' else sum(sum(t[9:])>0 for t in counts)
        print(mode,hits[6:],events,gross,gross*70/n,round(gross/n/50-100,4),'no9+',sum(a*b for a,b in zip(hits[:9],p))*70/n)
    for j in range(i):
        delta=[int(bool(k&(1<<j)))-int(bool(k&(1<<i))) for k in range(8)]
        diff=sum(a*b for a,b in zip(delta,masks))/N
        w=2.4*math.sqrt((sum(a*a*b for a,b in zip(delta,masks))/N-diff**2)/(N-1))
        print(j,'minus',i,[round(t*1e6,2) for t in (diff,diff-w,diff+w)])
