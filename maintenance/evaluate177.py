"""V7 offline multi-source experiment, with a third-source held-out set.
Args: Majestic, government, PDB labels, PhishDestroy hosts, Dragline TSV, output.
Fitted parameters are numeric research data; never used in runtime automatically.
"""
import hashlib,json,re,sys,time
from pathlib import Path
from subprocess import check_output
import numpy as np
from scipy.stats import beta
from sklearn.feature_extraction.text import HashingVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import HistGradientBoostingClassifier
from evaluate162 import majestic,labels,normalize,stable,digest
from evaluate175 import ratios,BRANDS,ACTIONS,LURES

def partition(label):return hashlib.sha256(("BlueWall-V7-FROZEN:"+normalize(label)).encode()).digest()[0]
def unique_host_labels(p):
 return {h.split(".")[0] for h in Path(p).read_text().splitlines() if re.fullmatch(r"[a-z0-9-]{3,63}\.[a-z]{2,24}",h)}
def upper(k,n):return float(beta.ppf(.95,k+1,n-k)) if k<n else 1.
def main():
 p,gov,pdb,pd,drag,out=sys.argv[1:]
 start=time.perf_counter()
 catalog=set(json.loads(check_output(["node","maintenance/catalog-labels.js"])))
 a=labels(pdb);b=unique_host_labels(pd)
 third={}
 for line in Path(drag).read_text().splitlines():
  h,c=line.split("\t")
  if re.fullmatch(r"[a-z0-9-]{3,63}\.[a-z]{2,24}",h):third.setdefault(h.split(".")[0],set()).add(c)
 ngraw=majestic(p)|labels(gov)
 ng={normalize(x) for x in ngraw}
 pg={normalize(x) for x in a|b|set(third)}
 bad=(ng&pg)|{normalize(x) for x in catalog}
 thirdgroups={normalize(x) for x in third}
 trainexcluded=bad|thirdgroups
 a={x for x in a if normalize(x) not in trainexcluded};b={x for x in b if normalize(x) not in trainexcluded}
 third={x:c for x,c in third.items() if normalize(x) not in bad}
 neg=[[],[],[],[]];pos=[[],[],[],[]]
 def bucket(x):
  k=partition(x);return 0 if k<32 else 1 if k<64 else 2 if k<112 else 3
 negativeexcluded=bad|thirdgroups
 for x in ngraw:
  if normalize(x) not in negativeexcluded:neg[bucket(x)].append(x)
 for x in a|b:pos[bucket(x)].append(x)
 hard=re.compile(r"verify|login|signin|wallet|refund|billing|payment|secure|password|support|transfer|account|delivery|security")
 alltrain=neg[3]
 neg=[stable(set(x),n) for x,n in zip(neg,[60000,60000,80000,190000])]
 # Hard negatives are only additional examples from the train partition.
 existing=set(neg[3]);extra=stable({x for x in alltrain if x not in existing and hard.search(x)},25000)
 neg[3]+=extra
 for x in pos:x.sort()
 print("training partitions",list(map(len,neg)),list(map(len,pos)),"hard negatives",len(extra),"third",len(third),flush=True)
 vec=HashingVectorizer(analyzer="char",ngram_range=(3,5),n_features=16384,binary=True,
  alternate_sign=False,norm=None,lowercase=False,dtype=np.float32)
 def char(rows):return vec.transform(["^"+x+"$" for x in rows])
 def weights(ns,ps):
  na=sum(x in a for x in ps);nb=sum(x in b for x in ps)
  return np.array([1.]*len(ns)+[(len(ns)/2)*((1/na if x in a else 0)+(1/nb if x in b else 0)) for x in ps])
 clf=LogisticRegression(C=.4,max_iter=300,tol=1e-5)
 clf.fit(char(neg[3]+pos[3]),[0]*len(neg[3])+[1]*len(pos[3]),sample_weight=weights(neg[3],pos[3]))
 print("lexical trained",flush=True)
 def features(rows):
  return np.column_stack([clf.decision_function(char(rows)),np.asarray([ratios(x) for x in rows],dtype=np.float32)])
 ns,ps=neg[2],pos[2]
 stack=HistGradientBoostingClassifier(max_iter=140,max_leaf_nodes=19,max_depth=6,min_samples_leaf=45,
  learning_rate=.08,l2_regularization=2,random_state=177,early_stopping=False)
 stack.fit(features(ns+ps),[0]*len(ns)+[1]*len(ps),sample_weight=weights(ns,ps))
 print("stack trained",flush=True)
 dev=np.sort(stack.decision_function(features(neg[0])))
 cuts={str(k):float(np.nextafter(dev[-k-1],np.inf)) for k in [0,1,5,30,60]}
 report={"schema":7,"enabled":False,"eligibleForClient":False,"temporalHoldout":False,
  "representativeFieldSample":False,"training":{"lexical":[len(neg[3]),len(pos[3])],"meta":[len(ns),len(ps)]},
  "hardNegatives":len(extra),"development":[len(neg[0]),len(pos[0])],"thresholds":cuts,"validation":{},
  "inputs":{k:digest(v) for k,v in zip(["majestic","gov","pdb","phishdestroy","dragline"],[p,gov,pdb,pd,drag])}}
 for name,rows in [("catalog",sorted(catalog)),("normalHoldout",neg[1]),("pdbHoldout",[x for x in pos[1] if x in a]),
                   ("phishdestroyHoldout",[x for x in pos[1] if x in b]),("draglineHoldout",sorted(third)),
                   ("draglinePhishing",sorted(x for x,c in third.items() if "phishing" in c))]:
  vals=stack.decision_function(features(rows));n=len(rows);r={}
  for k,t in cuts.items():
   count=int(sum(vals>=t)); r[k]={"flagged":count,"total":n,"rate":count/n,"upper95":upper(count,n)}
  report["validation"][name]=r
  print(name,r,flush=True)
 # Export a portable, disabled tree/linear ensemble for parity evaluation.
 # Exact known phishing strings do not enter this artifact.
 trees=[]
 for pred in stack._predictors:
  nodes=pred[0].nodes
  trees.append([[float(n["value"]),int(n["feature_idx"]),float(n["num_threshold"]),
                 int(n["left"]),int(n["right"]),int(n["is_leaf"])] for n in nodes])
 artifact={"schema":7,"enabled":False,"hash":"murmur3-abs-binary-char-3-5","dimensions":16384,
  "lexical":{"intercept":float(clf.intercept_[0]),"weights":clf.coef_[0].tolist()},
  "baseline":float(stack._baseline_prediction[0,0]),"trees":trees,"thresholds":cuts,
  "brands":BRANDS,"actions":ACTIONS,"lures":LURES}
 out=Path(out);out.mkdir(parents=True,exist_ok=True)
 report["elapsedSeconds"]=round(time.perf_counter()-start,1)
 (out/"round7-report.json").write_text(json.dumps(report,indent=2)+"\n")
 (out/"round7-disabled.json").write_text(json.dumps(artifact,separators=(",",":"))+"\n")
 # Synthetic, non-navigation parity examples only.
 sample=["example","ordinary-example","bluewall-example","fictional-payment-verify","example-login-72836","abc123xyz789","example-support","fictional-account-update","sample-news","sample-password-reset"]
 (out/"round7-vectors.json").write_text(json.dumps({"labels":sample,"scores":stack.decision_function(features(sample)).tolist()},indent=2)+"\n")
 print(json.dumps(report,indent=2),flush=True)
if __name__=="__main__":main()
