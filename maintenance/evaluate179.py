"""V9 normalized URL research, not deployed. Synthetic path negatives are diagnostics only. Uses public UCI dataset and frozen
external domain feeds; never requests any URL, reads page content or stores
query values. Group-separated training, calibration and final holdout.
Args: UCI ZIP, Majestic CSV, PhishDestroy domain text, Dragline TSV, output.
"""
import csv,io,ipaddress,json,math,re,sys,time,zipfile,hashlib
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit,unquote
from subprocess import check_output
import numpy as np
from scipy.stats import beta
from sklearn.feature_extraction.text import HashingVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import HistGradientBoostingClassifier
from evaluate162 import normalize,stable,digest
from evaluate175 import ratios,BRANDS,ACTIONS,LURES

def parse(raw, y):
 if not isinstance(raw,str) or len(raw)>4096: return None
 try:
  u=urlsplit(raw if "://" in raw else "https://"+raw)
  if u.scheme not in ("http","https") or not u.hostname:return None
  h=u.hostname.rstrip(".").encode("idna").decode("ascii").lower()
  if not h or len(h)>253:return None
  # Only aggregate query metadata, never values or arbitrary keys.
  qcount=min(100,1+u.query.count("&")) if u.query else 0
  qlength=min(len(u.query),512)
  port=u.port
  return (h,(u.path or "/")[:2048],qcount,qlength,int(bool(u.fragment)),int(u.username is not None),
          int(port not in (None,80,443)),int(u.scheme=="http"),int(y))
 except (ValueError,UnicodeError):return None
def load_uci(zpath):
 rows={}
 with zipfile.ZipFile(zpath) as z:
  name=next(x for x in z.namelist() if x.endswith(".csv"))
  with io.TextIOWrapper(z.open(name),encoding="utf-8-sig") as f:
   for r in csv.DictReader(f):
    try: row=parse(r["URL"],1-int(r["label"])) # positive = phishing
    except (ValueError,KeyError):continue
    if row is None:continue
    # Exact parsed shape collisions with contradictory labels are removed.
    key=row[:-1]
    if key in rows and rows[key]!=row[-1]:rows[key]=-1
    else:rows.setdefault(key,row[-1])
 return [(*k,y) for k,y in rows.items() if y>=0]
def psl_lookup(hosts):
 script='''import {parse} from "tldts";let s="";for await(const c of process.stdin)s+=c;const h=JSON.parse(s);console.log(JSON.stringify(h.map(x=>{const r=parse(x,{allowPrivateDomains:true});return [r.domain,r.domainWithoutSuffix,r.publicSuffix,!!r.isPrivate,!!r.isIp]})));'''
 hosts=sorted(set(hosts)); vals=json.loads(check_output(["node","--input-type=module","-e",script],input=json.dumps(hosts).encode()))
 return dict(zip(hosts,vals))
def part(g):return hashlib.sha256(("BlueWall-V9-FROZEN:"+g).encode()).digest()[0]
def upper(k,n):return float(beta.ppf(.95,k+1,n-k)) if k<n else 1.
def info(r,psl):
 h=r[0];domain,lab,tld,private,ip=psl[h]
 if ip:return "ip-literal","ip:"+h,tld or "",private,ip,domain or h
 lab=lab or h.split(".")[0]
 # N-gram model accepts only ASCII host labels; unknown remains a neutral token.
 if not re.fullmatch(r"[a-z0-9-]{3,63}",lab): lab="other"
 return lab,normalize(lab),tld or "",private,ip,domain or h
