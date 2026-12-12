import re,sys
def units(css):
    # split top-level into (start,end) spans, comments attached to following unit
    out=[];i=0;n=len(css)
    while i<n:
        # skip whitespace
        while i<n and css[i] in ' \t\r\n': i+=1
        if i>=n: break
        st=i
        # leading comments
        while css.startswith('/*',i):
            j=css.index('*/',i)+2
            i=j
            while i<n and css[i] in ' \t\r\n': i+=1
        # now a rule or at-rule up to matching brace or ;
        depth=0;j=i;instr=None
        while j<n:
            c=css[j]
            if instr:
                if c=='\\': j+=1
                elif c==instr: instr=None
            elif c in '"\'': instr=c
            elif css.startswith('/*',j): j=css.index('*/',j)+1
            elif c=='{': depth+=1
            elif c=='}':
                depth-=1
                if depth==0: j+=1;break
            elif c==';' and depth==0: j+=1;break
            j+=1
        out.append((st,j,i))
        i=j
    return out
def selectors(unit_body):
    # all selector preludes (text before '{') anywhere in unit, excluding comments
    s=re.sub(r'/\*.*?\*/','',unit_body,flags=re.S)
    return re.findall(r'([^{};]+)\{',s)
