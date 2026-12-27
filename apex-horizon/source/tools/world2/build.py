"""python tools/world2/build.py t02 [near|rings|coll|all]"""
import sys, os, time, subprocess
WORK = 4; what = sys.argv[2] if len(sys.argv) > 2 else 'all'
if what.startswith('part'): os.environ['NUMBA_NUM_THREADS'] = '1'; os.environ['OMP_NUM_THREADS'] = '1'
from biome import *
import importlib
from build_map import MOD
tid = sys.argv[1]; t = time.time(); say = lambda s: print(s, round(time.time() - t, 1), flush=True)
if what in ('near', 'all'):
    P = [subprocess.Popen([sys.executable, __file__, tid, f'part{k}']) for k in range(WORK)]
    if any(p.wait() for p in P): sys.exit('a worker failed')
    for l in ('near', 'mid'): merge(f'{OUT}/{tid}_{l}', WORK)
    say('near')
if what != 'near': m, c = MOD[tid]; B = getattr(importlib.import_module(m), c)(tid)
if what.startswith('part'): B.build(part=(int(what[4:]), WORK))
if what in ('coll', 'all'): B.collision(); say('coll')
if what in ('rings', 'all'): B.rings(); say('rings')
