"""Fourth candidate, offline only. Uses fixed group-separated dev and holdouts.
Threshold is selected only on development negatives. No model deployment."""
import json,hashlib,math,sys,re
from pathlib import Path
import numpy as np
from scipy.stats import beta
from sklearn.linear_model import LogisticRegression
from evaluate162 import majestic, labels, normalize, stable, matrix, digest
from collections import defaultdict
def partition(label):
 return hashlib.sha256(("BlueWall170:"+normalize(label)).encode()).digest()[0]
def upper(k,n):
 return float(beta.ppf(.95,k+1,n-k)) if k<n else 1.
p,gov,pdb,external,out=sys.argv[1:]
from subprocess import check_output
catalog=set(json.loads(check_output(['node','maintenance/catalog-labels.js'])))
normal=majestic(p)|labels(gov)
positive=labels(pdb)
other={x.split('.')[0] for x in Path(external).read_text().splitlines() if re.fullmatch(r'[a-z0-9-]{3,63}\.[a-z]{2,24}',x)}
ng={normalize(x) for x in normal};pg={normalize(x) for x in positive|other}
conflict=(ng&pg)|{normalize(x) for x in catalog}
external_groups={normalize(x) for x in other}
normal={x for x in normal if normalize(x) not in conflict}
positive={x for x in positive if normalize(x) not in conflict|external_groups}
other={x for x in other if normalize(x) not in conflict}
ntrain=stable({x for x in normal if partition(x)>=64},250000)
ndev=stable({x for x in normal if partition(x)<32},60000)
ntest=stable({x for x in normal if 32<=partition(x)<64},60000)
ptr=sorted(x for x in positive if partition(x)>=64)
pdev=sorted(x for x in positive if partition(x)<32)
ptest=sorted(x for x in positive if 32<=partition(x)<64)
clf=LogisticRegression(C=.35,class_weight='balanced',max_iter=400,tol=1e-5,solver='lbfgs')
clf.fit(matrix(ntrain+ptr),[0]*len(ntrain)+[1]*len(ptr))
w=np.round(clf.coef_[0],6);b=round(float(clf.intercept_[0]),6)
dev=matrix(ndev)@w+b
# Set cutoff above the maximum development negative score. No threshold tuning on holdout.
cut=float(np.nextafter(dev.max(),np.inf))
report={'schema':4,'training':[len(ntrain),len(ptr)],'development':[len(ndev),len(pdev)],'logitThreshold':cut,
 'converged':bool(clf.n_iter_[0]<400),'validation':{},'eligibleForClient':False,
 'temporalHoldout':False,'representativeFieldSample':False,'inputs':{k:digest(v) for k,v in zip(['majestic','gov','pdb','external'],[p,gov,pdb,external])}}
for name,group in [('catalog',sorted(catalog)),('popularHoldout',ntest),('suspectHoldout',ptest),('otherFeed',sorted(other))]:
 z=matrix(group)@w+b;k=int(sum(z>=cut));n=len(group)
 report['validation'][name]={'flagged':k,'total':n,'rate':k/n,'upper95':upper(k,n)}
out=Path(out);out.mkdir(exist_ok=True,parents=True)
(out/'round4.json').write_text(json.dumps({'schema':4,'enabled':False,'intercept':b,'weights':w.tolist(),'logitThreshold':cut},separators=(',',':'))+'\n')
(out/'round4-report.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
