# JCV Awards · recorta las fotos de los nominados en cuadrado y saca los datos EXIF (ubicación, etc.).
# Uso: python3 scripts/jcv-recortar-fotos.py <carpeta-de-originales> public/jcv-awards/nominados
# Genera <slug>.jpg (800×800, revelación) y chico/<slug>.jpg (240×240, votación).
# Para una foto nueva: sumala a M con (slug, centro x, centro y, fracción del lado corto) y a src/lib/jcv/fotos.ts.
import sys, os
from PIL import Image, ImageOps
src, dst = sys.argv[1], sys.argv[2]
# archivo → (slug, cx, cy, fracción del lado corto)
M = {
 "Abril.jpg": ("abril-fernandez", .5, .25, 1), "Alexis.jpg": ("alexis-villalva", .55, .3, 1),
 "Alicia.jpg": ("alicia", .55, .35, 1), "Ana.jpg": ("ana", .58, .42, .8),
 "Antonella Fernandez.jpg": ("antonella-fernandez", .5, .35, 1), "Cecilia.jpg": ("cecilia", .5, .56, .75),
 "Daniela.jpg": ("daniela-acosta", .45, .5, 1), "Demian.jpg": ("demian", .56, .5, .62),
 "Diego.jpeg": ("diego", .5, .42, .6), "Ezequiel.jpg": ("ezequiel", .52, .35, .7),
 "Gabriela.jpeg": ("gabriela", .45, .4, .85), "Ludmila.jpg": ("ludmila-diakovsky", .5, .3, 1),
 "Mateo Marrero.JPG": ("mateo-marrero", .52, .4, .6), "Matias Segovia.jpg": ("matias-segovia", .5, .42, .75),
 "Milagros.jpg": ("milagros-fernandez", .48, .4, .85), "Moira y Demian.jpg": ("moira-y-demian", .48, .5, 1),
 "Morena Lopez.jpg": ("morena-lopez", .5, .33, 1), "Paloma.jpeg": ("paloma-fontanet", .5, .5, 1),
 "Sofia Almiron.jpg": ("sofia-almiron", .55, .33, 1), "Valentin.jpg": ("valentin-marrero", .45, .42, .85),
 "Valentina Marrero.jpg": ("valentina-marrero", .5, .42, 1), "Valentina Mesaric.jpg": ("valentina-mesaric", .47, .35, 1),
}
os.makedirs(os.path.join(dst, "chico"), exist_ok=True)
for f, (slug, cx, cy, fr) in M.items():
    im = ImageOps.exif_transpose(Image.open(os.path.join(src, f))).convert("RGB")
    w, h = im.size; lado = int(min(w, h) * fr)
    x = min(max(int(cx * w - lado / 2), 0), w - lado); y = min(max(int(cy * h - lado / 2), 0), h - lado)
    c = im.crop((x, y, x + lado, y + lado))
    for tam, carpeta, q in ((800, "", 82), (240, "chico", 80)):
        c.resize((tam, tam), Image.LANCZOS).save(os.path.join(dst, carpeta, slug + ".jpg"), "JPEG", quality=q, optimize=True, progressive=True)  # sin EXIF
    print(slug, f"{lado}px de origen")
