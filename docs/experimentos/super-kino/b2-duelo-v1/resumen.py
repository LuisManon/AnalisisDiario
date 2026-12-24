from pathlib import Path
import json,statistics as st,math
d=Path(__file__).parent
def get(name):return json.loads((d/name).read_text())
a=get('duel-241226.json')
b=get('../b2-limites-v1/limits-241226.json')
c=get('../b2-exposicion10-v1/boost-241226.json')
assert a['meta']['data']==b['meta']['data']==c['meta']['data']
rows=a['records']
assert len(rows)==700
for r,s,t in zip(rows,b['records'],c['records'],strict=True):
 assert (r['date'],r['seed'])==(s['date'],s['seed'])==(t['date'],t['seed'])
 assert r['hist']==t['hist'][1:] and r['freq'][:11]==s['freq'][11:22]
 assert sum(r['events'][1::2])==sum(v for k,v in enumerate(s['events']) if k&2)
 assert sum(r['events'])==10000
m=list(map(sum,zip(*(r['events'] for r in rows))))
N=sum(m)
delta=(m[2]-m[1])/N
margin=1.96*math.sqrt(((m[1]+m[2])/N-delta**2)/(N-1))
print(m,[round(v*1e6,2) for v in [delta,delta-margin,delta+margin]])
def money(h):return sum(x*y for x,y in zip(h,[80,0,0,0,0,60,300,1000,10000,200000,25000000],strict=True))
for i in range(2):
 h=list(map(sum,zip(*(r['freq'][11*i:11*i+11] for r in rows))))
 assert sum(h)==200*N
 print(h[6:],money(h),100*(money(h)/(5000*N)-1),m[1+i]+m[3])
 for omit in (False,True):
  values=[money(r['hist'][i]) for r in rows if not omit or r['date']!='2026-12-22']
  totals=[sum(values[j::10]) for j in range(10)]
  print(omit,st.mean(totals),st.median(totals),100*(st.mean(values)/5000-1),100*(st.median(totals)/(len(values)*500)-1),sum(t>len(values)*500 for t in totals))
