import csv
new=set()
for r in csv.DictReader(open('elig2.csv')):
    if r['date']=='2019-01-02' and r['eligible']=='TRUE': new.add(r['ticker'])
old=set()
for r in csv.DictReader(open('elig.csv')):
    if r['date']=='2019-01-02' and r['eligible'] in ('True','TRUE','1'): old.add(r['ticker'])
print(len(new),len(old))
print('only new',sorted(new-old))
print('only old',sorted(old-new))
