import json,csv,collections,itertools
from pathlib import Path
d=Path(__file__).parent
a=json.loads((d/'calor-241226.json').read_text())['results']
b=json.loads((d.parent/'hibrida-100-60-40/hibrida-241226.json').read_text())['financial']
c=json.loads((d/'carteras-241226.json').read_text())
for key in ['hot','balanced']:
 t=c[key]
 exposure=collections.Counter(itertools.chain.from_iterable(t))
 print(key,len(exposure),min(exposure.values()),max(exposure.values()),max(len(set(x)&set(y)) for x,y in itertools.combinations(t,2)))
 with (d/(key+'.csv')).open('x') as f:
  w=csv.writer(f);w.writerow(['Jugada']+list(range(1,11)))
  for i,r in enumerate(t):w.writerow([i+1]+r)
for name,g in [('hot',a[::2]),('balanced',a[1::2]),('v14',[r['v14'] for r in b]),('uniform',[r['uniform'] for r in b])]:
 if 'date' in g[0]:assert [(r['date'],r['seed']) for r in g]==[(r['date'],r['seed']) for r in b]
 for rows in (g[::10],g):
  gross=sum(r['gross'] for r in rows)
  print(name,len(rows),[sum(k) for k in zip(*(r['hits'][6:] for r in rows))],gross*70/len(rows),round(gross/len(rows)/50-100,2),sum(any(r['hits'][6:]) for r in rows),[(b[i]['date'],b[i]['seed']) for i,r in enumerate(rows) if sum(r['hits'][9:])])
