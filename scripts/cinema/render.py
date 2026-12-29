"""为语文课堂绘制分层动画。用已安装的 Pillow、NumPy 和 imageio-ffmpeg 制作视频，课堂运行时只需要 MP4。"""
import json
import random
import sys
import subprocess
from math import sin, cos, pi, exp
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor

from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
import imageio_ffmpeg

ROOT=Path(__file__).resolve().parents[2]
INFO=json.loads((ROOT/'src/lab/cinema/films.json').read_text(encoding='utf-8'))
OUTPUT=ROOT/'public/cinema'
WORK=ROOT/'.runtime/poetry-media'
W,H,FPS=1280,720,24
L=1440
SEA=418
# 天幕、地平线、远山、近墨、水面、日月、叶色
TINTS={
 'moon':[(14,31,64),(136,190,202),(52,104,134),(9,28,50),(32,84,114),(255,246,204),(58,135,139)],
 'sun':[(87,142,163),(255,219,160),(116,116,116),(34,55,62),(129,162,160),(255,247,198),(192,85,40)],
 'gold':[(91,106,133),(255,183,122),(145,98,95),(56,51,60),(204,141,110),(255,235,175),(220,106,39)],
 'jade':[(110,172,173),(250,240,206),(75,133,125),(20,58,60),(51,146,140),(255,245,183),(113,160,80)],
 'fog':[(99,116,139),(217,221,210),(97,129,137),(35,51,66),(73,125,139),(245,243,214),(151,108,73)],
 'pink':[(158,194,194),(255,235,201),(100,141,137),(45,70,74),(78,152,156),(255,246,210),(247,151,159)],
 'tea':[(175,143,104),(252,231,182),(148,119,86),(63,49,40),(130,121,98),(255,237,184),(169,67,36)]
}
# 每格指定调色和分层景物，顺序与讲解稿相同
SHOTS={
'cliff':['moon boat pine low dusk','moon rise cliff bamboo','moon wide farboat reeds'],
'tengwang':['sun pagoda maple high','gold flight islet maple','sun wide farboat reeds'],
'mountain':['fog cliffs flock wind','sun stream maple wind','gold rail maple farboat'],
'rain':['fog window candle','fog flock tree','moon rain tree window'],
'lotus':['jade lotus near','moon lotus glow','moon lotus wide reeds'],
'persuade':['jade boat high pine','sun path hill','tea carving'],
'teacher':['tea books','tea pair','tea tools'],
'hongmen':['moon fort signal','gold swords indoor','sun indoor cup'],
'peach':['pink flowers boat','jade cave','pink village flowers wide'],
'spring':['jade field hill','pink flowers field','jade reeds flowers gust'],
'moon':['moon window low','moon rise pine','moon desert wide'],
'autumn':['sun tree flock','gold village bridge','gold path hill tree'],
'river':['jade high hill','fog high pine flock','sun wide hill summit'],
'gorge':['jade cliffs rush boat','jade cliffs stream pine','fog cliffs tree mist'],
'pond':['jade bamboo river','jade fish','fog river pine'],
'tower':['fog pagoda rain rush','jade pagoda wide','sun rail islet farboat']
}
def blend(a,b,f):
    return tuple(round(x*(1-f)+y*f) for x,y in zip(a,b))
def dots(d,x,y,r,col,s=1):
    d.ellipse((x-r,y-r*s,x+r,y+r*s),fill=col)
def layer(w=L,h=H):
    return Image.new('RGBA',(w,h))
def gradient(w,h,stops):
    t=np.arange(h)
    data=np.stack([np.interp(t,[p[0] for p in stops],[p[1][k] for p in stops]) for k in range(3)],axis=-1)
    return Image.fromarray(data.astype('uint8')[:,None,:]).resize((w,h))
def pine(d,x,y,h,c,r):
    d.line((x,y,x+h*.06,y-h),c,max(1,int(h*.036)))
    for j in range(12):
        z=(j+1)/13
        size=(1-z)*h*.23
        side=1 if j%2 else -1
        a=x+h*.06*z+size*side*r.uniform(.5,1.35)
        b=y-h*z
        d.line((x+h*.06*z,b+4,a,b),c,max(1,int(h*.019)))
        for k in range(8):
            dots(d,a+r.uniform(-.55,.55)*size,b+r.uniform(-.05,.05)*h,max(1,h*r.uniform(.02,.08)),c,.45)
