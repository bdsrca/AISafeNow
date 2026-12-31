"""Offline V5 research: lexical + semantic features, disjoint stacking.
Only frozen domain-label snapshots; no network, URL visits or user data.
Use: python maintenance/evaluate175.py MAJESTIC GOV PDB PHISHDESTROY OUT
All holdout results are weak-label benchmarks, not field accuracy.
"""
import hashlib,json,math,re,sys,time
from collections import Counter
from pathlib import Path
from subprocess import check_output
import numpy as np
from scipy.stats import beta
from sklearn.feature_extraction.text import HashingVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import HistGradientBoostingClassifier
from evaluate162 import majestic,labels,normalize,stable,digest

# Freeze before examining any V5 holdout scores. No suspicious domains are
# published: only feature names, parameters and aggregate statistics.
BRANDS=("canadapost","postescanada","purolator","fedex","usps","dhl","scotiabank","royalbank","tdcanadatrust","tdeasyweb","cibc","desjardins","wealthsimple","tangerine","interac","simplii","bankofamerica","wellsfargo","chasebank","capitalone","navyfederal","citibank","zelle","americanexpress","paypal","microsoft","office365","outlook","appleid","icloud","google","gmail","facebook","instagram","whatsapp","netflix","amazon","coinbase","metamask","chatgpt","openai","anthropic","gemini","servicecanada","anydesk","teamviewer","docusign","dropbox","telegram","steamcommunity","binance")
ACTIONS=("login","signin","verify","verification","authenticate","unlock","confirm","validate","recover","reset","suspended","locked","password","security","secure","credential","account","support")
LURES=("billing","payment","pay","refund","invoice","transfer","parcel","delivery","tracking","shipment","wallet","bonus","reward","claim","benefit","toll","fee","tax","fund","airdrop","install","download","update","restore")
def part(s):return hashlib.sha256(("BlueWall-V5-FROZEN:"+normalize(s)).encode()).digest()[0]
def upper(k,n):return float(beta.ppf(.95,k+1,n-k)) if k<n else 1.
def ratios(s):
 n=len(s);cnt=Counter(s);compact=s.replace("-","")
 digits=sum(c.isdigit() for c in s);vowels=sum(c in "aeiou" for c in s)
 words=s.split("-");alpha=sum(c.isalpha() for c in s)
 ent=-sum(v/n*math.log2(v/n) for v in cnt.values())
 ac=sum(a in compact for a in ACTIONS);lu=sum(a in compact for a in LURES)
 br=sum(b in compact for b in BRANDS)
 return [n,digits,s.count("-"),digits/n,vowels/n,alpha/n,len(cnt)/n,ent,
  max(cnt.values())/n,len(words),max(map(len,words)),
  int(bool(re.search(r"\d{3,}",s))),int(bool(re.search(r"[0-9][a-z][0-9]|[a-z][0-9][a-z]",s))),
  int(bool(re.search(r"[^aeiou0-9-]{5,}",s))),int(s.startswith("xn--")),
  int(s[-1].isdigit()),int(s[0].isdigit()),ac,lu,br,
  int(ac>0 and lu>0),int(br>0 and ac+lu>0),sum(a in words for a in ACTIONS),
  sum(a in words for a in LURES),sum(b in words for b in BRANDS),
  int("com" in words or "net" in words or "org" in words),
  int(bool(re.search(r"([a-z])\1{2,}",s)))]

