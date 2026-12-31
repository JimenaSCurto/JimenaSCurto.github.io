#!/usr/bin/env python3
"""The Who Votes pages' data, fitted to the count of 29 November 2026.

    data/spain/who-votes-29n.json      projects/02-who-votes.html
    data/spain/people-like-you.json    projects/02-people-like-you.html

This is the last step. The whole chain, from the repository's root, where OBS is
the folder of the Observatorio project that holds the official count and a
cis.sqlite with study 3584 (October 2026). Everything in between is kept in ~/wv:

    mkdir -p ~/wv
    python3 build/who_votes_fit/official.py OBS       # the count, by region
    python3 build/who_votes_fit/depth.py . OBS_CODE   # interviews, with the site's CIS weights
    python3 build/who_votes_fit/extra.py . OBS_CODE   # leaders, economy, own problems
    python3 build/who_votes_fit/calibrate.py          # new weights: every party, in every region, as counted
    python3 build/who_votes_fit/out.py                # Two Spaniards
    python3 build/who_votes_fit/people.py             # people like you: national mixes
    python3 build/who_votes_fit/people_depth.py       #   ... what they think
    python3 build/who_votes_fit/people_region.py      #   ... with region and education
    python3 build/who_votes_fit/pack.py               # writes the two files (--dry-run to only check)

OBS_CODE is the folder with that project's backend/ and herramientas/. Shares are
of valid votes, in the order psoe, pp, vox, frente amplio, podemos, salf, others.
"""
import json, sys
from pathlib import Path
import numpy as np

H = Path.home() / 'wv'; OUT = Path(__file__).resolve().parents[2] / 'data' / 'spain'
d = json.load(open(H / 'dir.json')); r = json.load(open(H / 'people_region.json')); meta = json.load(open(H / 'x26.json'))['meta']
z = np.load(H / 't29.npz'); val = (z['v'].astype(int) < 7) | z['blank']

def period(p):
    m = z[p] & val; e = [meta[i] for i in np.unique(z['ed'][m])]
    return {'from': min(x['inicio'] for x in e)[:7], 'to': max(x['fin'] for x in e)[:7], 'studies': len(e), 'interviews': int(m.sum())}

now, before = period('P3'), period('P1')
info = {'periods': [now], 'before': before, 'studies': now['studies'], 'interviews': now['interviews'],
        'fitted': 'provisional official count of 29 November 2026, by region, votes from abroad not included'}

def moe(q, i):
    p = q['v'][i] / 100; return max(1, round(196 * (p * (1 - p) / min(q['ne'], q['n'] / 2)) ** .5))

he, she = d['cube']['0013'], d['cube']['0122']; T = d['transfer']; four = ('psoe', 'pp', 'vox', 'sumar')
story = {
    'meta': info,
    # five steps, [him, her]: everybody; under 35; + sex; + religion; + class
    'stages': [[d['all'][1]['v']] * 2, [d['young']['v']] * 2, [d['ysex'][0]['v'], d['ysex'][1]['v']], [d['srel']['010']['v'], d['srel']['120']['v']], [he['v'], she['v']]],
    'stagesN': [{'n': q['n'], 'moe': moe(q, 2)} for q in (he, she)],
    # Cramér's V of each trait with the vote; ideology is left out (see the page's footnote)
    'ladder': sorted(([k, v] for k, v in d['V'].items() if k != 'ideologia'), key=lambda x: -x[1]),
    # practising Catholics, youngest to oldest: [two years ago, now]
    'mass': [d['relage'][f'0{a}'] for a in range(6)],
    # manual and farm workers by the class they give themselves: [two years ago, now]
    'manual': d['mancla'],
    # where each party's 2023 voters went, among those who voted
    'kept': {k: T['P3'][k]['row'] for k in four}, 'keptBefore': {k: T['P1'][k]['row'] for k in four},
}
# The people page: packed strings, one stretch per mix of answers (read by load() in js/people-like-you.js).
people = {'meta': info, 'vote': r['V'], 'opinion': r['D'], 'others': r['O']}
assert len(r['V']) % 27 == 0 and len(r['D']) % 75 == 0
print(info); print('him', story['stagesN'][0], 'her', story['stagesN'][1]); print(story['ladder'])
for name, data in (('who-votes-29n.json', story), ('people-like-you.json', people)):
    s = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    if '--dry-run' not in sys.argv: (OUT / name).write_text(s + '\n', encoding='utf-8'); (OUT / name).chmod(0o644)
    print(name, len(s), 'characters')
