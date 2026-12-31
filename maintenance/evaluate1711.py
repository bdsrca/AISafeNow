"""V11 research only: predeclared risk strata, with source-balanced label training, domain-group
isolated calibration and evaluation. No requests or URL logs. Prior datasets
are reused diagnostics, not a fresh prospective validation. Never deployed.
Args: Majestic CSV, PDB labels, UCI TSV, PhishDestroy hosts, Dragline TSV, OUT.
"""
import csv,hashlib,json,re,sys,time
from pathlib import Path
from urllib.parse import urlsplit
from subprocess import check_output
import numpy as np
from scipy.stats import beta
from sklearn.feature_extraction.text import HashingVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import HistGradientBoostingClassifier
from evaluate162 import majestic,labels,normalize,stable,digest
from evaluate175 import ratios, BRANDS, ACTIONS, LURES
from evaluate177 import unique_host_labels

def part(s):return hashlib.sha256(("BlueWall-V11:"+normalize(s)).encode()).digest()[0]
def simple(s):
 try:
  h=urlsplit(s).hostname or ""
  return h.split(".")[0] if re.fullmatch(r"[a-z0-9-]{3,63}\.[a-z]{2,24}",h) else ""
 except ValueError:return ""
def stratum(s):
 # Predeclared, coarse feature-defined groups. Never select on holdout.
 compact=s.replace("-","")
 if any(b in compact for b in BRANDS) and any(x in compact for x in ACTIONS+LURES):return "brand-action"
 if any(x in compact for x in ACTIONS+LURES):return "action"
 if sum(c.isdigit() for c in s)>=3 or s.count("-")>=3:return "structured"
 return "other"
