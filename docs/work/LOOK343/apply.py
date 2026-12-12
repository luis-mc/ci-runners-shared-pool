import sys,re;sys.path.insert(0,'/tmp/work')
from port_css import *
norm=lambda s: re.sub(r'\s+',' ',strip_c(s)).strip()
def mine_sel(s): return bool(MINE.search(s))
def mixed_map(css):
    r={}
    def walk(css):
        for s,e,b in units(css):
            u=css[b:e]
            if '{' not in u: continue
            pre,body=head_body(u);p=strip_c(pre).strip()
            if re.match(r'@(media|container|supports|layer)',p): walk(body);continue
            if p.startswith('@'): continue
            sels=[x.strip() for x in csplit(strip_c(pre)) if x.strip()]
            if any(mine_sel(x) for x in sels) and any(not mine_sel(x) for x in sels):
                r.setdefault(norm(pre),[]).append(norm(body))
    walk(css);return r
snap=open('/tmp/snap/components.css').read()
p='packages/ui/src/components.css'
real=open(p).read()
a=mixed_map(snap);b=mixed_map(real)
SAME={k for k in a if a.get(k)==b.get(k)}
def process(css):
    out=[];pos=0
    for s,e,bb in units(css):
        u=css[bb:e]
        if '{' not in u: continue
        pre,body=head_body(u)
        pp=strip_c(pre).strip()
        if pp.startswith('@keyframes'):
            if MINE.search(pp): out.append(css[pos:s]); pos=e
            continue
        if re.match(r'@(media|container|supports|layer)',pp):
            nb=process(body)
            if nb==body: continue
            if not [1 for _s,_e,_b in units(nb) if nb[_b:_e].strip()]:
                out.append(css[pos:s]); pos=e; continue
            i=u.index('{'); out.append(css[pos:bb]); out.append(u[:i+1]+nb+'}'); pos=e
            continue
        if pp.startswith('@'): continue
        if norm(pre) in SAME: continue
        sels=[x.strip() for x in csplit(strip_c(pre)) if x.strip()]
        keep=[x for x in sels if not mine_sel(x)]
        if len(keep)==len(sels): continue
        if not keep: out.append(css[pos:s]); pos=e
        else:
            i=u.index('{'); out.append(css[pos:bb]); out.append(',\n'.join(keep)+' {'+u[i+1:]); pos=e
    out.append(css[pos:]); return ''.join(out)
def filt2(u):
    pre,body=head_body(u); pp=strip_c(pre).strip()
    if pp.startswith('@keyframes'): return u if MINE.search(pp) else None
    if re.match(r'@(media|container|supports|layer)',pp):
        inner=[filt2(snap_u) for snap_u in [body[b:e] for s,e,b in units(body)] if '{' in snap_u]
        inner=[x for x in inner if x]
        if not inner: return None
        return pre.rstrip()+' {\n'+'\n'.join('  '+x.replace('\n','\n  ') for x in inner)+'\n}'
    if pp.startswith('@'): return None
    if norm(pre) in SAME: return None
    sels=[x.strip() for x in csplit(strip_c(pre)) if x.strip()]
    kept=[x for x in sels if mine_sel(x)]
    if not kept: return None
    return ',\n'.join(kept)+' {'+body+'}'
BEG=real.index('/* BEGIN LOOK343'); END=real.index('/* END LOOK343 */')
head=real[:BEG]; mid_open=real[BEG:real.index('\n',BEG)+1]; tail=real[END:]
new_head=process(head)
blk=[]
for s,e,bb in units(snap):
    u=snap[bb:e]
    if '{' not in u: continue
    f=filt2(u)
    if f is None: continue
    c=snap[s:bb].strip()
    blk.append((c+'\n' if c else '')+f)
open(p,'w').write(new_head+mid_open+'\n'.join(['']+['\n\n'.join(blk)])+'\n'+tail)
print(len(blk),'block units;',len(SAME),'mixed kept in place')
