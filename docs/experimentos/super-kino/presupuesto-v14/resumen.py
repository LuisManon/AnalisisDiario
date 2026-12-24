import json,statistics as st,csv
from pathlib import Path
d=Path(__file__).parent
rows=json.loads((d/'presupuesto-241226.json').read_text())['budgets']
previous=json.loads((d.parent/'hibrida-100-60-40/hibrida-241226.json').read_text())['financial']
assert len(rows)==3500
assert all((r['date'],r['seed'],r['gross'],r['hits'])==(p['date'],p['seed'],p['v14']['gross'],p['v14']['hits']) for r,p in zip(rows[::5],previous,strict=True))
with (d/'diario.csv').open('x') as f:
 w=csv.writer(f)
 w.writerow(['Fecha','Jugadas','Inversion RD$','Premios RD$','Neto RD$','ROI %',6,7,8,9,10])
 for n in [200,150,100,50,25]:
  group=[r for r in rows if r['size']==n]
  cost=25*n*70
  for r in group[::10]:
   w.writerow([r['date'],n,n*25,r['gross'],r['gross']-n*25,round(100*(r['gross']/(n*25)-1),3),*r['hits'][6:]])
  totals=[sum(r['gross'] for r in group[i::10]) for i in range(10)]
  daily=[st.mean(r['gross'] for r in group[i:i+10])/(n*25)*100 for i in range(0,700,10)]
  if n==200:base=daily
  diff=[x-y for x,y in zip(daily,base)]
  margin=2.5*st.stdev(diff)/70**.5
  print(n,cost,'interval',round(st.mean(diff)-margin,2),round(st.mean(diff)+margin,2))
  for x in [totals[0],st.mean(totals),st.median(totals),sum(r['gross']-200000*r['hits'][9]-25000000*r['hits'][10] for r in group)/10]:
   print(x,x-cost,round(100*(x/cost-1),2))
  for g in (group[::10],group):
   print([sum(a) for a in zip(*(r['hits'][6:] for r in g))],sum(any(r['hits'][6:]) for r in g))