def terrain(im,r,horizon,mid,ink,tags):
    d=ImageDraw.Draw(im,'RGBA')
    high='high' in tags or 'summit' in tags
    for i in range(5):
        color=blend(horizon,mid,.22+i*.15)
        if i==4:
            color=blend(mid,ink,.36)
        z=SEA-26+6*i
        u=r.random()*8
        height=130-i*17
        if high:height*=1.94
        if 'wide' in tags:height*=.51
        if 'desert' in tags:height*=.27
        if 'low' in tags:height*=.76
        tops=[]
        for x in range(0,L+3,2):
            f=sin(x/127+u)*.23+sin(x/58+u*2)*.16+sin(x/36+u)*.08+sin(x/16+u)*.035+sin(x/6+u)*.02
            f+=.95-.52*exp(-((x-922)/260)**2)
            if 'cliff' in tags or 'cliffs' in tags:
                f+=exp(-((x-154)/260)**4)*(2.9 if i in (1,2) else .66)
                if 'cliffs' in tags:
                    f+=exp(-((x-1270)/240)**4)*(2.4 if i in (1,2) else .46)
            tops.append((x,round(z-height*f-r.uniform(-2,2))))
        d.polygon([*tops,(L,z),(0,z)],fill=color)
        for x,y in tops[::2]:
            h=z-y
            shade=blend(color,ink,r.uniform(.15,.6))
            w=r.randint(5,24)
            d.polygon([(x,y),(x+w,y+r.random()*14),(x-r.random()*56,y+r.random()*h)],fill=(*shade,r.randint(9,39)))
            if r.random()<.7:
                dots(d,x,y,r.uniform(.7,2.4),color)
            if i>1 and r.random()<.15:
                pine(d,x,y+4,r.uniform(4,7*i),blend(color,ink,.15),r)
        for k in range(32):
            d.rectangle((0,z-3*k,L,z-3*k+2),(*horizon,round((32-k)*2.5)))
def tower(d,x,y,s,levels,ink,light):
    def poly(points,c):
        d.polygon([(x+u*s,y+v*s) for u,v in points],c)
    def rect(a,b,c,e,color):
        d.rectangle((x+a*s,y+b*s,x+c*s,y+e*s),fill=color)
    wood=blend(ink,(158,49,29),.62)
    gold=blend(light,(208,122,61),.43)
    rect(-97,-12,97,0,ink)
    for i in range(levels):
        z=-i*64-12
        a=83-9*i
        rect(-a,z-52,a,z,wood)
        for b in range(-a+6,a-9,13):
            rect(b,z-39,b+7,z-13,gold)
            rect(b+3,z-39,b+4,z-13,wood)
            rect(b,z-31,b+7,z-29,wood)
        for k in (-1,1):
            for j in range(3):
                p=k*(a-j*7)
                rect(p-1,z-47,p+2,z,ink)
        for b in range(-a-18,a+20,10):
            rect(b,z-17,b+2,z,wood)
        rect(-a-19,z-18,a+19,z-16,ink)
        rect(-a-23,z-5,a+23,z,ink)
        for j in range(2):
            b=a+49-j*16
            t=z-42-10*j
            poly([(-b,t-17),(-b+17,t-7),(-b+46,t-10),(-a*.6,t-24),(0,t-31-13*(i==levels-1)),(a*.6,t-24),(b-46,t-10),(b-17,t-7),(b,t-17),(b-10,t-2),(b-30,t+2),(-b+30,t+2),(-b+10,t-2)],ink)
            rect(-b+25,t,b-25,t+1,gold)
        for b in (-a-24,a+24):
            rect(b-1,z-40,b+1,z-25,wood)
            dots(d,x+b*s,y+(z-25)*s,4*s,gold,1.4)
    poly([(-6,-levels*64-30),(0,-levels*64-66),(6,-levels*64-30)],ink)
    dots(d,x,y+(-levels*64-53)*s,4*s,gold)
