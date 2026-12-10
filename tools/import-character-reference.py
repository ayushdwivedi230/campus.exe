"""Import exact reference cutouts and bake the in-game projection of the cutout rigs."""
import argparse
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

FOLDER = Path(__file__).resolve().parents[1] / "public/assets/characters"

# Source rectangles exclude captions. The second student is a separate reference pose/design.
ROSTER = {
    "backbencher": ((64, 45, 259, 385), (96, 57, 211, 177)),
    "attendance-ghost": ((261, 42, 516, 364), (328, 70, 446, 206)),
    "bro-exe": ((535, 47, 710, 385), (574, 52, 692, 184)),
    "campus-student": ((39, 438, 220, 712), (100, 443, 207, 557)),
    "principal": ((269, 439, 509, 708), (316, 446, 437, 567)),
    "professor": ((510, 436, 727, 707), (561, 438, 686, 551)),
    "pt-sir": ((10, 738, 281, 1028), (118, 740, 218, 851)),
    "topper": ((297, 764, 507, 1027), (372, 765, 488, 884)),
    "samosa-goblin": ((544, 781, 742, 1026), (549, 783, 697, 924)),
    "mom-bot": ((78, 1065, 367, 1333), (140, 1080, 273, 1211)),
    "procrastination-demon": ((419, 1086, 717, 1331), (447, 1086, 639, 1232)),
}
HOLES = {
    "backbencher": [(160, 203), (83, 271), (137, 339)],
    "bro-exe": [(635, 323), (591, 224)],
    "principal": [(372, 679), (448, 576)],
    "professor": [(542, 550)],
    "pt-sir": [(106, 885), (241, 934), (159, 980)],
    "mom-bot": [(106, 1120), (298, 1169)],
}

def original_cutout(source, box, seeds):
    crop = source.crop(box)
    pixels = np.asarray(crop).astype(np.int32)
    h, w = pixels.shape[:2]
    light = pixels.min(axis=2)
    chroma = pixels.max(axis=2) - light
    white = (light >= 219) & (chroma <= 24)
    outer = np.zeros((h, w), dtype=bool)
    queue = deque((x, y) for x in range(w) for y in (0,h-1))
    queue.extend((x, y) for y in range(h) for x in (0,w-1))
    for x, y in seeds:
        x, y = x-box[0], y-box[1]
        if 0 <= x < w and 0 <= y < h and white[y,x]:
            queue.append((x,y))
    while queue:
        x, y = queue.popleft()
        if not (0 <= x < w and 0 <= y < h) or outer[y,x] or not white[y,x]:
            continue
        outer[y,x] = True
        queue.extend(((x+1,y),(x-1,y),(x,y+1),(x,y-1)))
    # Only decontaminate pale pixels bordering the matte. Opaque colors and
    # line work inside the silhouette retain the source RGB values.
    adjacent = np.zeros_like(outer)
    adjacent[1:] |= outer[:-1]
    adjacent[:-1] |= outer[1:]
    adjacent[:,1:] |= outer[:,:-1]
    adjacent[:,:-1] |= outer[:,1:]
    boundary = adjacent & ~outer & (light > 130)
    alpha = np.ones((h,w), dtype=float)
    alpha[outer] = 0
    alpha[boundary] = np.clip((255-light[boundary])/112, .22, 1)
    rgb = np.zeros_like(pixels)
    solid = ~outer & ~boundary
    rgb[solid] = pixels[solid]
    rgb[boundary] = np.clip(
        (pixels[boundary] - 255*(1-alpha[boundary,None]))/alpha[boundary,None], 0,255)
    return Image.fromarray(np.dstack((rgb,np.rint(alpha*255))).astype("uint8"), "RGBA")

def fit(crop, size):
    sprite = crop.copy()
    sprite.thumbnail(size, Image.Resampling.LANCZOS)
    return sprite