def main():
 start=time.perf_counter()
 maj,pdb,uci,pd,drag,out=sys.argv[1:]
 a=labels(pdb); ext=unique_host_labels(pd)
 third={simple("https://"+s.split("\t")[0]) for s in Path(drag).read_text().splitlines()}-{""}
 un,up=set(),set()
 for s in Path(uci).read_text().splitlines():
  h=simple(s[2:])
  if h:(up if s[0]=="1" else un).add(h)
 catalog=set(json.loads(check_output(["node","maintenance/catalog-labels.js"])))
 normal=majestic(maj)|un
 ng={normalize(s) for s in normal};pg={normalize(s) for s in a|up|ext|third}
 conflicts=ng&pg; cg={normalize(s) for s in catalog}
 withheld={normalize(s) for s in ext|third}|cg|conflicts
 neg=[[],[],[],[]];pos=[[],[],[],[]]
 def bucket(x):
  k=part(x);return 0 if k<40 else 1 if k<80 else 2 if k<130 else 3
 for x in normal:
  if normalize(x) not in withheld:neg[bucket(x)].append(x)
 for x in a|up:
  if normalize(x) not in withheld:pos[bucket(x)].append(x)
 hard=re.compile(r"verify|login|signin|wallet|refund|billing|payment|secure|password|support|transfer|account|delivery|security|chatgpt|openai|claude|bank|tax")
 ntrain=neg[3]
 neg=[stable(set(x),n) for x,n in zip(neg,[90000,90000,70000,160000])]
 existing=set(neg[3]);extra=stable({x for x in ntrain if x not in existing and hard.search(x)},25000)
 neg[3]+=extra
 for x in pos:x.sort()
 print("partitions",list(map(len,neg)),list(map(len,pos)),"hard",len(extra),flush=True)
 vec=HashingVectorizer(analyzer="char",ngram_range=(2,5),n_features=32768,binary=True,alternate_sign=False,norm=None,lowercase=False,dtype=np.float32)
 def char(rows):return vec.transform(["^"+x+"$" for x in rows])
 def weights(ns,ps):
  na=sum(x in a for x in ps);nb=sum(x in up for x in ps)
  return np.array([1.]*len(ns)+[(len(ns)/2)*((1/max(na,1) if x in a else 0)+(1/max(nb,1) if x in up else 0)) for x in ps])
 clf=LogisticRegression(C=.25,max_iter=180,tol=1e-4)
 clf.fit(char(neg[3]+pos[3]),[0]*len(neg[3])+[1]*len(pos[3]),sample_weight=weights(neg[3],pos[3]))
 print("lexical trained",flush=True)
 def features(rows):
  return np.column_stack([clf.decision_function(char(rows)),np.asarray([ratios(x) for x in rows],dtype=np.float32)])
 ns,ps=neg[2],pos[2]
 model=HistGradientBoostingClassifier(max_iter=100,max_leaf_nodes=15,max_depth=5,min_samples_leaf=70,learning_rate=.08,l2_regularization=4,random_state=1711,early_stopping=False)
 model.fit(features(ns+ps),[0]*len(ns)+[1]*len(ps),sample_weight=weights(ns,ps))
 print("stack trained",flush=True)
 # Strict cut: no development negative alerts. No selection on holdout.
 vals=model.decision_function(features(neg[0]));cut=float(np.nextafter(max(vals),np.inf))
 cuts={};devCounts={}
 for k in ("brand-action","action","structured","other"):
  scores=[v for x,v in zip(neg[0],vals) if stratum(x)==k];devCounts[k]=len(scores)
  # Sparse strata are never allowed to relax the global threshold.
  cuts[k]=float(np.nextafter(max(scores),np.inf)) if len(scores)>=1000 else cut
 def decisions(rows,scores):
  return np.asarray([s>=cuts[stratum(x)] for x,s in zip(rows,scores)])
 report={"schema":11,"enabled":False,"eligibleForClient":False,"prospectiveHoldout":False,"representativeFieldSample":False,
 "training":{"lexical":[len(neg[3]),len(pos[3])],"stacker":[len(ns),len(ps)],"hardNegatives":len(extra)},"cutoff":cut,"stratumCutoffs":cuts,"stratumDevCounts":devCounts,
 "developmentNegatives":len(neg[0]),"validation":{},"inputs":{k:digest(v) for k,v in zip(["majestic","pdb","uci","phishdestroy","dragline"],[maj,pdb,uci,pd,drag])}}
 for name,rows in [("catalog",sorted(catalog)),("normalHoldout",neg[1]),("pdbHoldout",[x for x in pos[1] if x in a]),("uciHoldout",[x for x in pos[1] if x in up]),("phishdestroyExternal",sorted(x for x in ext if normalize(x) not in conflicts|cg)),("draglineExternal",sorted(x for x in third if normalize(x) not in conflicts|cg))]:
  if not rows:continue
  scores=model.decision_function(features(rows));k=int(sum(decisions(rows,scores)));n=len(rows)
  report["validation"][name]={"flagged":k,"globalThresholdFlagged":int(sum(scores>=cut)),"n":n,"rate":k/n,"upper95":float(beta.ppf(.95,k+1,n-k)) if k<n else 1.0}
  print(name,report["validation"][name],flush=True)
 report["elapsedSeconds"]=round(time.perf_counter()-start,1)
 out=Path(out);out.mkdir(parents=True,exist_ok=True)
 (out/"round11-report.json").write_text(json.dumps(report,indent=2)+"\n")
 trees=[[[float(n["value"]),int(n["feature_idx"]),float(n["num_threshold"]),int(n["left"]),int(n["right"]),int(n["is_leaf"])] for n in pred[0].nodes] for pred in model._predictors]
 artifact={"schema":11,"enabled":False,"dimensions":32768,"hash":"murmur3-abs-binary-char-2-5","lexical":{"intercept":float(clf.intercept_[0]),"weights":clf.coef_[0].tolist()},"baseline":float(model._baseline_prediction[0,0]),"trees":trees,"cutoff":cut,"stratumCutoffs":cuts,"stratumDevCounts":devCounts}
 (out/"round11-disabled.json").write_text(json.dumps(artifact,separators=(",",":"))+"\n")
 print(json.dumps(report,indent=2),flush=True)
if __name__=="__main__":main()
