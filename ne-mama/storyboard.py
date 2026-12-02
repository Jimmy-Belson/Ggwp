#!/usr/bin/env python3
"""Builds the storyboard sheet from the rendered film: python3 storyboard.py build/ne-mama.mp4 -> build/storyboard.jpg"""
import subprocess, sys, os, io
from PIL import Image, ImageDraw, ImageFont

SHOTS = [
    (1.0, 'Детская. Дождь, молния'), (3.4, '«Сынок! Ужин готов!»'), (8.3, 'Миска «МУРЗИК» — корм не тронут'),
    (14.4, 'Фото: лицо мамы смазано'), (19.0, 'Спуск. Мама у плиты спиной'), (28.5, '«Еда готова. Садись.»'),
    (34.0, '«Мам, а где Мурзик?»'), (49.6, 'В супе всплывает ошейник'), (60.0, 'СМС от настоящей мамы'),
    (64.4, 'Голова поворачивается первой'), (67.9, 'Улыбка'), (70.0, '«Ты не моя мама»'),
    (76.5, 'Свет гаснет. Хруст'), (80.5, 'Существо под потолком'), (84.6, 'Рука сквозь перила'),
    (94.5, 'Пальцы под дверью'), (101.6, 'Окно'), (103.0, 'Оно в дверях'),
    (110.3, 'Из кустов: силуэт в окне'), (114.3, 'Мурзик жив'), (116.6, 'Окно пустое'),
]
COLS, TW, TH, CAP = 7, 300, 533, 70
src = sys.argv[1] if len(sys.argv) > 1 else 'build/ne-mama.mp4'
font = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-SemiBold.otf', 19)
fontT = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Bold.otf', 22)
title = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf', 54)
rows = (len(SHOTS) + COLS - 1) // COLS
sheet = Image.new('RGB', (COLS * (TW + 14) + 14, 110 + rows * (TH + CAP + 14)), (12, 10, 12))
d = ImageDraw.Draw(sheet)
d.text((24, 26), 'НЕ МАМА — раскадровка', font=title, fill=(200, 20, 30))
for i, (t, cap) in enumerate(SHOTS):
    png = subprocess.run(['ffmpeg', '-loglevel', 'error', '-ss', str(t), '-i', src, '-frames:v', '1', '-f', 'image2pipe', '-vcodec', 'png', '-'], capture_output=True, check=True).stdout
    im = Image.open(io.BytesIO(png)).convert('RGB').resize((TW, TH), Image.LANCZOS)
    x, y = 14 + (i % COLS) * (TW + 14), 110 + (i // COLS) * (TH + CAP + 14)
    sheet.paste(im, (x, y))
    d.text((x + 8, y + 6), f'{i + 1:02d}  {int(t // 60)}:{int(t % 60):02d}', font=fontT, fill=(255, 220, 120))
    d.multiline_text((x + 4, y + TH + 8), cap, font=font, fill=(230, 230, 230))
out = os.path.join(os.path.dirname(src), 'storyboard.jpg')
sheet.save(out, quality=90)
print('wrote', out, sheet.size)
