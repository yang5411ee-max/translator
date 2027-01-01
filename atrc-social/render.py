import pathlib
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
here=pathlib.Path(__file__).parent
jobs=[('fb-group-cover.html',1640,856,'atrc-fb-group-cover.png'),('yt-avatar.html',800,800,'liaofuju-yt-avatar.png'),('yt-banner.html',2560,1440,'liaofuju-yt-banner.png')]
with sync_playwright() as p:
    b=p.chromium.launch()
    for f,w,h,out in jobs:
        pg=b.new_page(viewport={'width':w,'height':h},device_scale_factor=1)
        pg.goto((here/f).as_uri()); pg.wait_for_timeout(500)
        pg.screenshot(path=str(here/out)); pg.close()
        print(out, Image.open(here/out).size, (here/out).stat().st_size)
    b.close()
# previews of how each platform crops them
fb=Image.open(here/'atrc-fb-group-cover.png').convert('RGB')
W,H=fb.size
# On a computer Facebook shows the middle strip (about y 124 to 731 of 856) and lays a blue
# "linked page" bar over its bottom, with a shade above the bar: keep text above y 565
desk=fb.crop((0,124,W,731)).resize((1095,405)); d=ImageDraw.Draw(desk,'RGBA'); d.rectangle((0,335,1095,405),fill=(24,119,242,255)); d.rectangle((0,291,1095,335),fill=(0,0,0,70))
mob=fb.crop(((W-int(H*1.78))//2,0,(W+int(H*1.78))//2,H)).resize((640,360))            # phone shows about 16:9 of the middle
av=Image.open(here/'liaofuju-yt-avatar.png').convert('RGB'); m=Image.new('L',av.size,0); ImageDraw.Draw(m).ellipse((0,0,799,799),fill=255)
circ=Image.new('RGB',av.size,'#ffffff'); circ.paste(av,(0,0),m); circ=circ.resize((320,320))
bn=Image.open(here/'liaofuju-yt-banner.png').convert('RGB')
pc=bn.crop((0,508,2560,931)).resize((1280,212)); ph=bn.crop((507,508,2053,931)).resize((773,212))
sheet=Image.new('RGB',(1320,405+360+320+212+212+6*20),'#888')
y=20
for im in (desk,mob,circ,pc,ph):
    sheet.paste(im,(20,y)); y+=im.size[1]+20
sheet.save(here/'_preview.png'); print(sheet.size)
