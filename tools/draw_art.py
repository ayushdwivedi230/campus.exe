"""Render original low-resolution arcade artwork. Requires Pillow only for authoring."""
from pathlib import Path
from random import Random
from math import sin
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parents[1] / "public" / "art"
OUT.mkdir(parents=True, exist_ok=True)
rng = Random(731)
im = Image.new("RGB", (640, 320))
d = ImageDraw.Draw(im)
def box(x, y, w, h, col):
    d.rectangle((x,y,x+w-1,y+h-1), fill=col)
def line(points, color, width=1):
    d.line(points, fill=color, width=width)
def poly(points, color):
    d.polygon(points,fill=color)
def oval(x,y,w,h,c):
    d.ellipse((x,y,x+w-1,y+h-1),fill=c)
def tiny(x,y,text,c):
    font=ImageFont.load_default(size=8)
    mask=Image.new("1",(120,10))
    ImageDraw.Draw(mask).text((0,-1),text,fill=1,font=font)
    im.paste(c,(x,y,x+120,y+10),mask)

sky=[(0,"30365c"),(37,"505075"),(78,"9e6989"),(111,"d98b88"),(149,"ffae84"),(182,"ffcb91")]
for (a,c),(b,e) in zip(sky,sky[1:]):
    for y in range(a,b):
        k=(y-a)/(b-a)
        hue=tuple(round(int(c[i:i+2],16)*(1-k)+int(e[i:i+2],16)*k) for i in (0,2,4))
        box(0,y,640,1,hue)
oval(390,43,70,70,"#ffda9c")
for i in range(130):
    x,y=rng.randrange(640),rng.randrange(12,144)
    if abs(x-425)<40 and y<105:continue
    if y<60 and i%3==0:
        box(x,y,1,1,"#cfabc4")
    else:
        box(x,y,rng.randrange(4,33),1,rng.choice(["#b47d94","#b88197","#936b8a"]) if y>70 else "#615775")
for x,y,w in [(18,40,64),(97,77,42),(242,27,70),(506,56,75),(353,91,39),(609,31,55)]:
    col="#786581" if y<65 else "#ad7d92"
    for j in range(7):
        off=rng.randrange(w-6)
        box(x+off,y-rng.randrange(8),rng.randrange(6,23),4,col)
    box(x,y,w,3,col)
for x,y in [(225,74),(236,70),(246,73),(493,26),(500,24)]:
    line([(x-3,y-1),(x,y+1),(x+3,y-1)],"#48405b")
# Distant neighborhood roof tanks, aerials and hillside silhouettes.
for x in range(-4,646,7):
    y=int(148+8*sin(x/48)+rng.randrange(-6,7))
    box(x,y,rng.randrange(7,19),164-y,"#a47991")
for x in range(-1,650,17):
    y=rng.randrange(108,148)
    box(x,y,16,165-y,"#80667e")
    box(x-1,y,18,2,"#8f7088")
    if x%3==0:
        box(x+5,y-6,7,6,"#80667e")
        box(x+6,y-7,5,1,"#80667e")
    for xx in range(x+2,x+16,5):
        for yy in range(y+4,156,7):
            if rng.random()<.5:box(xx,yy,2,2,"#c38e91")
# A stepped cupola rises over the old academic block.
for x in [62,454]:
    box(x,111,62,65,"#584962")
    box(x-3,110,68,4,"#b28891")
    box(x+3,105,55,5,"#735b74")
    box(x+9,96,44,9,"#665670")
    poly([(x+6,96),(x+30,83),(x+56,96)],"#554b67")
    box(x+29,74,2,10,"#50475e")
    poly([(x+31,74),(x+41,76),(x+31,79)],"#dd947f")
    for k in (5,19,33,47):
        box(x+k,119,8,15,"#3c3953")
        box(x+k+2,121,4,10,"#ca9193")
        box(x+k+2,126,4,1,"#665672")
    oval(x+25,97,12,12,"#42415b")
    oval(x+27,99,8,8,"#f6c49c")
    line([(x+30,100),(x+30,103),(x+32,104)],"#5b4a5c")
# Main facade: continuous brick cornice, parapet, and arched galleries.
box(0,150,640,120,"#5c495e")
for x in range(0,641,10):
    box(x,141,3,9,"#685469")