def inputs(r,psl):
 h,path,qc,ql,frag,user,port,http,y=r
 lab,group,tld,private,ip,root=info(r,psl)
 # The leading www convention must not be a dataset-label shortcut.
 h=h[4:] if h.startswith("www.") else h
 base=ratios(lab)+[len(h),h.count("."),len(root),len(tld),int(private),int(ip),
   int("xn--" in h),int(user),int(port),0,
   sum(x in h.replace("-","") for x in BRANDS),sum(x in h for x in ACTIONS),
   sum(x in h for x in LURES)]
 # Path only: never query values; never model arbitrary strings or URL text.
 # Decode at most once, then compute bounded aggregate statistics.
 p=unquote(path[:2048]).lower();compact=re.sub(r"[^a-z0-9]","",p)
 plen=max(len(p),1);cnt=Counter(p)
 e=-sum(v/plen*math.log2(v/plen) for v in cnt.values())
 ac=sum(x in compact for x in ACTIONS);lu=sum(x in compact for x in LURES)
 br=sum(x in compact for x in BRANDS)
 rootcompact=root.replace("-","").lower()
 pathx=[len(p),p.count("/"),sum(c.isdigit() for c in p)/plen,
   sum(c.isalpha() for c in p)/plen,e,len(cnt)/plen,path.count("%"),
   int(bool(re.search(r"\d{4,}",p))),int(bool(re.search(r"[a-z0-9]{20,}",p))),
   ac,lu,br,int(ac>0 and lu>0),int(br>0 and ac+lu>0),
   int(any(b in compact and b not in rootcompact for b in BRANDS)),
   int(bool(re.search(r"\.(?:zip|exe|msi|scr|html?|php)$",p))),
   qc,ql,frag,int(p not in ("","/"))]
 return lab,base,pathx