def branches(d,x,y,side,col,ink,r,flowers,depth=6,l=135,angle=-1.96):
    a=x+side*cos(angle)*l
    b=y+sin(angle)*l
    d.line((x,y,a,b),ink,max(1,int(l*(.13 if depth>3 else .07))))
    if depth<4:
        for _ in range(24):
            px=a+r.gauss(0,l*.6)
            py=b+r.gauss(0,l*.34)
            c=blend(col,(255,236,182),r.uniform(0,.54))
            if flowers:
                rad=r.uniform(2,8)
                for j in range(5):
                    dots(d,px+cos(j*1.256)*rad*.76,py+sin(j*1.256)*rad*.76,rad*.6,c)
                dots(d,px,py,rad*.23,ink)
            else:
                dots(d,px,py,r.uniform(2,9),c,.55)
    if depth>0:
        for j in (-1,1):
            branches(d,a,b,side,col,ink,r,flowers,depth-1,l*r.uniform(.58,.89),angle+j*r.uniform(.22,.82))
def boat_sprite(ink,sun):
    im=layer(300,138)
    d=ImageDraw.Draw(im)
    d.polygon([(5,87),(42,102),(248,102),(294,78),(263,112),(216,120),(47,118)],ink)
    d.line((22,97,63,111,222,112,274,98),fill=sun,width=2)
    d.pieslice((65,36,175,151),180,360,blend(sun,ink,.5),ink,3)
    d.rectangle((65,90,176,104),fill=ink)
    for j in range(4):
        d.arc((65+j*10,36+j*2,175+j*6,150+j*3),180,360,ink,2)
    d.rectangle((184,66,187,102),ink)
    d.rectangle((175,65,195,70),ink)
    dots(d,184,82,8,(253,151,62),1.35)
    dots(d,182,81,4,sun,1.35)
    d.line((212,66,277,130),ink,width=4)
    return im
def lotus_sprite(flower,r):
    im=layer(224,230)
    d=ImageDraw.Draw(im)
    d.line((112,80,117,149,142,226),(29,83,70),width=4)
    if flower:
        for k in range(3):
            for j in range(-3,4):
                x=110+j*(19-k*4)
                y=8+abs(j)*14+k*22
                c=blend((240,122,154),(255,241,221),r.random()*.8)
                d.polygon([(110,111),(x-14,y+26),(x,y),(x+14,y+26),(112,113)],c)
                d.line((110,104,x,y+3),(255,213,206),2)
        dots(d,112,101,16,(255,194,96),.48)
    else:
        c=blend((18,65,71),(68,160,119),r.random())
        for j in range(55):
            a=j*.111
            def pt(t):
                return (110+104*cos(t),80+39*sin(t)+6*sin(t*5))
            d.polygon([(110,85),pt(a),pt(a+.122)],blend(c,(219,224,142),r.uniform(0,.14)))
            d.line((110,85,*pt(a)),blend(c,(154,200,153),.25))
        dots(d,145,88,6,(181,219,214),.52)
    return im
