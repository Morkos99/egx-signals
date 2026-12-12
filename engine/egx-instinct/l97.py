import csv
rows=[r for r in csv.DictReader(open('elig2.csv')) if r['date']=='2019-01-02' and r['eligible']=='TRUE']
rows.sort(key=lambda r: float(r['adv250']))
print(len(rows))
print(' '.join(r['ticker'] for r in rows))
print('--- lowest 8')
for r in rows[:8]: print(r['ticker'], r['adv250'], r['nbar250'])
