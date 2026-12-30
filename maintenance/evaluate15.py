"""Offline prototype only. Read labels from local snapshots, never visit hosts."""
from pathlib import Path
from hashlib import sha256
import json, math
import numpy as np
from scipy.sparse import csr_matrix
from sklearn.linear_model import LogisticRegression

def labels(path):
    return set(Path(path).read_text().splitlines())

def features(label):
    word = "^"+label+"$"
    buckets = set()
    for n in (2,3,4):
        for i in range(len(word)-n+1):
            h = 0
            for ch in word[i:i+n]:
                h = (h*131+ord(ch)) % 8192
            buckets.add(h)
    return sorted(buckets)

def matrix(rows):
    indices, offsets = [], [0]
    for label in rows:
        indices.extend(features(label))
        offsets.append(len(indices))
    return csr_matrix((np.ones(len(indices)), indices, offsets), shape=(len(rows),8192))

def holdout(s):
    return sha256(s.encode()).digest()[0] < 52

def main():
    from subprocess import check_output
    official = set(json.loads(check_output(["node","maintenance/catalog-labels.js"])))
    normal, suspect, external = map(labels,["gov.train","pd.train","ph.train"])
    normal, suspect = normal-suspect-official-external, suspect-normal-official-external
    external -= normal|suspect|official
    negatives, positives = [sorted(x for x in group if not holdout(x)) for group in (normal,suspect)]
    clf = LogisticRegression(C=0.5, class_weight="balanced", max_iter=500, tol=1e-6)
    clf.fit(matrix(negatives+positives),[0]*len(negatives)+[1]*len(positives))
    assert clf.n_iter_[0] < 500
    weights = np.round(clf.coef_[0],6)
    intercept = round(float(clf.intercept_[0]),6)
    model = dict(experimental=True,enabled=False,intercept=intercept,weights=weights.tolist())
    Path("round2.local.json").write_text(json.dumps(model,separators=(",",":"))+"\n")
    report = {"training":[len(negatives),len(positives)],"threshold":0.98}
    for name,group in [("government",normal-set(negatives)),("official",official),
                       ("suspect",suspect-set(positives)),("external",external)]:
        scores = matrix(sorted(group)) @ weights + intercept
        report[name] = [int(sum(scores >= math.log(49))),len(group)]
    print(json.dumps(report,indent=2))
    assert model["enabled"] is False

if __name__ == "__main__":
    main()