def setting(scene,index):
    tag=set(SHOTS[scene][index].split())
    rng=random.Random(scene+str(index))
    sky,horizon,mid,ink,water,sun,leaf=TINTS[SHOTS[scene][index].split()[0]]
    im=gradient(L,H,[(0,sky),(310,horizon),(SEA,horizon),(H,water)])
    d=ImageDraw.Draw(im,'RGBA')
    sx=905 if index!=2 else 791
    sy=165 if 'low' not in tag else 255
    if 'moon' in tag:
        for _ in range(250):
            dots(d,rng.randrange(L),rng.randrange(350),rng.uniform(.35,1.5),(*sun,rng.randrange(40,175)))
    if not {'fog','rise','indoor','tea','fish','dusk'} & tag:
        for r in range(240,55,-6):
            dots(d,sx,sy,r,(*sun,6))
        dots(d,sx,sy,58 if 'moon' in tag else 42,sun)
    for _ in range(184):
        x,y=rng.randrange(L),rng.randrange(65,335)
        dots(d,x,y,rng.randrange(24,235),(*horizon,rng.randrange(6,26)),rng.uniform(.009,.08))
    terrain(im,rng,horizon,mid,ink,tag)
    d=ImageDraw.Draw(im,'RGBA')
    if 'fort' in tag:
        for x in (365,1080):
            for k in (112,-132,0):
                u,v=x+k,366+28*(k==0)
                d.line((u-77,v-111,u-77,v),ink,5)
                d.polygon([(u-77,v-108),(u-136,v-108),(u-115,v-97),(u-136,v-85),(u-77,v-85)],(136,38,32))
                d.polygon([(u-84,v),(u,v-110),(u+84,v)],mid,ink,5)
                d.polygon([(u-50,v),(u,v-110),(u+84,v)],blend(mid,ink,.53))
                d.polygon([(u-29,v),(u,v-65),(u+16,v)],sun)
                d.line((u-92,v,u+96,v),ink,6)
    if 'pagoda' in tag or 'islet' in tag:
        x=365 if index!=2 else 1004
        scale=1.45 if scene=='tengwang' else 1.05
        if 'islet' in tag:scale=.46
        dots(d,x,SEA-7,268*scale,ink,.074)
        for _ in range(28):
            a=rng.uniform(82,213)*rng.choice((-1,1))
            pine(d,x+a*scale,SEA-7,rng.uniform(24,78)*scale,ink,rng)
        tower(d,x,SEA-21,scale,3 if scene=='tengwang' else 2,ink,sun)
    if 'village' in tag:
        for i in range(34):
            pine(d,460+rng.randrange(740),SEA-20,rng.uniform(49,118),mid,rng)
        for i in range(8):
            x,y=525+i*88,SEA-12+rng.randint(-15,4)
            d.rectangle((x-47,y-51,x+47,y),fill=blend(sun,mid,.26))
            d.polygon([(x-72,y-45),(x-40,y-75),(x+40,y-75),(x+69,y-45)],ink)
            d.rectangle((x-33,y-35,x-12,y-16),sun)
            d.rectangle((x+8,y-41,x+32,y),ink)
    reflection=im.crop((0,SEA-(H-SEA)*2,L,SEA)).transpose(Image.Transpose.FLIP_TOP_BOTTOM).resize((L,H-SEA))
    surface=gradient(L,H-SEA,[(0,blend(horizon,water,.45)),(225,water),(H-SEA,ink)])
    if {'river','path','field','hill','desert','fort'} & tag:
        surface=gradient(L,H-SEA,[(0,blend(horizon,leaf,.42)),(210,blend(ink,leaf,.48)),(H-SEA,ink)])
        dd=ImageDraw.Draw(surface)
        for i in range(14):
            dots(dd,rng.randrange(L),100+i*14,920,blend(mid,ink,i/15),.09)
        if 'river' in tag or 'path' in tag:
            for i in range(302):
                x=737+sin(i/54)*127
                size=8+i**1.3*.11
                dd.line((x-size,i,x+size,i),water if 'river' in tag else horizon)
        im.paste(surface,(0,SEA))
        if 'fort' in tag:
            d.polygon([(0,364),(460,364),(650,399),(940,364),(L,364),(L,H),(0,H)],ink)
            for j in range(38):
                dots(d,rng.randrange(L),rng.randrange(403,535),rng.uniform(8,99),(*mid,61),.018)
    else:
        im.paste(Image.blend(reflection.filter(ImageFilter.GaussianBlur(3)),surface,.68),(0,SEA))
    d=ImageDraw.Draw(im,'RGBA')
    if 'bridge' in tag:
        d.arc((195,341,657,550),180,360,ink,26)
        d.arc((185,309,667,550),180,360,ink,6)
        for i in range(17):
            a=pi*i/16
            x,y=426-233*cos(a),430-113*sin(a)
            d.line((x,y-10,x,y+34),ink,5)
    if 'fish' in tag:
        im=gradient(L,H,[(0,(38,102,108)),(400,(116,185,158)),(H,(30,94,99))])
        d=ImageDraw.Draw(im,'RGBA')
        for _ in range(400):
            x,y=rng.randrange(L),rng.randrange(H)
            dots(d,x,y,rng.uniform(15,89),(*blend(mid,horizon,rng.random()),78),.5)
    # 纸张的颗粒固定在景物上，保持镜头平移时的连贯性。
    noise=np.random.default_rng(sum(map(ord,scene))+index).normal(0,2.2,(H,L,1))
    im=Image.fromarray(np.clip(np.asarray(im)+noise,0,255).astype('uint8'))
    fg=layer()
    a=ImageDraw.Draw(fg)
    if 'pine' in tag or 'cliffs' in tag or 'bamboo' in tag:
        for i in range(10):
            x=rng.choice((rng.randint(0,288),rng.randint(1190,L)))
            h=rng.randint(100,380)
            if 'bamboo' in tag:
                h=rng.randrange(550,900)
                for y in range(H,0,-86):
                    a.line((x,y,x+2,y-83),ink,13)
                    for b in range(7):
                        end=x+rng.uniform(-93,93)
                        a.polygon([(x,y),(end,y-43),(x+(end-x)*.55,y-32)],ink)
            else:
                pine(a,x,680,h,ink,rng)
    if 'maple' in tag or 'flowers' in tag or 'tree' in tag:
        branches(a,1476,476,1,leaf,ink,rng,'flowers' in tag,6,162,-2.28)
        if 'flowers' in tag:
            branches(a,-45,507,-1,leaf,ink,rng,True,6,144,-2.12)
    if 'reeds' in tag or 'field' in tag or 'path' in tag:
        for j in range(610):
            x=rng.randrange(L)
            y=rng.randint(611,790)
            h=rng.uniform(34,153)
            c=blend(ink,leaf,rng.random()*.72)
            a.polygon([(x,y),(x-h*.15,y-h),(x+5,y)],c)
            if 'field' in tag:
                dots(a,x-h*.15,y-h,rng.uniform(2,7),blend(sun,leaf,rng.random()))
    if 'cave' in tag:
        for side in (0,L):
            for k in range(17):
                radius=580+k*3
                dots(a,side+80*sin(k),k*50,radius,blend(mid,ink,.64+k*.019),.46)
        a.rectangle((0,0,L,170),ink)
        a.rectangle((0,508,L,H),ink)
    if 'window' in tag or 'rail' in tag or 'indoor' in tag or 'tea' in tag:
        for x in [172,1240]:
            for dx in [0,31,58]:
                a.rectangle((x+dx,0,x+dx+11,H),ink)
            for y in range(0,H,60):a.line((x,y,x+60,y),ink,8)
        a.rectangle((0,506,L,541),ink)
        for x in range(0,L,63):a.rectangle((x,538,x+12,H),ink)
    if 'tea' in tag or 'indoor' in tag or 'candle' in tag:
        a.rectangle((0,435,L,H),blend(ink,(119,60,38),.53))
        for j in range(50):
            dots(a,rng.randrange(L),rng.randrange(440,H),112,ink,.012)
        a.rectangle((324,309,362,440),(166,60,40))
        a.rectangle((309,427,379,446),ink)
        a.line((343,315,343,289),ink,4)
    if 'cup' in tag or 'swords' in tag:
        for x in [540,962]:
            a.polygon([(x-77,380),(x-42,385),(x+84,372),(x+46,393),(x+22,432),(x+36,482),(x,449),(x-39,485),(x-21,431)],(42,72,65))
            a.line((x-52,382,x+65,376),sun,4)
        if 'cup' in tag:
            a.rounded_rectangle((664,406,835,472),6,(126,37,32),sun,3)
            a.line((750,405,750,472),sun,9)
    if 'tea' in tag:
        for x,y in [(720,442)]+([(1003,442)] if 'pair' in tag else []):
            if 'carving' in tag:
                a.rounded_rectangle((462,248,1006,470),18,mid,ink,7)
                continue
            for j in range(4 if x==720 else 2):
                q=y-j*31
                a.rounded_rectangle((x-119+j*5,q-30,x+119+j*5,q),7,(47,76,87),ink,3)
                a.rectangle((x-86+j*5,q-23,x+118+j*5,q-7),sun)
            if 'tools' in tag:
                a.rectangle((920,322,1002,451),mid,ink,4)
                for j in range(6):
                    xx=900+j*29
                    a.line((961,322,xx,192+int(26*sin(j))),ink,9)
    return im,fg,tag,ink,sun,leaf,sx,sy