def main():
 p,gov,pdb,otherfile,out=sys.argv[1:]; start=time.perf_counter()
 catalog=set(json.loads(check_output(["node","maintenance/catalog-labels.js"])))
 normal=majestic(p)|labels(gov); positive=labels(pdb)
 other={r.split(".")[0] for r in Path(otherfile).read_text().splitlines() if re.fullmatch(r"[a-z0-9-]{3,63}\.[a-z]{2,24}",r)}
 # Conflicting weak labels are excluded. External labels and normalized groups
 # never train either model. Catalog domains only appear in the final test.
 conf=({normalize(x) for x in normal}&{normalize(x) for x in positive|other})|{normalize(x) for x in catalog}
 ext={normalize(x) for x in other}
 normal={x for x in normal if normalize(x) not in conf}
 positive={x for x in positive if normalize(x) not in conf|ext}
 other={x for x in other if normalize(x) not in conf}
 buckets=[(0,32),(32,64),(64,112),(112,256)]
 def split(pool,i,limit):
  a,b=buckets[i];return stable({x for x in pool if a<=part(x)<b},limit)
 negs=[split(normal,i,n) for i,n in enumerate([60000,60000,85000,220000])]
 poss=[split(positive,i,1000000) for i in range(4)]
 print("split counts",list(map(len,negs)),list(map(len,poss)),flush=True)
 # First stage learns character fragments; second stage sees independent labels.
 vec=HashingVectorizer(analyzer="char",ngram_range=(3,5),n_features=16384,
     binary=True,alternate_sign=False,norm=None,lowercase=False,dtype=np.float32)
 def char(rows):return vec.transform(["^"+x+"$" for x in rows])
 clf=LogisticRegression(C=.4,class_weight="balanced",max_iter=300,tol=1e-5,solver="lbfgs")
 clf.fit(char(negs[3]+poss[3]),[0]*len(negs[3])+[1]*len(poss[3]))
 print("character stage trained",flush=True)
 def features(rows):
  struct=np.asarray([ratios(s) for s in rows],dtype=np.float32)
  # Never train the second-stage classifier on first-stage training rows.
  return np.column_stack((clf.decision_function(char(rows)),struct))
 ns,ps=negs[2],poss[2]
 X=features(ns+ps);y=np.array([0]*len(ns)+[1]*len(ps))
 boost=HistGradientBoostingClassifier(max_iter=160,max_leaf_nodes=19,max_depth=6,
    min_samples_leaf=60,learning_rate=.08,l2_regularization=1,random_state=745,
    early_stopping=False)
 weights=np.where(y==1,len(ns)/len(ps),1.)
 boost.fit(X,y,sample_weight=weights)
 print("stacked tree stage trained",flush=True)
 # One threshold per model, fixed on development negatives; holdouts are not
 # used to choose cutoffs. A second tier is a developer diagnostic only.
 dev=features(negs[0]);devpos=features(poss[0])
 score=boost.decision_function
 cut=float(np.nextafter(score(dev).max(),np.inf))
 cut1=float(np.nextafter(np.sort(score(dev))[-2],np.inf))
 lexcut=float(np.nextafter(dev[:,0].max(),np.inf))
 report={"schema":5,"enabled":False,"eligibleForClient":False,"temporalHoldout":False,
  "representativeFieldSample":False,"training":{"lexical":[len(negs[3]),len(poss[3])],
  "stacker":[len(ns),len(ps)]},"development":[len(negs[0]),len(poss[0])],
  "cutoff":cut,"diagnosticOneDevFalsePositiveCutoff":cut1,"lexicalCutoff":lexcut,
  "inputs":{k:digest(v) for k,v in zip(["majestic","gov","pdb","external"],[p,gov,pdb,otherfile])},"validation":{}}
 for name,rows in [("catalog",sorted(catalog)),("popularHoldout",negs[1]),("suspectHoldout",poss[1]),("otherFeed",sorted(other))]:
  z=features(rows);s=score(z);n=len(rows);k=int(sum(s>=cut))
  report["validation"][name]={"flagged":k,"total":n,"rate":k/n,"upper95":upper(k,n),
     "lexicalOnly":int(sum(z[:,0]>=lexcut)),"diagnostic":int(sum(s>=cut1))}
  print(name,report["validation"][name],flush=True)
 # Research artifact; parameters are portable numeric data, not executable code.
 # sklearn's hashing is intentionally not shipped in the extension.
 o=Path(out);o.mkdir(parents=True,exist_ok=True)
 report["elapsedSeconds"]=round(time.perf_counter()-start,1)
 (o/"round5-report.json").write_text(json.dumps(report,indent=2)+"\n")
 print(json.dumps(report,indent=2),flush=True)
if __name__=="__main__":main()
