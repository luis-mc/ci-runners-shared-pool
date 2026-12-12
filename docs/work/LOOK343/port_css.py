import sys,re;sys.path.insert(0,'/tmp/work')
from cssx import units
MINE=re.compile(r'ds-row-timeline|ds-job-log|ds-stepboard|ds-state-swatch|ds-state-legend')
def head_body(u):
    i=u.index('{'); return u[:i], u[i+1:u.rindex('}')]
def strip_c(s): return re.sub(r'/\*.*?\*/','',s,flags=re.S)
def split_top(css):
    return [(css[b:e],css[s:b]) for s,e,b in units(css)]  # (unit, leading comments)
def csplit(t):
    out=[];d=0;cur=''
    for c in t:
        if c in '([': d+=1
        elif c in ')]': d-=1
        if c==',' and d==0: out.append(cur);cur=''
        else: cur+=c
    out.append(cur);return out
def filt(unit, keep_mine):
    """Return the unit filtered: keep only mine selectors (keep_mine=True) or only non-mine (False). None if empty."""
    pre,body=head_body(unit)
    p=strip_c(pre).strip()
    if p.startswith('@keyframes'):
        m=bool(MINE.search(p)); return unit if m==keep_mine else None
    if p.startswith('@media') or p.startswith('@container') or p.startswith('@supports') or p.startswith('@layer'):
        inner=[filt(u,keep_mine) for u,_ in split_top(body)]
        inner=[x for x in inner if x]
        if not inner: return None
        return pre.rstrip()+' {\n'+'\n'.join('  '+x.replace('\n','\n  ') for x in inner)+'\n}'
    if p.startswith('@'): return None if keep_mine else unit
    sels=[s.strip() for s in csplit(strip_c(pre)) if s.strip()]
    kept=[s for s in sels if bool(MINE.search(s))==keep_mine]
    if not kept: return None
    return ',\n'.join(kept)+' {'+body+'}'