def make_text(scene,index):
    film=INFO[scene]
    shot=film['shots'][index]
    paper=(255,247,220)
    im=layer(W,H)
    d=ImageDraw.Draw(im)
    for y in range(188):
        d.line((0,y,W,y),(6,22,32,round(154*(1-y/188)**2)))
    for i in range(250):
        d.line((0,H-i,W,H-i),(4,16,24,round(222*(1-(i/250)**2.3)**2)))
    def label(p,t,size,face='simkai.ttf',anchor='mm',col=paper):
        d.text(p,t,font=ImageFont.truetype(face,size),fill=col,anchor=anchor,stroke_width=1,stroke_fill=(7,20,26,120))
    d.rounded_rectangle((54,35,99,91),5,(159,55,39),paper,1)
    label((77,51),'赣',23)
    label((77,76),'学',23)
    label((120,61),film['title'],39,anchor='lm')
    label((1221,59),str(index+1).zfill(2)+'   /   '+shot['name'],28,'msyh.ttc','rm')
    if scene in ('spring','lotus','hongmen'):
        label((639,523),'情 境 转 述',21,'msyh.ttc',col=(255,224,157))
    label((640,579),shot['line'],51)
    label((640,648),shot['comment'],min(29,int(1180/len(shot['comment']))),'msyh.ttc',col=(255,255,254))
    return im

