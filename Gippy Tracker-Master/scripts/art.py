"""Original pixel art for the workshop, the cover and Gippy's sprite sheet."""
from math import cos, sin, tau
from pathlib import Path
from random import Random
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1] / "assets"
rng = Random(842)


def stars(d, box, count):
    left, top, right, bottom = box
    for i in range(count):
        x, y = rng.randrange(left, right), rng.randrange(top, bottom)
        color = ("#c2dfcd", "#5f9b9a", "#34757d")[i % 3]
        d.point((x, y), fill=color)
        if i % 17 == 0:
            d.line((x - 1, y, x + 1, y), fill=color)
            d.line((x, y - 1, x, y + 1), fill=color)


def moon(image, center, radius, sky):
    x, y = center
    d = ImageDraw.Draw(image)
    d.ellipse((x-radius, y-radius, x+radius, y+radius), fill="#c8e6cd")
    d.ellipse((x-radius+8, y-radius-5, x+radius+4, y+radius-7), fill=sky)


def gear(d, x, y, radius, color):
    points = []
    for i in range(48):
        angle = tau * i / 48
        r = radius if i % 4 in (0, 1) else radius - 3
        points.append((round(x + r*cos(angle)), round(y + r*sin(angle))))
    d.polygon(points, fill=color, outline="#211819")
    hole = radius - 6
    d.ellipse((x-hole,y-hole,x+hole,y+hole), fill="#302325", outline="#ab774d")
    d.line((x-hole,y,x+hole,y), fill=color, width=2)
    d.line((x,y-hole,x,y+hole), fill=color, width=2)
    d.ellipse((x-2,y-2,x+2,y+2), fill="#d18d52")


def workshop():
    image = Image.new("RGB", (480,288), "#322422")
    d = ImageDraw.Draw(image)
    for x in range(0,480,23):
        d.rectangle((x,0,x+22,242), fill=rng.choice(("#332521","#392922","#3c2b23","#402d24")))
        d.line((x,0,x,252), fill="#241c1e", width=2)
        d.line((x+2,0,x+2,224), fill="#4b3328")
        for _ in range(21):
            x1,y = x+rng.randrange(4,19),rng.randrange(235)
            d.line((x1,y,x1,y+rng.randrange(4,22)),fill=rng.choice(("#493127","#342522","#503329")))
    for y in (12,196,221):
        d.rectangle((0,y,479,y+8), fill="#593828", outline="#281c1d", width=2)
        d.line((0,y+2,479,y+2), fill="#774931")
    # Arched copper window framing a moonlit lake.
    sky = "#173347"
    d.rounded_rectangle((158,25,341,209),radius=79,fill="#261b1c",outline="#78492d",width=4)
    d.rounded_rectangle((170,34,329,194),radius=69,fill=sky,outline="#a66a3c",width=4)
    inner=Image.new("RGB",(151,152),sky)
    v=ImageDraw.Draw(inner)
    stars(v,(0,0,151,105),120)
    moon(inner,(95,49),21,sky)
    v.polygon([(0,111),(24,85),(44,105),(65,80),(89,107),(114,88),(150,107),(150,152),(0,152)],fill="#24495a")
    v.polygon([(0,119),(22,93),(35,110),(50,101),(74,118),(105,96),(129,110),(150,102),(150,152),(0,152)],fill="#112939")
    v.rectangle((0,117,150,152),fill="#1b4350")
    for i in range(55):
        x,y=rng.randrange(151),rng.randrange(119,153)
        v.line((x,y,x+rng.randrange(2,17),y),fill=rng.choice(("#285663","#386b6e","#51887f")))
    mask=Image.new("L",inner.size)
    ImageDraw.Draw(mask).rounded_rectangle((0,0,150,151),radius=64,fill=255)
    image.paste(inner,(174,38),mask)
    d.line((249,39,249,190), fill="#613e2d", width=6)
    d.line((250,39,250,190), fill="#c58a52")
    d.line((176,111,325,111), fill="#704b37", width=5)
    d.rectangle((163,179,334,189),fill="#835136",outline="#3b2622",width=2)
    # Shelves, binders and copper mechanisms.
    for y in (88,144):
        d.rectangle((344,y,469,y+7),fill="#825139",outline="#2b1d1d")
        for x in range(351,462,10):
            h=rng.randrange(12,26)
            c=rng.choice(("#71534a","#746137","#3c5b56","#a06544","#62444b"))
            d.rectangle((x,y-h,x+6,y-1),fill=c,outline="#312321")
            d.line((x+1,y-5,x+5,y-5),fill="#a78157")
    for x,y,r in [(76,56,22),(112,78,17),(62,101,14),(382,177,19),(421,168,13),(445,191,17)]:
        gear(d,x,y,r,"#9c6748")
    # Desk, lamps and instruments.
    d.polygon([(0,231),(480,231),(480,288),(0,288)],fill="#553629")
    d.polygon([(0,222),(480,222),(480,241),(0,241)],fill="#8d5a3b",outline="#302020")
    d.line((0,226,479,226),fill="#c4925a",width=2)
    d.line((0,241,479,241),fill="#332120",width=3)
    for _ in range(135):
        x,y=rng.randrange(480),rng.randrange(245,288)
        d.line((x,y,x+rng.randrange(6,31),y),fill=rng.choice(("#63432f","#743f2b","#472d25")))
    for x in (122,360):
        d.line((x,219,x,160),fill="#a56d43",width=3)
        d.line((x,161,x+19,148),fill="#a56d43",width=3)
        d.polygon([(x+13,150),(x+26,148),(x+35,164),(x+8,164)],fill="#9b6947",outline="#2f2021")
        d.line((x+10,164,x+32,164),fill="#ffe093",width=2)
        d.ellipse((x-8,218,x+8,221),fill="#b68350")
        glow=Image.new("RGBA",image.size)
        g=ImageDraw.Draw(glow)
        for r in range(60,0,-1):
            g.ellipse((x+20-r,164-r,x+20+r,164+r),fill=(255,159,65,round((1-r/60)**2*103)))
        image.paste(glow,(0,0),glow)
    d=ImageDraw.Draw(image)
    d.polygon([(30,217),(102,206),(125,218),(44,227)],fill="#cda578",outline="#422c26")
    for k in range(4):
        d.line((47,218+k,100,210+k),fill="#89694e")
    d.rectangle((376,203,459,222),fill="#2e2926",outline="#b48256")
    for x in range(380,457,5):
        d.rectangle((x,210,x+3,218),fill="#d0ad79")
        if x % 3:
            d.rectangle((x+2,209,x+4,214),fill="#3f3028")
    for x in (385,407,429,449):
        d.ellipse((x,205,x+2,207),fill="#88d9b2")
    image.save(ROOT/"workshop.png",optimize=True)


