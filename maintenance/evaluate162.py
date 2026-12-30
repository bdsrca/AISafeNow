"""Offline research only; no network or live URL visits. Results are weak-label metrics.
Input paths: Majestic CSV, government labels, Phishing.Database labels, ACTIVE2,
PhishDestroy labels. Output aggregates and disabled model outside checkout.
"""
from pathlib import Path
import argparse,csv,hashlib,json,math,re,subprocess
from collections import defaultdict
import numpy as np
from scipy.sparse import csr_matrix
from sklearn.linear_model import LogisticRegression
DIM=8192
VALID=re.compile(r"[a-z0-9-]{3,63}")
def normalize(s):return re.sub(r'\d+','#',s.replace('-',''))
def partition(s):return hashlib.sha256(normalize(s).encode()).digest()[0]
def digest(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def labels(p):
    return {s for line in Path(p).read_text().splitlines() if VALID.fullmatch(s:=line.strip())}
def active2(p):
    return {s.split('.')[0] for line in Path(p).read_text().splitlines() if re.fullmatch(r"[a-z0-9-]{3,63}\.[a-z]{2,24}",s:=line.strip())}
def majestic(p):
    result=set()
    with open(p,newline='',encoding='utf-8-sig') as f:
        for row in csv.DictReader(f):
            domain=row['Domain'].lower().strip()
            # Single ASCII second-level label, matching the positive population.
            if re.fullmatch(r"[a-z0-9-]{3,63}\.[a-z]{2,24}",domain):result.add(domain.split('.')[0])
    return result
def features(label):
    word="^"+label+"$"
    buckets=set()
    for n in (2,3,4):
        for j in range(len(word)-n+1):
            h=0
            for c in word[j:j+n]:h=(h*131+ord(c))%DIM
            buckets.add(h)
    # Separate non-hashed binary buckets for structure.
    d=sum(c.isdigit() for c in label)
    k=label.count('-')
    v=sum(c in 'aeiou' for c in label)
    vals=[len(label)>=n for n in (8,12,16,20,24,32,40)]+[d>=n for n in (1,2,4,8)]+[k>=n for n in (1,2,3,4)]+[d*4>=len(label),v*5<=len(label),bool(re.search(r'\d{4}',label)),label.startswith('xn--')]
    return sorted(buckets)+[DIM+i for i,t in enumerate(vals) if t]
def matrix(rows):
    indices=[];offsets=[0]
    for label in rows:
        indices.extend(features(label));offsets.append(len(indices))
    return csr_matrix((np.ones(len(indices),dtype=np.float32),np.array(indices,dtype=np.int32),np.array(offsets,dtype=np.int32)),shape=(len(rows),DIM+19))
def stable(group,n):return sorted(group,key=lambda s:hashlib.sha256(s.encode()).digest())[:n]
def main():
    a=argparse.ArgumentParser()
    for x in ['majestic','gov','pd','pd2','external','out']:a.add_argument(x)
    p=a.parse_args()
    catalog=set(json.loads(subprocess.check_output(['node','maintenance/catalog-labels.js'])))
    normal=majestic(p.majestic)|labels(p.gov)
    positive=labels(p.pd)|active2(p.pd2)
    external=labels(p.external)
    # Exclude contradictory labels and all catalog/cross-feed near-duplicate groups.
    catalog_groups={normalize(x) for x in catalog}
    overlap={normalize(x) for x in normal}&({normalize(x) for x in positive|external})
    external_groups={normalize(x) for x in external}
    excluded=catalog_groups|overlap
    normal={x for x in normal if normalize(x) not in excluded}
    excluded_positive=excluded|external_groups
    positive={x for x in positive if normalize(x) not in excluded_positive}
    external={x for x in external if normalize(x) not in excluded}
    ntrain=stable({x for x in normal if partition(x)>=52},250000)
    ntest=stable({x for x in normal if partition(x)<52},60000)
    ptr=sorted(x for x in positive if partition(x)>=52)
    ptest=sorted(x for x in positive if partition(x)<52)
    clf=LogisticRegression(C=.5,class_weight='balanced',max_iter=400,tol=1e-5,solver='lbfgs')
    clf.fit(matrix(ntrain+ptr),[0]*len(ntrain)+[1]*len(ptr))
    weights=np.round(clf.coef_[0],6);intercept=round(float(clf.intercept_[0]),6)
    model=dict(schema=3,enabled=False,intercept=intercept,weights=weights.tolist())
    out=Path(p.out);out.mkdir(exist_ok=True,parents=True)
    (out/'round3.json').write_text(json.dumps(model,separators=(',',':'))+'\n')
    report=dict(schema=3,threshold=.98,training=[len(ntrain),len(ptr)],converged=bool(clf.n_iter_[0]<400),inputSHA256={k:digest(getattr(p,k)) for k in ['majestic','gov','pd','pd2','external']},validation={},temporalHoldout=False,representativeFieldSample=False,eligibleForClient=False)
    for name,group in [('catalog',sorted(catalog)),('popularHoldout',ntest),('suspectHoldout',ptest),('otherFeed',sorted(external))]:
        z=matrix(group)@weights+intercept
        report['validation'][name]=[int(sum(z>=math.log(49))),len(group)]
    (out/'report.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(report,indent=2))
if __name__=='__main__':main()
