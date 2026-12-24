from pathlib import Path
from statistics import mean, stdev
import json
rows=json.loads(Path(__file__).with_name('cuotas-241226.json').read_text())['output']
for q in [6,4,2,0,-1]:
    h=[r['hits'] for r in rows if r['q']==q]
    rates=[mean(any(t[k:]) for t in h)*100 for k in range(5)]
    dates=[mean(any(t) for t in h[i:i+10])*100 for i in range(0,700,10)]
    seeds=[sum(any(t) for t in h[i::10]) for i in range(10)]
    if q==6: base=dates
    delta=[x-y for x,y in zip(dates,base)]
    margin=2.5*stdev(delta)/len(delta)**.5
    print(q,'rates',list(map(lambda x:round(x,2),rates)),'tickets',list(map(sum,zip(*h))),'CI',round(mean(delta)-margin,2),round(mean(delta)+margin,2),'early/late',round(mean(dates[:54]),1),round(mean(dates[54:]),1),'seeds',seeds,'dec',sum(any(t) for t in h[540::10]),list(map(sum,zip(*h[540::10]))))
