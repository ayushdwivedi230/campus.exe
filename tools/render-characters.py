"""Render character cels at supersampled resolution for smooth silhouettes."""
from pathlib import Path
from PIL import Image, ImageDraw

ART = Path(__file__).resolve().parents[1] / "public" / "art"
INK = "#211c31"

def student(frame):
    im = Image.new("RGBA", (96, 128))
    draw = ImageDraw.Draw(im)
    bob = (0, -2, -1, 1)[frame]
    def oval(box, fill, outline=None):
        x, y, r, b = box
        draw.ellipse((x*2, y*2+bob, r*2, b*2+bob), fill=fill, outline=outline, width=3)
    def path(points, fill, width):
        draw.line([(x*2,y*2+bob) for x,y in points], fill=fill, width=width*2, joint="curve")
    def shape(points, fill, outline=INK):
        coords = [(x*2,y*2+bob) for x,y in points]
        draw.polygon(coords, fill=fill)
        draw.line(coords+[coords[0]],fill=outline,width=3,joint="curve")
    stride = (0, 6, 1, -6)[frame]
    for x, step, denim in [(20, -stride, "#30364e"), (26, stride, "#4a5672")]:
        knee = 49 - abs(step)//2
        foot = 58 - (2 if step < 0 else 0)
        path([(x,43),(x+step//2,knee),(x+step,foot)], INK, 9)
        path([(x,43),(x+step//2,knee),(x+step,foot)], denim, 6)
        oval((x+step-4,foot-1,x+step+8,foot+5),"#f0e9cd",INK)
        path([(x+step-3,foot+4),(x+step+7,foot+4)],"#aaa4a7",1)
    oval((8,26,24,46),"#388d92",INK)
    path([(9,35),(15,35)],"#86d4be",1)
    shape([(17,27),(27,26),(34,32),(31,47),(16,46),(15,36)],"#eddeb5")
    shape([(18,27),(23,33),(26,29),(30,27),(29,35),(22,35)],"#fff0cd","#b8a78d")
    path([(22,33),(24,40),(27,33)],"#237885",1)
    shape([(22,39),(27,39),(27,44),(22,44)],"#83d9e4","#376b80")
    hand = 31 - stride
    path([(30,33),(34,37),(hand,42)],INK,7)
    path([(30,33),(34,37),(hand,42)],"#e19264",5)
    path([(29,32),(32,35)],"#f6e6bb",6)
    oval((15,7,36,28),"#e49669",INK)
    oval((18,13,35,26),"#f6b984")
    oval((32,18,38,22),"#f6b984")
    oval((15,16,21,22),"#dd9168",INK)
    shape([(13,17),(12,10),(16,4),(22,2),(27,4),(34,4),(37,8),(38,13),(31,14),(28,11),(24,14),(20,13),(18,18)],"#232941")
    path([(15,10),(21,6),(27,6)],"#505676",2)
    path([(28,15),(32,14)],"#794c4a",1)
    oval((29,16,32,20),"#251f32")
    path([(29,24),(32,24)],"#8a4e50",1)
    return im.resize((48, 64), Image.Resampling.LANCZOS)

atlas = Image.new("RGBA", (192,64))
for frame in range(4):
    atlas.paste(student(frame), (frame*48, 0))
atlas.save(ART / "student.png", optimize=True)

for name in ("ghost", "paper", "samosa", "bell"):
    path = ART / (name + ".png")
    atlas = Image.open(path).convert("RGBA")
    expected_height = 32 if name in {"ghost","bell"} else 24
    if atlas.height == expected_height:
        w,h = atlas.size
        render = Image.new("RGBA",(w*2,h*2))
        for x in (0,h):
            cell = atlas.crop((x,0,x+h,h))
            render.paste(cell.resize((h*2,h*2), Image.Resampling.LANCZOS),(x*2,0))
        render.save(path,optimize=True)

