import sys, glob, os
from PIL import Image, ImageDraw, ImageFont
files = sys.argv[3:] if len(sys.argv) > 3 else sorted(glob.glob(os.path.join(sys.argv[1], 't_*.png')), key=lambda f: float(os.path.basename(f)[2:-4]))
cols = 6; w, h = 270, 480
rows = (len(files) + cols - 1) // cols
sheet = Image.new('RGB', (cols * w, rows * (h + 26)), (40, 40, 40))
d = ImageDraw.Draw(sheet)
try: fnt = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 18)
except: fnt = None
for i, f in enumerate(files):
    im = Image.open(f).convert('RGB').resize((w, h), Image.LANCZOS)
    x, y = (i % cols) * w, (i // cols) * (h + 26)
    sheet.paste(im, (x, y + 26)); d.text((x + 6, y + 3), os.path.basename(f)[2:-4], fill=(255, 255, 0), font=fnt)
sheet.save(sys.argv[2]); print(sheet.size)
