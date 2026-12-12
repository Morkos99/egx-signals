import importlib.util, sys, itertools
spec = importlib.util.spec_from_file_location("bt", "bt.py")
m = importlib.util.module_from_spec(spec)
sys.modules['bt']=m
src=open('bt.py').read().split("for s in ['s1','s2','s3']:")[0]
exec(src, m.__dict__)
run=m.run
import io, contextlib
# variants of s1 with different exits
def bench():
    S,dates=m.load()
    # equal weight buy&hold of all tickers with prices at start, rebalance never
    start=260
    tick=[t for t,(o,c,v,l) in S.items() if c[start] and c[-1]]
    eq0=sum(1 for _ in tick)
    rets=[]
    for t in tick:
        c=S[t][1]
        rets.append(c[-1]/c[start])
    import statistics
    print('bench buy&hold median', statistics.median(rets), 'mean', sum(rets)/len(rets), 'n', len(tick))
bench()
