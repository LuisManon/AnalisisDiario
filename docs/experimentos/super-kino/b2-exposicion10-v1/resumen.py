import json,statistics as st,csv,hashlib
from pathlib import Path
d=Path(__file__).parent
a=json.loads((d/'boost-241226.json').read_text())
b=json.loads((d.parent/'v14-b1-b2/v14b-241226.json').read_text())
assert a['meta']['data']==b['meta']['data']
assert a['meta']['protocol']==hashlib.sha256((d/'PROTOCOLO.md').read_bytes()).hexdigest()
rows=a['records']
assert len(rows)==700
for x,y in zip(rows,b['records'],strict=True):
 assert (x['date'],x['seed'])==(y['date'],y['seed'])
 assert x['hist'][:2]==[y['hist'][2],y['hist'][1]]
 assert all(sum(t)==200 for t in x['hist'])
print('repeats',st.mean(x['repeats'] for x in rows),'sustituciones',st.mean(x['changes'] for x in rows))
pay=[80,0,0,0,0,60,300,1000,10000,200000,25000000]
daily=[]
with (d/'diario.csv').open('x') as f:
 w=csv.writer(f);w.writerow(['Fecha','Referencia','Repetidos','Estrategia','Rotacion','Premios RD$','Neto RD$',6,7,8,9,10])
 for i,name in enumerate(['V14','B2','B2+10']):
  h=[x['hist'][i] for x in rows]
  money=[sum(v*k for v,k in zip(t,pay)) for t in h]
  for r,t,v in zip(rows,h,money):w.writerow([r['date'],r['source'],r['repeats'],name,r['seed'],v,v-5000,*t[6:]])
  dmeans=[st.mean(money[j:j+10]) for j in range(0,700,10)]
  daily.append(dmeans)
  sums=[sum(money[j::10]) for j in range(10)]
  print(name,sums,'median',st.median(sums))
  for step in (1,10):
   hits=list(map(sum,zip(*h[::step])))
   gross=st.mean(money[::step])*70
   print(hits[6:],sum(any(t[6:]) for t in h[::step]),gross,gross-350000,gross/3500-100,'no9',gross-hits[9]*20000*step-hits[10]*2500000*step)
  print([(r['date'],r['seed']) for r,t in zip(rows,h) if sum(t[9:])])
for ref in daily[:2]:
 diff=[(x-y)/50 for x,y in zip(daily[2],ref)]
 w=2.24*st.stdev(diff)/70**.5
 print('diff',st.mean(diff),st.mean(diff)-w,st.mean(diff)+w)