def main():
 uci,maj,pd,drag,out=sys.argv[1:];start=time.perf_counter()
 normal=[];external=[]
 a=load_uci(uci)
 print("UCI parsed rows",len(a),flush=True)
 # External feed data is host-only; never invent unobserved paths.
 for h in Path(pd).read_text().splitlines():
  if re.fullmatch(r"[a-z0-9-]+(?:\.[a-z0-9-]+)+",h):
   r=parse("https://"+h+"/",1)
   if r:external.append(r)
 third=[]
 for line in Path(drag).read_text().splitlines():
  h,c=line.split("\t");r=parse("https://"+h+"/",1)
  if r:third.append(r)
 with open(maj,newline="",encoding="utf-8-sig") as f:
  for i,row in enumerate(csv.DictReader(f)):
   if i<100000:continue
   h=row["Domain"].lower().strip()
   if re.fullmatch(r"[a-z0-9-]+(?:\.[a-z0-9-]+)+",h):
    r=parse("https://"+h+"/",0)
    if r:normal.append(r)
   if len(normal)>=200000:break
 catalog=json.loads(check_output(["node","-e","const d=require('./src/data.json');console.log(JSON.stringify([...new Set([...d.brands.flatMap(b=>b.hostRules.map(x=>x.host)),...d.sensitive.map(x=>x.host)])]))"]))
 official=[parse("https://"+h+"/",0) for h in catalog];official=[x for x in official if x]
 psl=psl_lookup([r[0] for r in a+external+third+normal+official])
 ig=lambda r:info(r,psl)[1]
 # Negative proxy conflicts removed, plus every external and official group
 # withheld from all training and calibration sets.
 catalog_groups={ig(r) for r in official}
 ng={ig(r) for r in normal}
 ext_excl=ng|catalog_groups
 external=[r for r in external if ig(r) not in ext_excl]
 third=[r for r in third if ig(r) not in ext_excl]
 external_groups={ig(r) for r in external+third}
 excl=external_groups|catalog_groups
 buckets=[[],[],[],[]]
 for r in a:
  g=ig(r)
  if g in excl:continue
  k=part(g);i=0 if k<76 else 1 if k<152 else 2 if k<204 else 3
  buckets[i].append(r)
 print("UCI group partitions",[(len(x),sum(r[-1] for r in x),len({ig(r) for r in x})) for x in buckets],flush=True)
 # Ensure external proxy roots are not in any UCI fit or validation set.
 ugr={ig(r) for r in a}
 nexcl=ugr|external_groups|catalog_groups
 normal=[r for r in normal if ig(r) not in nexcl]
 proxydev=[r for r in normal if part(ig(r))<128]
 proxytest=[r for r in normal if part(ig(r))>=128]
 print("external-normal group split",len(proxydev),len(proxytest),flush=True)
 vec=HashingVectorizer(analyzer="char",ngram_range=(3,5),n_features=16384,binary=True,
   alternate_sign=False,norm=None,lowercase=False,dtype=np.float32)
 def char(rows):return vec.transform(["^"+info(r,psl)[0]+"$" for r in rows])
 tr=buckets[3]
 lex=LogisticRegression(C=.4,class_weight="balanced",max_iter=250,tol=1e-5)
 lex.fit(char(tr),[r[-1] for r in tr])
 print("lexical stage trained",flush=True)
 def feat(rows):
  z=[inputs(r,psl) for r in rows]
  x=np.column_stack([lex.decision_function(char(rows)),np.asarray([v[1] for v in z],dtype=np.float32)])
  full=np.column_stack([x,np.asarray([v[2] for v in z],dtype=np.float32)])
  return x,full
 stack=buckets[2];x,xx=feat(stack);y=np.array([r[-1] for r in stack])
 # Synthetic legitimate paths in TRAIN ONLY. Prevent path presence itself
 # from serving as the phishing label. These are not field evidence.
 def synthetic(rows,paths):
  return [(r[0],paths[i%len(paths)],i%4,12*(i%3),0,0,0,0,0) for i,r in enumerate(rows)]
 trainpaths=("/account/signin","/support/password/reset","/news/2026/articles","/checkout/payment","/help/updates","/directory/item123","/products/search","/profile/settings")
 synthtrain=synthetic([r for r in stack if not r[-1]],trainpaths)
 _,augmented=feat(stack+synthtrain);yy=np.array([r[-1] for r in stack+synthtrain])
 def train(x,y):
  m=HistGradientBoostingClassifier(max_iter=130,max_leaf_nodes=19,max_depth=6,min_samples_leaf=50,
   learning_rate=.08,l2_regularization=2,random_state=178,early_stopping=False)
  m.fit(x,y,sample_weight=np.where(y,(len(y)-sum(y))/sum(y),1.));return m
 hostmodel=train(x,y);urlmodel=train(augmented,yy)
 print("host and URL models trained",flush=True)
 # Freeze thresholds using only normal development URLs.
 devpaths=("/login","/billing/manage","/help/verify-account","/article/12345","/downloads/software","/customer/payment/confirm")
 testpaths=("/account/login","/support/security-check","/news/story/2027/01","/billing/invoice","/settings/password","/catalog/product/98765","/payments/verify","/software/downloads")
 synthdev=synthetic(proxydev[:20000],devpaths);synthtest=synthetic(proxytest[:20000],testpaths)
 dn=[r for r in buckets[0] if not r[-1]]+proxydev+synthdev;dx,dxx=feat(dn)
 models=[("host",hostmodel,dx),("url",urlmodel,dxx)]
 cuts={}
 for name,m,z in models:
  scores=np.sort(m.decision_function(z));cuts[name]={str(k):float(np.nextafter(scores[-k-1],np.inf)) for k in (0,1,5,30)}
 report={"schema":9,"enabled":False,"eligibleForClient":False,"temporalHoldout":False,
  "representativeFieldSample":False,"training":{"lexical":len(tr),"meta":len(stack)},"development":len(dn),"syntheticMetaNegatives":len(synthtrain),"syntheticDevNegatives":len(synthdev),"thresholds":cuts,
  "inputs":{k:digest(v) for k,v in zip(["uci","majestic","phishdestroy","dragline"],[uci,maj,pd,drag])},"validation":{}}
 for name,rows in [("uciNormal",[r for r in buckets[1] if not r[-1]]),
                   ("uciNormalWithPath",[r for r in buckets[1] if not r[-1] and r[1] not in ("","/")]),
                   ("uciPhishing",[r for r in buckets[1] if r[-1]]),
                   ("uciPhishingWithPath",[r for r in buckets[1] if r[-1] and r[1] not in ("","/")]),
                   ("popularExternal",proxytest),("syntheticNormalPath",synthtest),("phishdestroyExternal",external),("draglineExternal",third),("official",official)]:
  if not rows:continue
  x,xx=feat(rows);n=len(rows);g=len({ig(r) for r in rows})
  report["validation"][name]={}
  for key,m,z in [("host",hostmodel,x),("url",urlmodel,xx)]:
   s=m.decision_function(z);res={}
   for k,t in cuts[key].items():
    flags=s>=t;c=int(sum(flags));groupsflag=len({ig(r) for r,f in zip(rows,flags) if f})
    res[k]={"flagged":c,"total":n,"groups":g,"groupsFlagged":groupsflag,"rate":c/n,"upper95":upper(c,n)}
   report["validation"][name][key]=res
  print(name, {k:{t:(v["flagged"],v["total"]) for t,v in a.items()} for k,a in report["validation"][name].items()},flush=True)
 report["elapsedSeconds"]=round(time.perf_counter()-start,1)
 out=Path(out);out.mkdir(parents=True,exist_ok=True);(out/"round9-report.json").write_text(json.dumps(report,indent=2)+"\n")
 print(json.dumps(report,indent=2),flush=True)
if __name__=="__main__":main()
