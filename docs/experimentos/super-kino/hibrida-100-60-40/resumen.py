from pathlib import Path
import json,statistics as st
rows=json.loads(Path(__file__).with_name('hibrida-241226.json').read_text())['financial']
assert len(rows)==700
for name in ['v14','hybrid','uniform']:
    daily=[r[name]['gross'] for r in rows]
    totals=[sum(daily[i::10]) for i in range(10)]
    print(name,totals,'mean',st.mean(totals),'median',st.median(totals),'positive days',sum(x>5000 for x in daily)/10)
    print('no9+',sum(r[name]['gross']-200000*r[name]['hits'][9]-25000000*r[name]['hits'][10] for r in rows)/10,'last16',sum(daily[540::10]),'seed0 positive',sum(x>5000 for x in daily[::10]))
    print('9+',[(r['date'],r['seed']) for r in rows if sum(r[name]['hits'][9:])])
    print('ROI',[(x/350000-1)*100 for x in (totals[0],st.mean(totals),st.median(totals))])
diff=[(r['hybrid']['gross']-r['v14']['gross'])/50 for r in rows]
dates=[st.mean(diff[i:i+10]) for i in range(0,700,10)]
margin=1.96*st.stdev(dates)/70**.5
print('difference',st.mean(dates),st.mean(dates)-margin,st.mean(dates)+margin)