box(0,138,640,3,"#a48288")
box(0,149,640,3,"#c2918c")
box(0,152,640,5,"#413b54")
box(0,157,640,2,"#977186")
box(0,159,640,6,"#69546a")
for x in range(0,640,8): box(x,159,3,3,"#9f7784")
for i in range(8):
    x=80*i
    box(x+2,166,76,87,"#725969")
    for j in range(110):
        px,py=x+rng.randrange(3,76),rng.randrange(167,249)
        box(px,py,rng.randrange(1,5),1,rng.choice(["#795e6d","#684f63","#8c6977"]))
    for n,col in [(0,"#b08485"),(2,"#996f79"),(4,"#473d56"),(6,"#37394d")]:
        oval(x+6+n,170+n,68-2*n,62-2*n,col)
        box(x+6+n,198,68-2*n,55,col)
    # Inside rooms: glowing multi-pane windows with ceiling shadows.
    box(x+15,198,50,51,"#494358")
    box(x+16,201,48,2,"#645169")
    for px in (x+19,x+34,x+49):
        box(px,206,12,28,"#272e43")
        box(px+1,207,10,25,"#eeb586" if i%3!=1 else "#a9889a")
        box(px+1,207,10,5,"#c78675" if i%3!=1 else "#83748b")
        box(px+1,221,10,2,"#605264")
        box(px+5,207,1,25,"#886776")
    box(x+14,237,52,3,"#302e44")
    box(x+16,240,50,8,"#535066")
    box(x+5,201,6,49,"#997780")
    box(x+62,198,6,53,"#41384b")
    box(x+1,197,14,3,"#cf998b")
    box(x+1,200,13,2,"#725568")
    box(x+1,251,14,3,"#a97d7f")
    # Tapered lamps on masonry.
    box(x+3,182,5,2,"#302c40")
    box(x+4,184,3,4,"#ffd397")
    box(x+4,188,3,1,"#302c40")
box(0,254,640,5,"#534657")
box(0,259,640,2,"#be8a80")
box(0,261,640,4,"#705665")
box(0,265,640,2,"#b48580")
# Distinct campus props.
for x in [39,366]:
    box(x,243,37,3,"#382e43");box(x+1,242,35,1,"#bb8272")
    box(x,237,37,4,"#815a61");box(x,237,37,1,"#c08272")
    for dx in (3,31):
        box(x+dx,240,2,14,"#342e44")
for x in [94,569]:
    box(x,216,33,22,"#2f3047");box(x+1,217,31,20,"#ae7e6f");box(x+3,219,27,16,"#694857")
    for dx,dy,c in [(4,221,"#f6cea0"),(12,222,"#c3c9ae"),(20,220,"#cd9b8e")]:
        box(x+dx,dy,5,8,c);box(x+dx+1,dy+3,3,1,"#997a78")
box(247,154,94,16,"#332f47");box(248,155,92,14,"#ad8182");box(250,157,88,10,"#46394e")
tiny(258,157,"ACADEMIC BLOCK","#ffe0aa")
# Trees at courtyard edges with trunk pixels, rounded strata and scattered leaf glints.
def tree(x,y,scale):
    def point(px,py):return (round(x+px*scale),round(y+py*scale))
    poly([point(-4,0),point(-1,-39),point(-17,-55),point(-14,-57),point(0,-47),point(8,-69),point(12,-68),point(3,-42),point(5,0)],"#333449")
    for a,b,w,h in [(-31,-84,45,27),(-17,-98,43,35),(2,-89,37,30),(-44,-72,45,26),(-22,-79,48,31),(4,-70,41,22)]:
        xx,yy=point(a,b);ww,hh=round(w*scale),round(h*scale)
        oval(xx,yy,ww,hh,"#323b4d")
        oval(xx+2,yy,ww-3,hh-4,"#3f4a54")
        for j in range(int(27*scale)):
            px,py=rng.random(),rng.random()
            if ((px-.5)*2)**2+((py-.5)*2)**2<.78:
                box(xx+int(px*ww),yy+int(py*hh),rng.choice([2,3,5]),1,rng.choice(["#60615f","#53615e","#3a4751"]))
tree(6,268,1.22);tree(632,268,.96)
for x in [166,524]:
    box(x,255,10,12,"#734b57");box(x-2,254,14,3,"#b87b6e")
    for dx,h in [(-6,12),(-1,15),(2,19),(6,14),(10,10)]:
        poly([(x+4,255),(x+dx,253-h),(x+dx+3,248)],"#455352")
# Wires and insulators.
for base in (31,34):
    pts=[(x,round(base+19*sin(x*3.14159/317))) for x in range(0,641,4)]
    line(pts,"#504456")
for x in (0,317,638):
    box(x,19,2,15,"#514455");box(x-2,24,7,2,"#514455")
# Promenade pavers, exposed retaining wall in foreground.
box(0,267,640,6,"#b18c86")
box(0,273,640,2,"#f0b58d");box(0,275,640,3,"#7c606e")
box(0,278,640,42,"#37364a")
for y in range(279,321,9):
    box(0,y,640,1,"#605064")
    for x in range(-21+(y%2)*11,641,23):
        box(x,y+1,1,8,"#514556")
for i in range(500):
    x,y=rng.randrange(640),rng.randrange(280,320)
    box(x,y,rng.randrange(1,5),1,rng.choice(["#413b50","#3c374a","#514354"]))
for x in range(0,641,25):line([(x+3,267),(x,272)],"#806975")
for x in (85,225,472,590):
    box(x,282,16,9,"#222a3c")
    for dx in range(2,15,3):box(x+dx,284,1,5,"#5a4d5e")
