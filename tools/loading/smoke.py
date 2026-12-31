# Draws the smoke trail of the loading screen (img/loading/smoke.webp). Run from the top folder: python3 tools/loading/smoke.py
import numpy as np
from PIL import Image, ImageFilter
W,H=2400,220; rng=np.random.default_rng(7)
def noise(w,h,cx,cy):
    a=rng.random((cy+3,cx+3)).astype('f4'); return np.asarray(Image.fromarray(a).resize((w,h),Image.BICUBIC))
def fbm(w,h,cell):
    s=0;amp=1;t=0
    for o in range(5):
        s=s+amp*noise(w,h,max(1,int(w/cell)),max(1,int(h/cell)));t+=amp;amp*=.55;cell/=2
    return s/t
x=np.arange(W)/W; y=(np.arange(H)[:,None]-H/2)
n=fbm(W,H,90); n2=fbm(W,H,46)
mid=(fbm(W,1,260)[0]-.5)*46
hw=(34+ (fbm(W,1,110)[0]-.5)*34)
d=np.abs(y-mid)/hw + (n-.5)*1.9
a=np.clip(1.25-d,0,1); a=a*a*(3-2*a)*(0.55+0.75*n2); a=np.clip(a,0,1)*0.92
edge=np.clip((H/2-np.abs(y))/26,0,1); a=a*edge
shade=np.clip(0.80+0.30*(n2-.5)*2 - (y-mid)/hw*0.13,0,1)
rgb=np.stack([255*np.clip(shade*1.03,0,1),252*shade,246*shade],-1)
# the strip repeats: blend its end into its beginning
F=300; im=np.dstack([rgb,a*255]); k=np.linspace(0,1,F)[None,:,None]; k=k*k*(3-2*k)
im[:,:F]=im[:,:F]*k+im[:,W-F:]*(1-k); im=im[:,:W-F]
Image.fromarray(im.astype('u1')).save('img/loading/smoke.webp',quality=60,alpha_quality=70,method=6)
