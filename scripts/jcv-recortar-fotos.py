# Uso (en una Mac):
#   swiftc -O scripts/jcv-caras.swift -o /tmp/jcv-caras && /tmp/jcv-caras <originales>/* > /tmp/caras.jsonl
#   python3 scripts/jcv-recortar-fotos.py <originales> public/jcv-awards/nominados /tmp/caras.jsonl
# Para una foto nueva: sumala a SLUG y su slug a src/lib/jcv/fotos.ts.
# JCV Awards · recorta las fotos con el mismo encuadre: la cara ocupa ~45 % del alto del cuadrado,
# centrada a lo ancho y con su centro al 42 % desde arriba. Las caras salen de caras.jsonl (Vision de macOS).
# Sin EXIF. 800×800 (revelación) y chico/ 240×240 (votación).
import sys, os, json
from PIL import Image, ImageOps
src, dst, caras_path = sys.argv[1], sys.argv[2], sys.argv[3]
SLUG = {"Abril.jpg": "abril-fernandez", "Alexis.jpg": "alexis-villalva", "Alicia.jpg": "alicia", "Ana.jpg": "ana",
 "Antonella Fernandez.jpg": "antonella-fernandez", "Cecilia.jpg": "cecilia", "Daniela.jpg": "daniela-acosta", "Demian.jpg": "demian",
 "Diego.jpeg": "diego", "Ezequiel.jpg": "ezequiel", "Gabriela.jpeg": "gabriela", "Ludmila.jpg": "ludmila-diakovsky",
 "Mateo Marrero.JPG": "mateo-marrero", "Matias Segovia.jpg": "matias-segovia", "Milagros.jpg": "milagros-fernandez",
 "Moira y Demian.jpg": "moira-y-demian", "Morena Lopez.jpg": "morena-lopez", "Paloma.jpeg": "paloma-fontanet",
 "Sofia Almiron.jpg": "sofia-almiron", "Valentin.jpg": "valentin-marrero", "Valentina Marrero.jpg": "valentina-marrero",
 "Valentina Mesaric.jpg": "valentina-mesaric",
 "Morena Sarmiento.jpg": "morena-sarmiento", "Matias Vilalta.jpg": "matias-vilalta", "Fernando.JPG": "fernando",
 "Matias Rodriguez.jpeg": "matias-rodriguez", "Moira.jpeg": "moira"}
DOBLES = {"Moira y Demian.jpg"}  # usan las dos caras
CARA, ALTURA, MIN_LADO = 0.45, 0.46, 400
# Corrimiento horizontal a mano (fracción del lado), cuando la cara detectada queda corrida
CORRER = {}
# Fotos con gente atrás: la cara que va es la más cercana a este punto (x, y de 0 a 1)
ELEGIR = {}
# Caras que el detector no encuentra (ej. cabeza para arriba): caja a mano (x, y, ancho, alto de 0 a 1)
MANUAL = {"Ana.jpg": [0.4179, 0.2336, 0.2066, 0.2066]}
caras = {d["f"]: d["caras"] for d in map(json.loads, open(caras_path))}
caras.update({f: [c] for f, c in MANUAL.items()})
os.makedirs(os.path.join(dst, "chico"), exist_ok=True)
for f, slug in SLUG.items():
    im = ImageOps.exif_transpose(Image.open(os.path.join(src, f))).convert("RGB"); w, h = im.size
    cs = sorted(caras[f], key=lambda c: -c[2] * c[3])
    if f in ELEGIR:
        ex, ey = ELEGIR[f]
        cs = sorted(caras[f], key=lambda c: (c[0] + c[2] / 2 - ex) ** 2 + (c[1] + c[3] / 2 - ey) ** 2)
    usar = cs[:2] if f in DOBLES else cs[:1]
    x0 = min(c[0] for c in usar) * w; y0 = min(c[1] for c in usar) * h
    x1 = max(c[0] + c[2] for c in usar) * w; y1 = max(c[1] + c[3] for c in usar) * h
    fw, fh = x1 - x0, y1 - y0
    lado = max(fh / CARA, fw * (1.35 if f in DOBLES else 1 / 0.6), MIN_LADO)
    lado = int(min(lado, w, h))
    cx, cy = (x0 + x1) / 2 + CORRER.get(f, 0) * min(lado, w, h), (y0 + y1) / 2
    if len(usar) == 1 and len(usar[0]) > 5: cx = usar[0][5] * w  # centrar en la nariz (más preciso que la caja)
    x = int(min(max(cx - lado / 2, 0), w - lado)); y = int(min(max(cy - ALTURA * lado, 0), h - lado))
    c = im.crop((x, y, x + lado, y + lado))
    for tam, carpeta, q in ((800, "", 82), (240, "chico", 80)):
        c.resize((tam, tam), Image.LANCZOS).save(os.path.join(dst, carpeta, slug + ".jpg"), "JPEG", quality=q, optimize=True, progressive=True)
    print(f"{slug}: lado {lado}px, cara {fh / lado:.0%}")
