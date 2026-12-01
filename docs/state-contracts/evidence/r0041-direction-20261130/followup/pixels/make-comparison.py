"""Annotated scientific comparison of retained renderer output, not generated art."""
from pathlib import Path
import json
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
font = ImageFont.truetype(FONT, 17)
small = ImageFont.truetype(FONT, 14)
title = ImageFont.truetype(FONT, 27)
bold = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 18)
panels = [
    ('flip', 'no-taper-sign-switch-D104', 'NO TAPER: full lead reversal', 'Before turn', 'After turn', 1),
    ('taper', 'main-vs-mixed-taper-D208', 'TAPER: candidate vs main', 'Main', 'Mixed taper', 2),
    ('authority', 'mixed-vs-coherent-fraction-D208', 'FRACTION: model migration', 'Native fraction', 'Coherent fraction', 2),
    ('residual', 'wrong-sign-taper-vs-zero-D104', 'RESIDUAL: wrong sign', 'Smooth taper', 'Zero lead', 1),
]
W, H = 1110, 1320
canvas = Image.new('RGB', (W, H), '#111923')
d = ImageDraw.Draw(canvas)
d.text((28, 22), 'R0041: exact healthy initial Moon renderer', font=title, fill='#eef3f7')
d.text((28, 62), 'Controlled local patches. Ordinary 104 CSS-px views; difference and peak-pixel crops are enlarged.', font=font, fill='#c1ccd6')
d.text((28, 88), 'Actual compact V5 material + source box filter + source native encoder. No live-card or human-visibility verdict.', font=small, fill='#9baebd')
captions=[]
for row, (section,key,label,alabel,blabel,dpr) in enumerate(panels):
    top=128+row*292
    result=json.loads((HERE/f'{section}-results.json').read_text())
    before_entry=next(a for a in result['artifacts'] if a['path']==f'{section}-{key}-before.png')
    meta=before_entry['row']
    a=Image.open(HERE/before_entry['path']).convert('RGBA')
    b=Image.open(HERE/f'{section}-{key}-after.png').convert('RGBA')
    diff=Image.open(HERE/f'{section}-{key}-difference-x16.png').convert('RGB')
    d.rounded_rectangle((18,top,W-18,top+278),radius=12,fill='#1a2531')
    d.text((32,top+15),label,font=bold,fill='#f3f5f7')
    d.text((32,top+45),meta['utc'],font=small,fill='#b7c9d5')
    d.text((32,top+68),f"DPR {dpr} | peak {meta['maxCode']} codes",font=font,fill='#f6d58e')
    d.text((32,top+94),f"{meta['changedPixels']:,} changed pixels",font=font,fill='#c1d1dd')
    d.text((32,top+120),f"{meta['moreThanOnePixels']:,} pixels exceed 1 code",font=small,fill='#b7c9d5')
    d.text((32,top+149),'Covered-channel mean |delta|:',font=small,fill='#b7c9d5')
    d.text((32,top+169),f"{meta['meanAbsCodePerCoveredChannel']:.5f} codes",font=font,fill='#d9e4ec')
    if section=='taper':
        d.text((32,top+211),'Counterfactual difference;',font=small,fill='#a7bac9')
        d.text((32,top+231),'not a measured temporal jump.',font=small,fill='#a7bac9')
    elif section=='flip':
        d.text((32,top+211),'One-sided target limits;',font=small,fill='#a7bac9')
        d.text((32,top+231),'cache may delay the handoff.',font=small,fill='#a7bac9')
    elif section=='residual':
        d.text((32,top+211),'Nonzero bytes are established;',font=small,fill='#a7bac9')
        d.text((32,top+231),'perceptibility is not inferred.',font=small,fill='#a7bac9')
    else:
        d.text((32,top+211),'Fraction changed; the same',font=small,fill='#a7bac9')
        d.text((32,top+231),'lead gain and limb were kept.',font=small,fill='#a7bac9')
    for x,label2,im in [(330,alabel,a),(490,blabel,b)]:
        d.text((x,top+19),label2,font=small,fill='#c7d7e3')
        size=(round(im.width/dpr),round(im.height/dpr))
        bg=Image.new('RGBA',im.size,(4,8,16,255));bg.alpha_composite(im)
        if dpr!=1:bg=bg.resize(size,Image.Resampling.BOX)
        canvas.paste(bg.convert('RGB'),(x+12,top+78))
        d.text((x+4,top+217),'Ordinary footprint',font=small,fill='#91a7b8')
    d.text((665,top+19),'Absolute RGB delta x16',font=small,fill='#c7d7e3')
    factor=2/dpr
    shown=diff.resize((round(diff.width*factor),round(diff.height*factor)),Image.Resampling.NEAREST)
    canvas.paste(shown,(665,top+45))
    d.text((665,top+252),'2x CSS size; raw device PNGs retained',font=small,fill='#91a7b8')
    peak=meta['maxAt'];x,y=peak['x'],peak['y']
    for j,im in enumerate([a,b]):
        bg=Image.new('RGBA',im.size,(4,8,16,255));bg.alpha_composite(im)
        crop=bg.crop((x-6,y-6,x+7,y+7)).resize((104,104),Image.Resampling.NEAREST).convert('RGB')
        canvas.paste(crop,(967,top+35+j*119))
        dd=ImageDraw.Draw(canvas);dd.rectangle((967+48,top+35+j*119+48,967+55,top+35+j*119+55),outline='#e6b657',width=1)
    d.text((958,top+252),'Peak, 8x pixels',font=small,fill='#91a7b8')
    captions.append({'panel':label,'section':section,'key':key,'row':meta})
d.text((28,H-20),'Initial V5 tier only | fixed gas [4,8,16], opacity 1, no clouds, up=1 | maxima over the stated test matrices',font=small,fill='#95aabd')
canvas.save(HERE/'comparison-overview.png')
(HERE/'comparison-captions.json').write_text(json.dumps(captions,indent=2)+'\n')
print(HERE/'comparison-overview.png')
