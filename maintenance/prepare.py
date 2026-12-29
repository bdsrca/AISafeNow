"""Filter local snapshots only. No network, URL paths, public host logging or TLD features."""
from pathlib import Path
import re, sys
from itertools import chain

def single(files):
    for line in chain.from_iterable(Path(f).read_text().splitlines() for f in files):
        if re.fullmatch(r"[a-z0-9-]{3,63}\.[a-z]{2,24}",line):
            yield line.split(".")[0]

def save(name, labels):
    Path(name).write_text("\n".join(labels)+"\n")

if __name__ == "__main__":
    _,zone,primary,*secondary=sys.argv
    assert secondary
    gov=sorted(set(match.lower() for match in re.findall(
        r"^([a-z0-9-]+)\.gov\.\s+\d+\s+IN\s+NS\s", Path(zone).read_text(),re.M|re.I)))
    ph=list(single([primary]))
    external=sorted(set(single(secondary))-set(gov)-set(ph))[::10][:10000]
    save("gov.train",gov)
    save("ph.train",ph)
    save("pd.test",external)