def cover():
    image=Image.new("RGB",(156,128),"#112b3c")
    d=ImageDraw.Draw(image)
    stars(d,(0,0,156,79),115)
    moon(image,(80,37),26,"#112b3c")
    d.polygon([(0,77),(17,59),(44,81),(67,69),(86,81),(113,78),(141,57),(156,72),(156,94),(0,94)],fill="#285059")
    d.rectangle((0,87,156,128),fill="#1f3b49")
    for y in range(90,125,3):
        for _ in range(10):
            x=rng.randrange(156)
            d.line((x,y,x+rng.randrange(3,19),y),fill=rng.choice(("#214953","#437477","#72a096")))
        w=(y-85)//2
        d.line((80-w,y,81+w,y),fill="#a7cdb3")
    image.save(ROOT/"cover.png",optimize=True)


def sprite(pose):
    image = Image.new("RGBA", (112, 144))
    d = ImageDraw.Draw(image)
    ink = "#171923"
    navy = "#292b3c"
    blue = "#535b84"
    denim = "#343544"
    fold = "#484c5e"
    cream = "#eee6d4"
    silver = "#a5a3a5"
    skin = "#efc09b"
    shade = "#b78270"
    highlight = "#ffe0b5"
    bob = -1 if pose in (1, 4, 7) else 0
    closed = pose in (2, 9)

    def poly(points, fill, outline=ink):
        d.polygon(points, fill=fill, outline=outline)

    def line(points, fill, width=1):
        d.line(points, fill=fill, width=width)

    d.ellipse((27, 129, 86, 139), fill="#16171bb8")
    # Chunky lace-up boots, with soles and ankles anchored across all frames.
    poly([(41, 114), (53, 114), (53, 126), (52, 132), (37, 132),
          (34, 129), (37, 123)], "#252a43")
    poly([(61, 114), (71, 114), (73, 121), (79, 124), (82, 130),
          (79, 133), (62, 132), (58, 127)], "#292e47")
    poly([(35, 128), (40, 125), (51, 127), (51, 130), (37, 131)], cream)
    poly([(61, 127), (67, 125), (78, 126), (81, 130), (65, 131)], cream)
    for x, y in ((43, 118), (65, 118)):
        line([(x-3, y), (x-3, y+6), (x-5, y+8)], "#ddd1ba", 2)
        line([(x+4, y), (x+5, y+7)], silver, 2)
        for offset in (1, 3, 5):
            line([(x-1, y+offset), (x+3, y+offset+1)], "#a0a9c9")
    # High-waisted cargo trousers, ivory stripe and stitched pockets.
    poly([(40, 63), (66, 62), (72, 70), (73, 88), (68, 103),
          (71, 116), (65, 120), (59, 116), (57, 104), (57, 87),
          (53, 96), (50, 105), (53, 116), (48, 121), (40, 117),
          (39, 105), (41, 94), (37, 79)], denim)
    poly([(58, 72), (65, 71), (70, 78), (70, 90), (65, 103),
          (68, 114), (64, 116), (60, 111), (59, 99)], "#282b3a", None)
    poly([(43, 74), (50, 75), (54, 84), (47, 98), (45, 108),
          (48, 117), (44, 116), (41, 105), (44, 92)], fold, None)
    line([(44, 91), (44, 96), (41, 104), (42, 111)], "#c3b4a6", 2)
    poly([(38, 76), (48, 75), (49, 89), (45, 93), (37, 91)], "#252936")
    poly([(37, 76), (48, 75), (49, 79), (38, 82)], fold)
    d.rectangle((39, 82, 41, 90), fill="#606c93")
    d.point((44, 79), fill=cream)
    poly([(68, 81), (73, 81), (74, 92), (69, 94)], "#32394e")
    d.rectangle((69, 84, 71, 86), fill=blue)
    line([(44, 114), (50, 116)], "#72788c")
    line([(62, 111), (67, 115)], "#606987")
    # Fitted cream top, cropped jacket and blue lining.
    poly([(41, 35), (47, 30), (64, 30), (70, 35), (71, 53),
          (66, 61), (67, 68), (41, 68), (43, 61), (39, 51)], navy)
    poly([(51, 32), (59, 32), (62, 36), (65, 46), (65, 61),
          (59, 64), (46, 63), (48, 55), (47, 46)], cream)
    line([(49, 53), (63, 53)], "#b5a89b")
    line([(48, 60), (63, 59)], "#c2b6a5")
    poly([(39, 39), (48, 34), (51, 39), (47, 47), (46, 59),
          (40, 61), (38, 52)], "#30303b")
    poly([(64, 34), (69, 35), (73, 43), (69, 55), (68, 62),
          (64, 59), (65, 47)], "#333647")
    line([(68, 41), (69, 47), (66, 58)], "#65769f", 2)
    line([(42, 39), (46, 38), (46, 43), (42, 44)], "#777b92")
    d.rectangle((44, 40, 46, 41), fill=cream)
    d.rectangle((43, 44, 46, 45), fill=cream)
    line([(41, 65), (65, 65)], ink, 3)
    d.rectangle((52, 64, 57, 66), outline=silver)
    line([(51, 38), (56, 43), (61, 39)], "#847b76")
    d.ellipse((55, 42, 58, 45), outline="#615d65", fill="#c7c0ac")

    # Hands move from fixed shoulders. Long sleeves end in folded ivory cuffs.
    hands = {0: ((56, 66), (62, 68)), 1: ((55, 65), (62, 67)),
             2: ((56, 66), (62, 68)), 3: ((52, 65), (83, 31)),
             4: ((47, 60), (68, 59)), 5: ((51, 67), (71, 64)),
             6: ((46, 63), (69, 62)), 7: ((47, 63), (68, 61)),
             8: ((32, 39), (82, 39)), 9: ((52, 64), (59, 65)),
             10: ((47, 62), (73, 55)), 11: ((46, 63), (70, 60))}
    for side, (sx, sy), hand in zip((-1, 1), ((42, 40), (68, 40)), hands[pose]):
        x, y = hand
        elbow = ((sx+x)//2 + side*5, 52 if y > 52 else 47)
        cuff = (round(elbow[0]*.64+x*.36), round(elbow[1]*.64+y*.36))
        d.ellipse((sx-5, sy-4, sx+5, sy+5), fill=navy, outline=ink)
        line([(sx, sy), elbow, cuff], ink, 9)
        line([(sx, sy), elbow, cuff], navy, 7)
        line([(sx+side*2, sy-1), (elbow[0]+side*2, elbow[1])], blue)
        if side < 0:
            poly([(39, 42), (42, 45), (39, 48), (36, 45)], navy, silver)
        line([cuff, (x,y)], ink, 6)
        line([cuff, (x,y)], shade, 4)
        line([cuff, (x-1,y-1)], skin, 2)
        d.ellipse((cuff[0]-3,cuff[1]-2,cuff[0]+3,cuff[1]+2), fill=cream, outline=silver)
        if side < 0:
            d.ellipse((x-4,y-5,x+2,y+1), fill=navy, outline=ink)
            d.point((x-1,y-2), fill=silver)
        d.ellipse((x-2,y-2,x+2,y+3), fill=skin, outline=shade)
        d.point((x-1,y), fill=highlight)
    if pose in (4, 6, 11):
        poly([(47, 56), (55, 57), (58, 59), (62, 57), (70, 55),
              (69, 64), (58, 68), (48, 65)], "#d9ba85")
        line([(58, 59), (58, 66)], "#8b7057")
        line([(49, 60), (55, 62)], "#927557")
        line([(61, 61), (67, 59)], "#927557")
    if pose == 7:
        d.rounded_rectangle((44, 60, 71, 69), radius=2, fill="#263b46", outline=silver)
        for x in range(48,69,4):
            d.rectangle((x, 63, x+1, 66), fill="#86d4b9")

    # Black, shoulder-length hair with indigo strands and a swept fringe.
    def face(points, fill, outline=ink):
        poly([(x, y+bob) for x, y in points], fill, outline)

    face([(42, 15), (47, 11), (59, 9), (68, 12), (73, 18), (73, 26),
          (69, 30), (73, 36), (70, 42), (62, 39), (57, 35), (49, 40),
          (42, 38), (38, 32), (41, 27), (38, 22)], navy)
    face([(53, 29), (62, 29), (61, 35), (58, 38), (52, 34)], shade)
    face([(49, 17), (56, 13), (64, 14), (69, 20), (68, 27),
          (65, 33), (60, 35), (53, 32), (49, 28), (46, 23)], skin)
    face([(52, 19), (58, 16), (64, 16), (67, 22), (65, 29),
          (61, 32), (55, 30), (52, 27)], highlight, None)
    face([(42, 17), (47, 12), (57, 9), (64, 11), (62, 14), (57, 16),
          (54, 22), (49, 26), (46, 31), (44, 38), (41, 34), (43, 27)], "#33323d")
    face([(60, 11), (67, 12), (72, 17), (71, 26), (69, 25),
          (67, 19), (63, 16)], "#3e3e4c")
    for strand, color in (
        ([(44, 18), (49, 13), (57, 11)], "#737080"),
        ([(46, 23), (51, 18), (58, 13)], "#5c5c70"),
        ([(43, 27), (41, 33), (45, 37)], "#636b9a"),
        ([(47, 26), (44, 31), (46, 35)], "#474e7a"),
        ([(69, 26), (68, 31), (71, 37)], "#6470a0"),
        ([(67, 31), (66, 36), (68, 39)], "#4c577e"),
        ([(65, 13), (69, 16), (70, 21)], "#777182"),
    ):
        line([(x,y+bob) for x,y in strand],color)
    for x, y in ((54, 24), (63, 22)):
        line([(x, y-2+bob), (x+3, y-2+bob)], "#52404c")
        if closed:
            line([(x,y+bob),(x+3,y+1+bob)], ink)
        else:
            d.rectangle((x,y+bob,x+3,y+1+bob), fill="#fff0df")
            d.rectangle((x+1,y+bob,x+2,y+1+bob), fill="#282d46")
    d.point((61,27+bob), fill=shade)
    if not closed:
        line([(58,30+bob),(60,31+bob),(63,29+bob)], "#9a5e59")
    return image


workshop()
cover()
sheet=Image.new("RGBA",(112*6,144*2))
for i in range(12):
    sheet.paste(sprite(i),(i%6*112,i//6*144))
sheet.save(ROOT/"gippy.png",optimize=True)
