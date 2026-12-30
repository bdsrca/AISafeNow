"""Offline static PNG frames, derived from BlueWall's own 128px icon."""
from pathlib import Path
from PIL import Image, ImageEnhance
root=Path(__file__).resolve().parents[1]/'src'
dest=root/'indicator'
dest.mkdir(exist_ok=True)
base=Image.open(root/'128.png').convert('RGBA')
for name in ['pulse1','pulse2','pulse3','pulse4','pulse5','risk','warning']:
    frame=base.copy()
    for y in range(128):
        for x in range(128):
            r,g,b,a=base.getpixel((x,y))
            if name.startswith('pulse'):
                center=int(name[-1])*34-40
                strength=max(0,1-abs(x+y*.45-center)/35)*.57
                target=(147,255,221)
            else:
                strength=.62 if max(r,g,b)-min(r,g,b)>25 else .12
                target=(226,149,35) if name=='risk' else (209,62,67)
            frame.putpixel((x,y),tuple(round(v+(t-v)*strength) for v,t in zip((r,g,b),target))+(a,))
    for size in [16,32]:
        frame.resize((size,size),Image.Resampling.LANCZOS).save(dest/f'{name}-{size}.png',optimize=True)