def animation(scene,index):
    bg,fg,tags,ink,sun,leaf,sx,sy=setting(scene,index)
    lettering=make_text(scene,index)
    face=ImageFont.truetype('simkai.ttf',44)
    boat=boat_sprite(ink,sun)
    if 'farboat' in tags:boat=boat.resize((97,45),Image.Resampling.LANCZOS)
    if 'rush' in tags:boat=boat.resize((181,83),Image.Resampling.LANCZOS)
    rng=random.Random(761+index)
    lotus=[]
    if 'lotus' in tags:
        for i in range(29):
            f=i%4==2
            scale=rng.uniform(.28,.84)+i/53
            lotus.append((rng.randrange(-72,1300),366+i*7,lotus_sprite(f,rng).resize((int(224*scale),int(230*scale)),Image.Resampling.LANCZOS)))
    def frame(t):
        p=t/10
        pan=1-p if index==1 else p
        dx=int(39+74*pan)
        im=bg.crop((dx,0,dx+W,H))
        d=ImageDraw.Draw(im,'RGBA')
        if 'rise' in tags:
            x=sx-dx
            y=round(253-157*p)
            for rad in range(189,44,-7):
                dots(d,x,y,rad,(*sun,7))
            dots(d,x,y,49,sun)
        if not {'field','desert','path','hill','river','indoor','tea','fort'} & tags:
            fast=bool({'rush','stream'} & tags)
            for i in range(205):
                x=((i*343+(105 if fast else 4)*t+17*sin(t*.63+i))%(W+100))-50
                y=SEA+((i*i*13+i*17)%298)+sin(t*2+i)*1.8
                q=.5+.49*sin(i*6.3+t*1.7)
                dots(d,x,y,5+q*(60 if fast else 28),(*sun,int((34 if fast else 9)+q*57)),.03)
            if 'moon' in tags or 'sun' in tags or 'gold' in tags:
                for j in range(96):
                    w=11+10*sin(t*2+j)*sin(j*7)
                    x=sx-dx+(26+.91*j)*sin(3.71*j+.45*t)
                    dots(d,x,SEA+j*2.43,w,(*sun,round(94+53*sin(3*t+j))),.08)
        if 'fish' in tags:
            for j in range(8):
                x=(101*j+62*t+43*cos(t+j))%1440-90
                y=138+(j*93)%351+20*sin(t*.72+j)
                for offset,col in [(26,(10,50,48,95)),(0,(*ink,240))]:
                    y1=y+offset
                    tail=9*sin(t*5+j)
                    dots(d,x,y1,38,col,.28)
                    d.polygon([(x-28,y1),(x-62,y1+tail-15),(x-56,y1+tail),(x-62,y1+tail+15)],col)
                dots(d,x+26,y-2,2,sun)
        if 'boat' in tags or 'farboat' in tags:
            x=int(36+1115*p if 'rush' in tags else 260+441*p)
            y=int(444-boat.height*.82+4*sin(t*1.42))
            if 'peach' in scene or 'cliff' in scene:y+=36
            im.paste(boat,(x,y),boat)
            for j in range(3):
                d.line((x-75-j*6,y+boat.height-7+j*5,x+21,y+boat.height-16+j*4),(*sun,120),2)
        if {'flight','flock'}&tags:
            for j in range(1 if 'flight' in tags else 8):
                x=1050-t*91+j*42
                y=174+sin(t*.68)*41+abs(j-3)*21
                w=47 if 'flight' in tags else 12+sin(j)*4
                amp=w*.6*sin(4.4*t+j)
                for h in (-1,1):
                    d.polygon([(x-6,y+1),(x+h*w*.42,y+amp*.35-7),(x+h*w,y+amp),(x+h*w*.38,y+amp*.42),(x,y+6)],ink)
                dots(d,x,y+4,w*.22,ink,.34)
        offset=int(151*pan)
        if 'tea' in tags or 'candle' in tags or 'indoor' in tags:
            im.paste(fg,(-offset,0),fg)
            bx=343-offset
            for rad in range(100,12,-8):dots(d,bx,283,rad,(*sun,10))
            a=bx+4*sin(t*5)
            d.polygon([(a,252+6*cos(t*7)),(bx+10,284),(bx+6,299),(bx-7,300),(bx-11,287)],sun)
        if scene=='teacher':
            for j,part in enumerate([['古之圣人','今之众人'],['为子择师','于己耻师'],['百工相师','士大夫笑之']][index]):
                u=546+j*362
                alpha=round(247*max(0,min(1,(t-j*3)*2)))
                d.text((u,196+18*(1-alpha/247)),part,fill=(*ink,alpha),font=face,anchor='mm')
                d.line((u-89,236,u+89,236),(141,57,28,alpha),3)
        if 'carving' in tags:
            # 让每一刀落在同一处，表现同一道刻痕逐次加深。
            lap = t*.5
            fraction = (1-cos(2*pi*lap))/2
            start=560-offset
            x=start+345*fraction
            y=346
            for j in range(int(lap)+1):
                end=x if j==int(lap) and lap%1<.5 else start+345
                d.line((start,y+j*2+2,end,y+j*2+2),sun,3)
                d.line((start,y,end,y),blend(TINTS['tea'][2],ink,.38+.15*j),2+j*4)
            d.line((x,y,x+97,y-168),ink,13)
            d.line((x,y,x+11,y-22),sun,9)
        if 'swords' in tags:
            for s in (1,-1):
                x=640+s*(399+63*cos(t*2))
                y=354+58*sin(t*2)
                xx=640-s*(121+93*cos(t*1.4))
                yy=104+74*sin(t*1.4+s)
                d.polygon([(x,y-12),(xx,yy),(x,y+13)],(210,226,220))
                d.line((x,y-10,xx,yy),sun,4)
                d.line((x+s*112,y+54,x,y),ink,20)
                d.line((x-s*27,y+54,x+s*27,y-54),ink,11)
        if 'signal' in tags:
            for i in range(9):
                x=int(540+53*t+13*i)
                dots(d,x,413+sin(t*2.3+i)*4,3,(255,171,76),1.6)
        for i,(x,y,sprite) in enumerate(lotus):
            im.paste(sprite,(int(x-80*pan+7*sin(t+i)),int(y-sprite.height*.51+3*sin(t*1.42+i))),sprite)
        if not {'tea','indoor','candle'} & tags:
            im.paste(fg,(-offset,0),fg)
        if 'rain' in tags:
            for i in range(295):
                x=(i*347-178*t)%1360-40
                y=(i*79+t*(526+i%8*53))%780-30
                d.line((x,y,x-6,y+26),(223,236,243,94),1)
        if 'mist' in tags or 'summit' in tags:
            for j in range(48):
                dots(d,(j*317-19*t)%1740-220,331+j%21*7,273,(246,248,233,16),.067)
        if {'maple','tree','flowers','wind','field','glow'} & tags:
            for i in range(68):
                x=(i*337-t*47+43*sin(t*.84+i))%1370-35
                y=(i*89+t*(31+i%7*6)+23*sin(t+i))%780-40
                a=cos(t*3+i)
                if 'glow' in tags:
                    dots(d,x,530-y*.47,2+1.2*a,(*sun,165))
                else:
                    size=4+i%9
                    d.polygon([(x-size,y),(x,y+size*a*.55),(x+size,y+size*a),(x+size*.26,y-size*.22)],(*blend(leaf,sun,i%7/9),205))
        if 'path' in tags and scene=='persuade':
            for i in range(int(t*1.7)):
                y=240-13*i
                dots(d,737+sin(y/54)*127-dx+12*(1 if i%2 else -1),SEA+y,8-i*.26,ink,1.5)
        im.paste(lettering,(0,0),lettering)
        return im
    return frame

