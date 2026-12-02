# «НЕ МАМА» — 3D-хоррор от первого лица (2:00)

Короткий вертикальный (1080×1920, 24 fps) анимационный хоррор. Камера — глаза мальчика.
Вся сцена построена кодом на three.js и рендерится покадрово; звук — голоса и эффекты ElevenLabs + синтез.

## Как собрать

```bash
npm install                       # three.js
python3 mix.py                    # -> build/soundtrack.wav  (нужны numpy, scipy, ffmpeg)
node render.mjs stills 8,50,110   # превью-кадры в previews/ (половинное разрешение)
node render.mjs video --fps 24 --out build/video_noaudio.mp4
ffmpeg -i build/video_noaudio.mp4 -i build/soundtrack.wav -c:v copy -c:a aac -b:a 192k -shortest build/ne-mama.mp4
```

Длинный рендер можно делить на куски (`--from 0 --to 40.5`, `--from 40.5 --to 81`, `--from 81 --to 120.8`) и склеивать `ffmpeg -f concat`.

## Файлы

| Файл | Что внутри |
|---|---|
| `main.js` | дом (спальня, коридор, лестница, кухня, фасад), мама/существо (риг с вытягивающимися костями), кот, дождь, свет, путь камеры по ключам, субтитры, титр |
| `render.mjs` | покадровый рендер в headless Chromium → ffmpeg |
| `mix.py` | сведение звука: раскладка реплик и эффектов по таймлайну, фильтры «через пол/дверь», реверб, синтез тиканья часов, сердцебиения и звона в ушах |
| `audio/raw/` | реплики (ElevenLabs eleven_v4): мама — голос Svetlana, сын — Nelli с тегом `[childlike voice]` |
| `audio/sfx/` | 24 звуковых эффекта (ElevenLabs text-to-sound v3) |
| `SCENARIO.md` | сценарий с таймкодами |

## Где править

- **Тайминг камеры** — массив `K` в `main.js` (`[время, x, y, z, yaw, pitch, roll, fov, шаг]`).
- **Превращение** — `CRACKS` (моменты хруста) и `momState()` (длина ног/рук/шеи, наклон головы, улыбка).
- **Субтитры** — массив `CAPS`.
- **Громкость/время звуков** — вызовы `place(...)` и `vo(...)` в `mix.py`.
