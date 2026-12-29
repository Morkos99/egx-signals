p = 'engine/egx-instinct/pally_v4.py'
s = open(p, encoding='utf-8').read()
s = s.replace("END = CFG['dates']['end']", "END = CFG['dates'].get('end') or 'latest'")
old = "ADJ_LIMIT = 0.30"
new = "if END == 'latest':\n    END = max(r[0] for r in rows)\n\nADJ_LIMIT = 0.30"
assert old in s
s = s.replace(old, new, 1)
old = "paper_sim = simulate(g50_signals, WATCH, 'ours', PAPER_START, END, track_episodes=True)"
new = """# Seed the paper account with the monthly signal already in force on the launch
# session: a monthly strategy launched mid-cycle must hold the current target
# portfolio instead of sitting in cash until the next month-end rebalance.
paper_signals = dict(g50_signals)
prior = [k for k in sorted(paper_signals) if k <= PAPER_START]
if prior:
    paper_signals[PAPER_START] = dict(paper_signals[prior[-1]])
    paper_signals[PAPER_START]['seed'] = True
paper_sim = simulate(paper_signals, WATCH, 'ours', PAPER_START, END, track_episodes=True)"""
assert old in s
s = s.replace(old, new, 1)
old = """for e in paper_sim['episodes']:
    if e['entryDate'] >= PAPER_START:
        entered_by_day[e['entryDate']].append(e['ticker'])
        if e['entryDate'] == last_day:
            accepted.append([e['entryDate'], e['ticker'], round(e['entryPx'], 4), []])"""
new = """seen_accepted = set()
for e in paper_sim['episodes']:
    if e['entryDate'] >= PAPER_START:
        entered_by_day[e['entryDate']].append(e['ticker'])
        key = (e['entryDate'], e['ticker'])
        if key not in seen_accepted:
            seen_accepted.add(key)
            accepted.append([e['entryDate'], e['ticker'], round(e['entryPx'], 4), []])
accepted.sort(key=lambda x: (x[0], x[1]))"""
assert old in s
s = s.replace(old, new, 1)
open(p, 'w', encoding='utf-8').write(s)

p = 'engine/egx-instinct/pally_v4_config.json'
s = open(p, encoding='utf-8').read()
assert '"end": "2026-12-17"' in s
s = s.replace('"end": "2026-12-17"', '"end": "latest"', 1)
open(p, 'w', encoding='utf-8').write(s)

p = 'engine/audit_paper.py'
s = open(p, encoding='utf-8').read()
old = """def slots_of(name):
    if name == 'G49' or 'ترتيب' in name:
        return 12
    return 10"""
new = """def slots_of(name):
    if name == 'G50':
        return 30
    if name == 'G49' or 'ترتيب' in name:
        return 12
    return 10"""
assert old in s
s = s.replace(old, new, 1)
open(p, 'w', encoding='utf-8').write(s)
print('patched')