def audio_source(scene):
    # 每篇成片都含有自己的混音，重绘画面时原样保留，避免串入其他课文的旁白。
    path=OUTPUT/(scene+'.mp4')
    if path.is_file():
        return path
    narration=json.loads((ROOT/'src/lab/cinema/narration.json').read_text(encoding='utf-8'))
    if scene in narration:
        raise FileNotFoundError(f'请先恢复含旁白的原片 {path}，以免丢失配音')
    music=next(WORK.glob('music-*.wav'),None)
    if not music:
        raise FileNotFoundError(f'请先恢复 {path} 或在 {WORK} 放入原始配乐 music-*.wav')
    return music

def render(scene,audio):
    OUTPUT.mkdir(exist_ok=True)
    path=OUTPUT/(scene+'.mp4')
    mix=['-c:a','copy']
    if audio!=path:
        mix=['-filter:a','volume=0.67,afade=t=out:st=28.7:d=1.3','-c:a','aac','-b:a','96k']
    tmp=WORK/(scene+'.mp4')
    cmd=[imageio_ffmpeg.get_ffmpeg_exe(),'-hide_banner','-loglevel','error','-y',
         '-f','rawvideo','-pix_fmt','rgb24','-s','1280x720','-r',str(FPS),'-i','-',
         '-i',str(audio),'-map','0:v:0','-map','1:a:0',*mix,
         '-c:v','libx264','-preset','veryfast','-threads','3',
         '-crf','21','-pix_fmt','yuv420p','-g','48','-movflags','+faststart','-t','30',str(tmp)]
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
        for index in range(3):
            frame=animation(scene,index)
            for n in range(FPS*10):
                f=frame(n/FPS)
                if index==0 and n==0:
                    f.resize((720,405),Image.Resampling.LANCZOS).save(WORK/(scene+'.webp'),quality=88)
                proc.stdin.write(f.tobytes())
        proc.stdin.close()
        if proc.wait()!=0:raise RuntimeError(scene)
    tmp.replace(path)
    (WORK/(scene+'.webp')).replace(OUTPUT/(scene+'.webp'))
    print(scene, path.stat().st_size,flush=True)

if __name__=='__main__':
    WORK.mkdir(parents=True,exist_ok=True)
    if '--proof' in sys.argv:
        for k in range(2):
            sheet=Image.new('RGB',(1440,2160))
            for j,scene in enumerate(list(INFO)[8*k:8*k+8]):
                for idx in range(3):
                    poster=animation(scene,idx)(4)
                    sheet.paste(poster.resize((480,270),Image.Resampling.LANCZOS),(480*idx,270*j))
            sheet.save(WORK/('shots'+str(k)+'.jpg'),quality=90)
    else:
        if any(scene not in INFO for scene in sys.argv[1:]):
            raise ValueError('短片名称应与 films.json 中的课例编号一致')
        # 所有片子的音源检查通过后才开始替换文件。
        scenes=list(dict.fromkeys(sys.argv[1:] or INFO))
        sources=[audio_source(scene) for scene in scenes]
        with ProcessPoolExecutor(5) as pool:
            list(pool.map(render,scenes,sources))
