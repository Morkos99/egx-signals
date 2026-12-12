#!/usr/bin/env python3
"""يدمج إغلاقات EGX100 اليومية من ملف البورصة المصرية (html/xls) في docs/egx100.json"""
import re,html,json,sys,datetime,os
src=sys.argv[1] if len(sys.argv)>1 else 'egx-instinct/index/egx100_raw.xls'
out=sys.argv[2] if len(sys.argv)>2 else 'egx-dashboard/docs/egx100.json'
d=open(src,encoding='utf-8',errors='ignore').read()
rows=re.findall(r'<tr[^>]*>(.*?)</tr>',d,re.S|re.I)
new=[]
for r in rows:
    cells=[html.unescape(re.sub('<[^>]+>','',c)).strip() for c in re.findall(r'<td[^>]*>(.*?)</td>',r,re.S|re.I)]
    cells=[c for c in cells if c]
    if len(cells)>=2 and re.fullmatch(r'\d{2}/\d{2}/\d{4}',cells[0]):
        try: v=float(cells[1].replace(',',''))
        except: continue
        new.append([datetime.datetime.strptime(cells[0],'%d/%m/%Y').date().isoformat(),v])
ser={}
if os.path.exists(out):
    for dt,v in json.load(open(out)): ser[dt]=v
for dt,v in new: ser[dt]=v
data=sorted(ser.items())
json.dump(data,open(out,'w'),separators=(',',':'))
print('egx100.json:',len(data),data[0],data[-1])
