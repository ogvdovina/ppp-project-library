"""Extract SVG geometry from the approved, unchanged PNG (Pillow + numpy).
Run with the existing Python runtime; no browser/application dependencies.
Coordinates stay in the original 1536x1024 reference coordinate space.
"""
from PIL import Image, ImageFilter, ImageDraw
import numpy as np
from collections import deque
from pathlib import Path
import hashlib, json, shutil

SOURCE = Path('design/d4-12/site-mockup.png')
TARGET = Path('public/maps/approved-reference.png')
X,Y,W,H = 705,78,710,402
im = Image.open(SOURCE).convert('RGB')
a = np.array(im)[Y:Y+H,X:X+W].astype(int)
r,g,b = a[:,:,0], a[:,:,1], a[:,:,2]
# The dark olive ink identifies outlines; dilation closes antialiased gaps.
ink = (r<150)&(g<155)&(b<100)&(g>=r*.85)&(r>b*1.12)
bar = np.array(Image.fromarray((ink*255).astype('uint8')).filter(ImageFilter.MaxFilter(5)))>0
seen = bar.copy(); components=[]
for y in range(H):
 for x in range(W):
  if seen[y,x]: continue
  q=deque([(x,y)]); seen[y,x]=1; pts=[]
  while q:
   xx,yy=q.popleft(); pts.append((xx,yy))
   for nx,ny in [(xx-1,yy),(xx+1,yy),(xx,yy-1),(xx,yy+1)]:
    if 0<=nx<W and 0<=ny<H and not seen[ny,nx]:
     seen[ny,nx]=1; q.append((nx,ny))
  components.append(pts)
components.sort(key=len,reverse=True)

def fill_holes(mask):
 pic=Image.fromarray((mask*255).astype('uint8')).copy()
 ImageDraw.floodfill(pic,(0,0),128)
 return np.array(pic)!=128

# Main enclosed pixel components, mapped to canonical catalogue names.
# Small separated areas in Perm and Tatarstan are split by ornamental ink.
names=['Нижегородская область','Республика Татарстан','Пермский край','Владимирская область','Кировская область','Чувашская Республика','Удмуртская Республика','Республика Мордовия','Республика Марий Эл']
groups=[[3],[5,11],[1,10],[6],[2],[8],[4],[9],[7]]
labels=np.full((H,W),-1,dtype=int)
for i, group in enumerate(groups):
 mask=np.zeros((H,W),dtype=bool)
 for idx in group:
  for x,y in components[idx]:mask[y,x]=1
 labels[fill_holes(mask)]=i
# Fill the exterior outline. Keep the largest component to omit title lettering.
outer=np.ones((H,W),dtype=bool)
for x,y in components[0]:outer[y,x]=0
seen=np.zeros_like(outer); islands=[]
for y in range(H):
 for x in range(W):
  if not outer[y,x] or seen[y,x]:continue
  q=deque([(x,y)]);seen[y,x]=1; pts=[]
  while q:
   xx,yy=q.popleft();pts.append((xx,yy))
   for nx,ny in [(xx-1,yy),(xx+1,yy),(xx,yy-1),(xx,yy+1)]:
    if 0<=nx<W and 0<=ny<H and outer[ny,nx] and not seen[ny,nx]:seen[ny,nx]=1;q.append((nx,ny))
  islands.append(pts)
outer[:]=0
for x,y in max(islands,key=len):outer[y,x]=1
# Multi-source flood gives outline pixels to their adjacent interior region.
# This fills labels and motifs, never bounding rectangles or hand-drawn polygons.
q=deque()
for y,x in zip(*np.where((labels>=0)&outer)):q.append((x,y))
labels[~outer]=-1
while q:
 x,y=q.popleft()
 for nx,ny in [(x-1,y),(x+1,y),(x,y-1),(x,y+1)]:
  if 0<=nx<W and 0<=ny<H and outer[ny,nx] and labels[ny,nx]<0:
   labels[ny,nx]=labels[y,x];q.append((nx,ny))

def path_for(mask):
 # Trace pixel-cell boundaries; retain every change of direction.
 edges={}
 for y,x in zip(*np.where(mask)):
  if y==0 or not mask[y-1,x]:edges.setdefault((x,y),[]).append((x+1,y))
  if x==W-1 or not mask[y,x+1]:edges.setdefault((x+1,y),[]).append((x+1,y+1))
  if y==H-1 or not mask[y+1,x]:edges.setdefault((x+1,y+1),[]).append((x,y+1))
  if x==0 or not mask[y,x-1]:edges.setdefault((x,y+1),[]).append((x,y))
 loops=[]
 while edges:
  start=next(iter(edges));cur=start;pts=[]
  while True:
   pts.append(cur); nxt=edges[cur].pop()
   if not edges[cur]:del edges[cur]
   cur=nxt
   if cur==start:break
  compact=[]
  for i,p in enumerate(pts):
   before=pts[i-1];after=pts[(i+1)%len(pts)]
   if (p[0]-before[0])*(after[1]-p[1])!=(p[1]-before[1])*(after[0]-p[0]):compact.append(p)
  loops.append('M'+'L'.join(f'{x+X},{y+Y}' for x,y in compact)+'Z')
 return ''.join(loops)
regions=[]
for i,name in enumerate(names):
 mask=labels==i
 ys,xs=np.where(mask)
 # Reliable inner click point: furthest pixel from this region's boundary.
 dist=np.zeros((H,W),dtype=int); work=mask.copy(); depth=0;point=None
 while work.any():
  yy,xx=np.where(work);point=[int(xx[len(xx)//2]+X),int(yy[len(yy)//2]+Y)]
  work=np.array(Image.fromarray((work*255).astype('uint8')).filter(ImageFilter.MinFilter(3)))>0
 regions.append({'name':name,'path':path_for(mask),'center':point,'pixels':int(mask.sum())})
 print(name, int(mask.sum()),point)
TARGET.parent.mkdir(parents=True,exist_ok=True)
shutil.copyfile(SOURCE,TARGET)
sha=hashlib.sha256(SOURCE.read_bytes()).hexdigest()
assert SOURCE.read_bytes()==TARGET.read_bytes()
data={'source':'design/d4-12/site-mockup.png','sha256':sha,'viewBox':[705,78,710,402],'silhouette':path_for(outer),'regions':regions}
Path('public/maps/reference-geometry.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
print('Unchanged source SHA256:',sha)
