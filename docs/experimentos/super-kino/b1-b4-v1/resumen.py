import json,math,hashlib
from pathlib import Path
d=Path(__file__).parent
obj=json.loads((d/'b14-241226.json').read_text())
r=obj['records']
prev=json.loads((d.parent/'calor-84-v1'/'calor-241226.json').read_text())
assert obj['meta']['data']==prev['meta']['data']
assert hashlib.sha256((d/'PROTOCOLO.md').read_bytes()).hexdigest()==obj['meta']['protocol']
assert len(r)==700
for x,y in zip(r,prev['results'][1::2],strict=True):
 assert (x['date'],x['seed'],x['hist'][0])==(y['date'],y['seed'],y['hits'])
 assert sum(x['events'])==10000
cost=5000
N=7000000
prizes=[80,0,0,0,0,60,300,1000,10000,200000,25000000]
p=[math.comb(20,k)*math.comb(64,10-k)/math.comb(84,10) for k in range(11)]
print('expectation',p[9]*N*200,p[10]*N*200,100*(sum(x*y for x,y in zip(p,prizes))/25-1))
masks=list(map(sum,zip(*(x['events'] for x in r))))
for i in range(4):
 print('B',i+1)
 for mode in ['sim','hist','original']:
  counts=[x['freq'][11*i:11*i+11] if mode=='sim' else x['hist'][i] for x in r if mode!='original' or not x['seed']]
  n=N if mode=='sim' else len(counts)
  hits=list(map(sum,zip(*counts)))
  assert sum(hits)==n*200
  gross=sum(x*y for x,y in zip(hits,prizes))
  events=sum(v for j,v in enumerate(masks) if j&(1<<i)) if mode=='sim' else sum(sum(t[9:])>0 for t in counts)
  print(mode,hits[6:],events,gross,round(gross*70/n,2),round(100*(gross/(n*cost)-1),4))
  if mode=='hist':print([(x['date'],x['seed']) for x in r if sum(x['hist'][i][9:])])
 v=[int(bool(j&(1<<i)))-(j&1) for j in range(16)]
 diff=sum(a*b for a,b in zip(v,masks))/N
 w=2.4*math.sqrt((sum(a*a*b for a,b in zip(v,masks))/N-diff**2)/(N-1))
 print('diff per million',round(diff*1e6,2),round((diff-w)*1e6,2),round((diff+w)*1e6,2))