im.save(OUT/"campus.png",optimize=True)
campus = im.copy()
for filename, title, tint in [
    ("canteen", "CANTEEN LANE", (1.09, 0.94, 0.79)),
    ("office", "PRINCIPAL'S WING", (0.73, 0.83, 1.13)),
]:
    im = campus.copy()
    d = ImageDraw.Draw(im)
    box(250,155,88,12,"#392d41")
    tiny(257,157,title,"#ffe0aa")
    channels = [channel.point(lambda v, scale=k: min(255, int(v*scale)))
                for channel, k in zip(im.split(), tint)]
    Image.merge("RGB", channels).save(OUT/(filename+".png"),optimize=True)


def sheet(name,w,h,count,draw):
    global im,d
    atlas=Image.new("RGBA",(w*count,h))
    for frame in range(count):
        im=Image.new("RGBA",(w,h));d=ImageDraw.Draw(im)
        draw(frame)
        atlas.paste(im,(w*frame,0))
    atlas.save(OUT/(name+".png"),optimize=True)

def student(f):
    bob=int(f==2)
    def r(x,y,w,h,c):box(x,y+bob,w,h,c)
    # Broad black hair, warm brown face, collegiate cream shirt and blue ID.
    r(7,1,10,3,"#171d2e");r(5,3,14,5,"#172234");r(5,8,4,3,"#1d2738")
    r(7,2,7,1,"#394253");r(9,5,8,7,"#af654b");r(10,6,8,5,"#edab75")
    r(8,6,3,2,"#24293b");r(15,7,2,2,"#202334");r(17,9,2,1,"#f1b17d")
    r(10,11,5,3,"#b47252");r(6,13,11,10,"#273248");r(8,13,8,9,"#e9dbb5")
    r(9,13,2,3,"#fff0c5");r(13,13,2,2,"#fff0c5");r(11,15,2,4,"#307b84")
    r(11,19,3,2,"#fff2bd");r(3,13,4,10,"#1f2d3d");r(3,15,3,6,"#468e84")
    r(6,13,2,9,"#586c69");r(14,14,4,4,"#d0bf9d");r(16+(f==1),18,3,4,"#df9a6f")
    r(7,22,9,4,"#27394d");r(8,22,7,1,"#7e7476")
    spread=[0,3,1,-2][f]
    for xx,offset in [(8,-spread),(12,spread)]:
        r(xx,25,4,3,"#31465c");r(xx+offset,27,4,3,"#283649")
        r(xx+offset,29,5,2,"#e9ddbb");r(xx+offset,31-bob,5,1,"#293147")
sheet("student",24,32,4,student)
def ghost(f):
    p=[(2,29),(5,22),(6,12),(9,6),(14,3),(22,4),(27,8),(28,16),(26,22),(30,27),(24,25),(23,30),(18,27),(14,31),(10,27)]
    poly(p,"#6658a9");poly([(5,26),(8,21),(8,13),(11,7),(16,5),(22,6),(25,10),(26,17),(23,21),(25,25),(21,23),(20,27),(16,25),(13,28),(10,24)],"#ab91ed")
    poly([(8,22),(10,13),(13,8),(20,7),(22,9),(16,10),(14,14),(13,19)],"#e6c3ff")
    for x in (13,20):
        box(x,13+f,4,4,"#362e59");box(x,15+f,2,1,"#ff9cb7")
    box(17,20,3,2,"#544572");box(f,18,3,1,"#d79aff")
sheet("ghost",32,32,2,ghost)
def paper(f):
    poly([(2,6+f),(9,8),(16,3),(22,6),(17,20),(9,17),(1,19)],"#574d67")
    poly([(2,5+f),(9,7),(16,2),(22,5),(17,18),(9,15),(1,17)],"#f4d9a9")
    line([(9,8),(8,14)],"#bd9c88")
    line([(12,8),(16,6),(15,8)],"#a1445d");line([(4,10),(7,11)],"#574056")
    box(10,12,4,1,"#a1445d")
sheet("paper",24,24,2,paper)
def samosa(f):
    poly([(2,17),(8,5),(13,2),(21,16),(18,19),(5,19)],"#754c46")
    poly([(3,16),(9,5),(12,4),(19,16),(16,17),(6,17)],"#edac56")
    line([(5,14),(11,5),(13,8)],"#ffdf7b")
    for x,y in [(8,14),(15,10),(12,8),(16,15)]:box(x,y,2,1,"#c78048")
    box(8,12,2,2,"#3f3542");box(14,12,2,2,"#3f3542")
    for x in (7,15):
        box(x,19,2,3,"#69494b");box(x+(f if x==7 else -f),21,4,1,"#503d49")
sheet("samosa",24,24,2,samosa)
def bell(f):
    oval(12,2,8,8,"#6e4a55");oval(14,4,4,4,"#e2af72")
    poly([(3,25),(6,21),(8,12),(12,8),(20,8),(24,12),(26,20),(29,25),(26,27),(5,27)],"#76545d")
    poly([(5,24),(9,20),(10,13),(14,9),(19,9),(22,13),(24,21),(27,24)],"#e3a656")
    line([(10,20),(12,14),(15,11)],"#ffe296",2)
    box(5,24,22,2,"#f7cb7f");box(12+f*2,27,6,3,"#bc814e")
sheet("bell",32,32,2,bell)
