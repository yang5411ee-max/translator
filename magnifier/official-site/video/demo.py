from PIL import Image, ImageDraw, ImageFont
BLACK='/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc'; REG='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
def F(s,b=False): return ImageFont.truetype(BLACK if b else REG,s,index=3)
w,h=1080,1920
im=Image.new('RGB',(w,h),(196,170,132)); d=ImageDraw.Draw(im)
d.rectangle([90,330,990,1590],fill=(252,251,247),outline=(60,60,60),width=3)
y=380
d.text((130,y),'藥袋（示意）',font=F(64,True),fill=(15,15,15)); d.rectangle([700,370,950,470],fill=(200,30,30)); d.text((730,380),'內服',font=F(64,True),fill=(255,255,255)); y+=110
d.line([130,y,950,y],fill=(20,20,20),width=4); y+=30
for t in ['姓名：王小明','藥名：範例錠 500 毫克','用法：每日三次，每次一粒','　　　飯後服用','總量：21 粒　　天數：7 天']:
    d.text((130,y),t,font=F(46),fill=(25,25,25)); y+=78
y+=20
for t in ['注意事項','一、服藥後可能想睡，請不要開車。','二、請放在陰涼乾燥的地方，避免陽光直射。','三、如有不適，請立即停藥並回診。']:
    d.text((130,y),t,font=F(30,t=='注意事項'),fill=(40,40,40)); y+=52
y+=24
for t in ['本圖為示意，內容皆為虛構。','領藥後請當面核對姓名、藥名與數量。']:
    d.text((130,y),t,font=F(22),fill=(70,70,70)); y+=38
im.save('demo.png')
