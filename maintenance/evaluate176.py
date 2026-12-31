"""V6 offline research: full-host suffix corroboration.
All calibration is performed on dev only. No domains, user data, or live visits.
Args: Majestic CSV, government labels, PDB labels, PDB ACTIVE2, external, output.
"""
import csv,json,math,sys,re,time
from collections import Counter
from pathlib import Path
from subprocess import check_output
import numpy as np
from scipy.stats import beta
from sklearn.feature_extraction.text import HashingVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import HistGradientBoostingClassifier
from evaluate162 import labels,normalize,stable,digest
from evaluate175 import ratios,part
R=re.compile(r"[a-z0-9-]{3,63}\.[a-z]{2,24}")
def label(h):return h.split(".")[0]
def hostrows(path):return {x for x in Path(path).read_text().splitlines() if R.fullmatch(x)}
def upper(k,n):return float(beta.ppf(.95,k+1,n-k)) if k<n else 1.
def main():
 p,gov,pdb,pd2,external,out=sys.argv[1:];start=time.perf_counter()
 catalog=set(json.loads(check_output(["node","maintenance/catalog-labels.js"])))
 allpos=labels(pdb); fullpos=hostrows(pd2); other=hostrows(external)
 badgroups={normalize(x) for x in allpos}|{normalize(label(x)) for x in fullpos|other}
 catgroups={normalize(x) for x in catalog}
 # Single-label roots only; the same normalized label stays in one partition.
 normal=[[],[],[],[]];seen=set();normalgroups=set();excluded=badgroups|catgroups
 with open(p,newline="",encoding="utf-8-sig") as f:
  for row in csv.DictReader(f):
   h=row["Domain"].lower().strip()
   if h in seen or not R.fullmatch(h):continue
   seen.add(h);g=normalize(label(h));normalgroups.add(g)
   if g in excluded:continue
   k=part(label(h));i=0 if k<32 else 1 if k<64 else 2 if k<112 else 3
   normal[i].append(h)
 print("loaded full normal roots",list(map(len,normal)),flush=True)
 normal=[stable(set(x),n) for x,n in zip(normal,[60000,60000,65000,180000])]
 extgroups={normalize(label(h)) for h in other}
 conf=normalgroups|catgroups
 ext={h for h in other if normalize(label(h)) not in conf}
 # Train lexical stage on labels from the large pool not present in the full-host
 # meta dataset or external group; no suffix metadata necessary at this stage.
 p2groups={normalize(label(h)) for h in fullpos}
 lexexcluded=conf|p2groups|extgroups
 lexpos=sorted(x for x in allpos if normalize(x) not in lexexcluded and part(x)>=112)
 lexneg=sorted({label(h) for h in normal[3]})
 vec=HashingVectorizer(analyzer="char",ngram_range=(3,5),n_features=16384,binary=True,alternate_sign=False,norm=None,lowercase=False,dtype=np.float32)
 def char(x):return vec.transform(["^"+v+"$" for v in x])
 clf=LogisticRegression(C=.4,class_weight="balanced",max_iter=300,tol=1e-5)
 clf.fit(char(lexneg+lexpos),[0]*len(lexneg)+[1]*len(lexpos))
 print("lexical trained",len(lexneg),len(lexpos),flush=True)
 # Meta-stage uses distinct, full-root positives from ACTIVE2; suffix risk
 # estimated only from meta training. Site age or network behavior not used.
 metaexcluded=conf|extgroups
 fp=[h for h in fullpos if normalize(label(h)) not in metaexcluded]
 ps=[[],[],[],[]]
 for h in fp:
  k=part(label(h));ps[0 if k<32 else 1 if k<64 else 2 if k<112 else 3].append(h)
 for x in ps:x.sort()
 # Lexical train stage excludes *all* ACTIVE2 groups, so meta can train in buckets2/3.
 nmeta=normal[2]; pmeta=ps[2]+ps[3]
 pn=Counter(h.rsplit(".",1)[1] for h in pmeta);nn=Counter(h.rsplit(".",1)[1] for h in nmeta)
 suffixes=sorted(set(pn)|set(nn),key=lambda t:(-(pn[t]+nn[t]),t))[:40]
 def features(rows):
  ls=[label(h) for h in rows]
  struct=np.asarray([ratios(x) for x in ls],dtype=np.float32)
  ts=[h.rsplit(".",1)[1] for h in rows]
  tdata=np.asarray([[math.log((pn[t]+5)/(nn[t]+5)*(len(nmeta)+5)/(len(pmeta)+5)),
                      len(t),int(len(t)==2),int(t in ("com","net","org")),
                      *[int(t==s) for s in suffixes]] for t in ts],dtype=np.float32)
  return np.column_stack((clf.decision_function(char(ls)),struct,tdata))
 X=features(nmeta+pmeta);y=np.array([0]*len(nmeta)+[1]*len(pmeta))
 model=HistGradientBoostingClassifier(max_iter=120,max_leaf_nodes=15,max_depth=6,min_samples_leaf=30,
    learning_rate=.08,l2_regularization=2,random_state=176,early_stopping=False)
 model.fit(X,y,sample_weight=np.where(y,len(nmeta)/len(pmeta),1.))
 dev=np.sort(model.decision_function(features(normal[0])));num=len(dev)
 limits=[0,1,5,30,60]
 cuts={str(k):float(np.nextafter(dev[-k-1],np.inf)) for k in limits}
 report={"schema":6,"enabled":False,"eligibleForClient":False,"temporalHoldout":False,
  "representativeFieldSample":False,"training":{"lexical":[len(lexneg),len(lexpos)],"meta":[len(nmeta),len(pmeta)]},
  "development":[len(normal[0]),len(ps[0])],"thresholds":cuts,"validation":{},
  "inputs":{k:digest(v) for k,v in zip(["majestic","gov","pdb","pd2","external"],[p,gov,pdb,pd2,external])}}
 for name,rows in [("popularHoldout",normal[1]),("suspectHoldout",ps[1]),("otherFeed",sorted(ext))]:
  z=model.decision_function(features(rows));n=len(rows);g=len(set(label(h) for h in rows));row={}
  for k,t in cuts.items():
   flags=z>=t;cnt=int(sum(flags));labelsflag=len({label(h) for h,f in zip(rows,flags) if f})
   row[k]={"flagged":cnt,"total":n,"rate":cnt/n,"upper95":upper(cnt,n),"labelFlags":labelsflag,"labels":g}
  report["validation"][name]=row
  print(name,row,flush=True)
 report["elapsedSeconds"]=round(time.perf_counter()-start,1)
 o=Path(out);o.mkdir(exist_ok=True,parents=True);(o/"round6-report.json").write_text(json.dumps(report,indent=2)+"\n")
 print(json.dumps(report,indent=2),flush=True)
if __name__=="__main__":main()