def portrait(sprite, x, y, face, open_mouth):
    crop = sprite.crop((face[0]-x,face[1]-y,face[2]-x,face[3]-y))
    if open_mouth:
        # Stretch only the existing mouth region of the reference pixels.
        top = int(crop.height*.66)
        bottom = int(crop.height*.83)
        mouth = crop.crop((crop.width*.21,top,crop.width*.89,bottom))
        mouth = mouth.resize((mouth.width, mouth.height+4), Image.Resampling.BICUBIC)
        crop.paste(mouth,(int(crop.width*.21),top-1))
    frame = Image.new("RGBA",(128,128))
    pic = fit(crop,(121,121))
    frame.alpha_composite(pic,((128-pic.width)//2,(128-pic.height)//2))
    return frame

CELL = (160,192)
# dx, dy, torso lean, left stride, right stride, compression
POSES = [
    (0, 0, 0, 0, 0, 1), (0,-1,1,0,0,1), (0,0,0,0,0,.985), (0,1,-1,0,0,.98),
    (0,0,-2,-12,12,1), (0,-2,-4,-5,5,1), (0,-1,-5,0,0,1),
    (0,0,-2,12,-12,1), (0,-2,-4,5,-5,1), (0,-1,-5,0,0,1),
    (1,-4,-12,-20,20,1), (1,-8,-14,-9,17,1), (1,-5,-13,8,3,1),
    (1,-4,-12,20,-20,1), (1,-8,-14,9,-17,1), (1,-5,-13,-8,-3,1),
    (0,0,7,-21,14,1), (0,1,-8,13,-15,.91), (0,0,-4,18,-12,.81),
    (0,1,-12,8,-8,.57), (0,0,17,-12,14,.93), (0,2,74,0,0,.75),
    (0,-6,7,-10,19,1.04), (0,-3,-5,8,-10,1),
    (0,0,0,0,0,1), (0,-1,1,0,0,1),
]

def blink(s, eye_height):
    x0 = int(s.width*.32)
    x1 = int(s.width*.65)
    y = int(s.height*eye_height)
    eye = s.crop((x0,y,x1,y+8))
    rest = s.crop((x0,y-3,x1,y))
    s.paste(rest.resize((rest.width,8),Image.Resampling.BICUBIC),(x0,y))
    s.paste(eye.resize((eye.width,2),Image.Resampling.LANCZOS),(x0,y+4))

def rig_pose(sprite, name, pose, index):
    # Warp lower body regions separately and overlap them at the waist so the
    # silhouette stays continuous. Preserve the head and held props together.
    sprite = fit(sprite,(138,164))
    if index==2 and name=="backbencher":
        blink(sprite,.128)
    dx,dy,lean,left,right,compress=pose
    if name=="attendance-ghost":
        left=right=0
        lean*=.45
        compress=1+(1-compress)*.25
    if name in {"principal","samosa-goblin"}:
        lean*=.65
    canvas=Image.new("RGBA",CELL)
    w,h=sprite.size
    seam=int(h*({"backbencher":.68,"principal":.76,"samosa-goblin":.79}.get(name,.72)))
    ox=(CELL[0]-w)//2+dx
    oy=CELL[1]-8-h+dy
    pivot = {"backbencher":.40, "principal":.50, "samosa-goblin":.46}.get(name,.5)
    split=int(w*pivot)
    if index in (0,24):
        canvas.alpha_composite(sprite,(ox,oy))
        return canvas
    if name=="attendance-ghost":
        fabric=sprite.crop((0,seam-4,w,h))
        fabric=fabric.transform(fabric.size,Image.Transform.AFFINE,
            (1,.16*np.sin(index*1.3),-2,0,1,0),Image.Resampling.BICUBIC)
        canvas.alpha_composite(fabric,(ox,oy+seam-4))
    else:
        for x0,x1,stride in [(0,split+2,left),(split-2,w,right)]:
            piece=sprite.crop((x0,seam-2,x1,h))
            stretch=abs(stride)//8
            shear=stride*.39/max(1,piece.height)
            piece=piece.transform((piece.width+18,piece.height-stretch),Image.Transform.AFFINE,
                (1,-shear,-9,0,piece.height/max(1,piece.height-stretch),0),
                Image.Resampling.BICUBIC)
            canvas.alpha_composite(piece,(ox+x0-9,oy+seam-2))
    upper=sprite.crop((0,0,w,seam+2))
    upper=upper.rotate(lean,Image.Resampling.BICUBIC,expand=True)
    canvas.alpha_composite(upper,(ox+(w-upper.width)//2,oy-(upper.height-seam)//2))
    if index==25:
        return talk_frame(canvas)
    if compress!=1:
        squashed=canvas.resize((CELL[0],int(CELL[1]*compress)),Image.Resampling.BICUBIC)
        canvas=Image.new("RGBA",CELL)
        canvas.alpha_composite(squashed,(0,CELL[1]-squashed.height))
    return canvas

def talk_frame(canvas):
    band=canvas.crop((42,48,118,72))
    band=band.resize((band.width,band.height+3),Image.Resampling.BICUBIC)
    canvas.paste(band,(42,47))
    return canvas

def run(source):
    # An intact loose attendance sheet from the ghost's illustration.
    box=(271,123,342,197)
    assignment=source.crop(box).convert("RGBA")
    mask=Image.new("L",assignment.size)
    ImageDraw.Draw(mask).polygon([(0,29),(20,13),(43,3),(69,48),(65,58),(27,73),(17,57)],fill=255)
    assignment.putalpha(mask)
    target=FOLDER/"assignment"
    target.mkdir(parents=True,exist_ok=True)
    assignment.save(target/"sprite.png",optimize=True)
    for name,(box,face) in ROSTER.items():
        sprite=original_cutout(source,box,HOLES.get(name,[]))
        out=FOLDER/name
        out.mkdir(parents=True,exist_ok=True)
        sprite.save(out/"sprite.png",optimize=True)
        for is_talking in (False,True):
            portrait(sprite,*box[:2],face,is_talking).save(
                out/("talk.png" if is_talking else "portrait.png"),optimize=True)
        if name in {"backbencher","attendance-ghost","principal","samosa-goblin","bro-exe","campus-student"}:
            sheet=Image.new("RGBA",(CELL[0]*7,CELL[1]*4))
            for i,pose in enumerate(POSES):
                cel=rig_pose(sprite,"backbencher" if name=="campus-student" else name,pose,i)
                sheet.paste(cel,((i%7)*CELL[0],(i//7)*CELL[1]))
            sheet.save(out/"atlas.webp",lossless=True,method=6)

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("reference",type=Path)
    args=parser.parse_args()
    run(Image.open(args.reference).convert("RGB"))

