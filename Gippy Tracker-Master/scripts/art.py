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
    image=Image.new("RGBA",(112,144))
    d=ImageDraw.Draw(image)
    edge="#302022"
    skin="#e9a777"
    light="#ffd0a0"
    dark="#ae6b55"
    coat="#227063"
    teal="#439c84"
    hair="#643029"
    copper="#a74e31"
    gold="#e6ad59"
    bob=-1 if pose in (1,4,7) else 0
    closed=pose in (2,9)
    def poly(points,fill,outline=edge):
        d.polygon(points,fill=fill,outline=outline)
    def line(points,fill,width=1):
        d.line(points,fill=fill,width=width)
    d.ellipse((17,128,96,141),fill="#19171aba")
    poly([(35,95),(77,95),(83,122),(73,131),(64,130),(60,113),(53,113),(50,130),(39,132),(29,124)],"#383341")
    poly([(33,124),(50,124),(50,131),(30,132),(27,129)],"#4a302c")
    poly([(65,123),(79,124),(85,129),(82,132),(63,131)],"#4a302c")
    poly([(46,67),(65,67),(69,75),(77,79),(81,103),(75,113),(35,112),(30,104),(34,79),(44,75)],coat)
    poly([(36,82),(42,78),(45,91),(40,104),(34,102)],teal)
    poly([(64,76),(72,80),(76,99),(70,106),(67,89)],"#1e514d")
    poly([(43,78),(49,82),(63,81),(68,77),(68,94),(76,106),(72,115),(40,115),(36,109),(45,94)],"#88573c")
    poly([(47,86),(64,86),(68,99),(71,106),(42,106),(46,98)],"#b7784d")
    d.rectangle((47,99,59,106),fill="#8e593d",outline="#d4955e")
    d.rectangle((46,81,49,84),fill=gold)
    d.rectangle((64,81,67,84),fill=gold)
    # Arms are anchored at the same shoulders for the whole sheet.
    hands={3:((25,102),(91,55)),4:((41,104),(70,102)),5:((39,106),(72,108)),
           6:((32,106),(83,105)),7:((39,106),(64,107)),8:((23,77),(92,76)),
           9:((42,99),(67,98)),10:((27,101),(88,89)),11:((38,105),(76,100))}
    for shoulder,end in zip(((36,81),(75,81)),hands.get(pose,((26,105),(83,105)))):
        elbow=((shoulder[0]+end[0])//2 + (-5 if shoulder[0]<56 else 5),(shoulder[1]+end[1])//2+3)
        line([shoulder,elbow,end],edge,12)
        line([shoulder,elbow,end],coat,9)
        line([(elbow[0],elbow[1]-2),end],teal,4)
        x,y=end
        d.ellipse((x-4,y-4,x+4,y+4),fill=skin,outline=edge)
        d.point((x-1,y-2),fill=light)
    if pose in (4,6,11):
        poly([(37,99),(50,100),(56,104),(64,100),(76,98),(74,110),(56,114),(39,110)],"#d9ba85")
        line([(56,104),(56,112)],"#947350")
        for y in (105,108):
            line([(41,y),(51,y+1)],"#9a7952")
            line([(60,y+2),(71,y)],"#9a7952")
    if pose==7:
        d.rounded_rectangle((35,103,76,117),radius=2,fill="#293d3c",outline=gold)
        for x in range(39,74,5):
            d.rectangle((x,109,x+2,113),fill=("#73c6a8" if x%3 else "#f1bd75"))
    def head(points,fill,outline=edge):
        poly([(x,y+bob) for x,y in points],fill,outline)
    head([(29,32),(34,19),(49,13),(68,15),(80,25),(84,40),(80,62),(76,77),(63,68),(45,70),(34,77),(27,60)],hair)
    head([(47,62),(65,62),(65,77),(57,82),(46,76)],dark)
    head([(37,31),(47,23),(67,23),(77,34),(77,52),(70,66),(62,72),(53,72),(43,67),(36,56)],skin)
    head([(43,39),(50,33),(67,31),(75,37),(74,54),(67,64),(60,67),(48,63),(42,54)],light,None)
    head([(32,38),(32,27),(40,18),(53,15),(67,16),(78,24),(81,36),(73,34),(63,29),(54,33),(46,40),(39,47),(36,60)],copper)
    head([(35,27),(46,20),(60,19),(66,21),(50,25),(41,33),(35,37)],"#c77344",None)
    head([(70,28),(78,28),(83,38),(80,61),(77,68),(74,58),(77,45)],hair)
    for x in (42,69):
        d.ellipse((x-4,23+bob,x+5,31+bob),fill="#423029",outline=gold,width=2)
        d.point((x+1,26+bob),fill="#82ceb2")
    line([(46,43+bob),(50,42+bob),(54,43+bob)],hair)
    line([(63,43+bob),(67,42+bob),(70,43+bob)],hair)
    for x in (47,64):
        if closed:
            line([(x,48+bob),(x+2,49+bob),(x+5,48+bob)],edge)
        else:
            d.rectangle((x,47+bob,x+5,50+bob),fill="#fbefd7")
            d.rectangle((x+2,47+bob,x+4,51+bob),fill="#213c39")
            d.point((x+2,47+bob),fill="#eafef1")
    d.point((58,54+bob),fill=dark)
    if not closed:
        line([(54,59+bob),(57,60+bob),(60,60+bob),(63,58+bob)],"#923f3a")
    d.line((42,53+bob,45,53+bob),fill="#db8a70")
    d.line((69,53+bob,72,53+bob),fill="#db8a70")
    return image


workshop()
cover()
sheet=Image.new("RGBA",(112*6,144*2))
for i in range(12):
    sheet.paste(sprite(i),(i%6*112,i//6*144))
sheet.save(ROOT/"gippy.png",optimize=True)
