# JCV Awards · votación

Tres páginas, ninguna aparece en Google (`noindex`):

| Página | Para qué | Tema |
|---|---|---|
| `/jcv-awards` | Votar: nombre + últimos 4 dígitos → una pantalla por categoría → revisar → enviar | Noche |
| `/jcv-awards/panel` | Organizadores, con contraseña: Participación, Integrantes, Resultados | Claro |
| `/jcv-awards/revelacion` | Proyectar en la ceremonia (16:9). Solo con la sesión del panel abierta | Noche |

## Qué cambiar antes de publicar

- **Categorías y nominados:** `src/lib/jcv/categorias.ts`. Son las 6 reales (de 5 a 8 nominados cada una). Los `id` salen del nombre: una vez que empezó la votación no cambies nombres (ver el comentario del archivo).
- **Fotos de los nominados:** `public/jcv-awards/nominados/<nombre-sin-tildes-con-guiones>.jpg` (ej. `moira-y-demian.jpg`, `sofia-almiron.jpg`). Una foto por persona sirve para todas sus categorías. Si falta, se ven las iniciales.
- **Estética (colores, fondos, superficies):** todo en el primer bloque de `src/styles/jcv.css` (más el color de la barra del navegador en `src/lib/jcv/tema.ts`). Para pasar a la estética de vidrio del evento alcanza con cambiar ese bloque: `--jcv-fondo-noche-capa` para el degradado o las esferitas, y `--superficie-borde` / `--superficie-desenfoque` para que tarjetas y opciones parezcan vidrio.
- **Fotos de los nominados:** en `public/jcv-awards/nominados/` (JPG, cuadradas o verticales) y la ruta en el campo `foto` de cada nominado. Sin foto se ven las iniciales.
- **Número de Fede, cierre y ceremonia:** `src/lib/jcv/config.ts` (todo lo que está entre [corchetes]).

## Variables de entorno (en Vercel → Settings → Environment Variables)

| Variable | Qué es |
|---|---|
| `JCV_DATABASE_URL` | La dirección de la base Postgres (Neon o Supabase). Si la integración de Vercel crea `POSTGRES_URL` o `DATABASE_URL`, también sirve. Las tablas (`jcv_…`) se crean solas. |
| `JCV_PANEL_CLAVE` | La contraseña del panel. Larga y que no sea obvia. |
| `JCV_SECRETO` | Opcional. Si no está, se arma a partir de la contraseña del panel (cambiar la contraseña cierra todas las sesiones). |

Nunca subas estos valores al repo (los `.env*` ya están ignorados).

## Seguridad de la base (Supabase)

El mismo proyecto de Supabase lo usa el rosco, que publica `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` (esa clave se ve en la página). Para que con esa clave **no** se pueda leer nada de la votación (nombres, celulares, votos):

- Todas las tablas `jcv_…` de la votación tienen la **seguridad por filas (RLS) prendida y ninguna política**, y a los roles públicos (`anon`, `authenticated`) se les sacan los permisos. Así la API pública no lee ni escribe nada.
- **Lo hace la web sola**: cada vez que arranca crea las tablas que falten y vuelve a aplicar esto (`ESQUEMA` y `SIN_ACCESO_PUBLICO` en `src/lib/jcv/datos/sql.ts`).
- La web entra con `JCV_DATABASE_URL`, el usuario `postgres` (dueño de las tablas): el dueño se saltea RLS, así que la votación anda igual. Si algún día se usara otro usuario, habría que darle permisos y una política, o hacerlo dueño de las tablas.
- **No** agregues políticas a estas tablas desde el panel de Supabase: abrirían el acceso.
- El panel revisa esto y muestra un aviso rojo si alguna tabla tiene RLS apagado o alguna política.

Si las tablas ya existían, o preferís hacerlo a mano, corré esto en Supabase → SQL Editor (no borra nada):

```sql
alter table jcv_config enable row level security;
alter table jcv_integrantes enable row level security;
alter table jcv_votos enable row level security;
alter table jcv_elecciones enable row level security;
alter table jcv_intentos enable row level security;
alter table jcv_eventos enable row level security;
revoke all on table jcv_config, jcv_integrantes, jcv_votos, jcv_elecciones, jcv_intentos, jcv_eventos from anon, authenticated;
revoke all on sequence jcv_eventos_id_seq from anon, authenticated;
```

Para comprobar (tiene que dar `true` en todas y 0 políticas):

```sql
select c.relname, c.relrowsecurity,
       (select count(*) from pg_policies p where p.tablename = c.relname) as politicas
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname like 'jcv\_%' and c.relkind = 'r';
```

## Probar en la compu

```bash
npm run dev
```

Sin base configurada usa datos de prueba guardados en `.jcv-datos/prueba.json` (fuera de git):
- 30 integrantes "Integrante 01" … "Integrante 30"; los últimos 4 dígitos son `01` + el número (Integrante 07 → `0107`).
- Contraseña del panel: `prueba`.
- Para empezar de cero: borrá la carpeta `.jcv-datos/`.

## Joven del Año, jueces y adultos

- La última categoría, **Joven del Año**, no tiene lista fija: aparecen todos los integrantes marcados "En Joven del Año" (panel → Integrantes). Tiene buscador y nadie se ve a sí mismo; el servidor también rechaza el voto a uno mismo.
- Adultos y mentores votan igual, pero hay que **destildarles** "En Joven del Año" para que no aparezcan como opción.
- Quien tenga tildado **Juez** (decidido 25/12):
  - vota también **Joven Servicial** y **Joven Adorador** (`soloJueces` en `categorias.ts`); al resto ni le llegan;
  - en **Joven del Año** su voto vale **2 puntos**; en las demás categorías, 1 como todos (`PUNTOS_JUEZ` en `src/lib/jcv/datos/tipos.ts`).
  Se cuenta con la marca del momento: si tildás o destildás Juez después de que votó, sus puntos en Joven del Año cambian. Resultados y revelación muestran puntos. Alguien puede ser juez y aparecer en Joven del Año (Fede, Cami) o ser juez y no aparecer (Demián).
- En la revelación, Joven del Año presenta a los 5 más votados (más si empatan en el 5.º lugar, hasta 8).
- Si a alguien le sacás la marca después de que lo votaron, esos votos dejan de contar en los resultados.

## Nadie se vota a sí mismo

En todas las categorías el nominado ve su opción con "Sos vos · no te podés votar", pero no la puede elegir; el servidor también rechaza el autovoto. En Joven del Año es igual (antes uno no se veía).

Para eso cada nominado de las categorías fijas tiene que estar **vinculado** con su persona de la lista (`src/lib/jcv/vinculos.ts`):
- Solo, por nombre: nombre completo igual, o nombre de pila si hay **una sola** persona con ese primer nombre.
- Panel → Integrantes → "Nominados y quién es cada uno en la lista": corregí los **Dudosos** (más de un posible), los **Sin vincular** y revisá los "Por nombre". "No está en la lista" para quien no vota (por ejemplo, un adulto que no está en el grupo).
- "Moira y Demián" no se vincula aparte: usa lo que elijas para "Moira" y para "Demián", y ninguno de los dos puede votar esa opción.
- Los vínculos a mano se guardan en la base (estado). Arriba del panel hay un aviso mientras falte alguno.

## Fotos de los nominados

- **Desde el 25/12 las fotos publicadas son las retocadas** (luz y color parejos, fondo desenfocado con el degradé de los Awards), hechas sobre el mismo recorte. Están en el vault en `Fotos nominados/retocadas 800/`; las sin retocar, en `cuadradas 800/`. Para cambiar una: poner la 800×800 en `public/jcv-awards/nominados/` y su versión 240×240 en `chico/`, sin EXIF. No volver a pasar el script de recorte sobre las retocadas.

- `public/jcv-awards/nominados/<slug>.jpg` (800×800, para la revelación) y `chico/<slug>.jpg` (240×240, para la lista del celular). Se arman con `scripts/jcv-caras.swift` (detecta las caras con Vision de la Mac) y `scripts/jcv-recortar-fotos.py` (instrucciones arriba del script): todas con el mismo encuadre (la cara ocupa ~45 % del alto, centrada en la nariz) y sin datos EXIF (ubicación, etc.).
- La lista de las que existen está en `src/lib/jcv/fotos.ts`: si agregás una, sumala ahí. Las que faltan se ven con las iniciales, sin pedir nada.
- Una persona sin foto propia usa la de su otra nominación si es la misma persona (ej. "Matías" vinculado a Matías Segovia). En la lista de Joven del Año del celular no hay fotos (no hay de todos); en la revelación, los finalistas que son nominados usan la suya.
- **Revelación sin Wi-Fi**: al abrirla baja todas las fotos y las guarda en memoria; abajo a la derecha dice "Cargando fotos N/M…" y después "Fotos listas". Desde ahí, aunque se corte internet, se ven igual. Abrila con internet un rato antes y no recargues la página.
- Originales y recortes también en el vault: `JCV Awards/Fotos nominados`.

## Cierre y ceremonia

Los textos "Cierra el …" (entrada y panel) y el día y hora de la ceremonia (pantalla "¡Votaste!") se cambian en Panel → Integrantes → "Fechas que ven todos", sin publicar de nuevo. La votación **no** se cierra sola: alguien toca "Cerrar votación" en el panel.

## Cargar la lista del grupo

Panel → Integrantes → "Pegar lista del grupo": una persona por renglón, nombre y celular en cualquier orden. Si un celular ya está, no se repite. Los números quedan solo en la base, nunca en archivos.

También se pueden pegar las columnas de la planilla exportada de WhatsApp (nombre ⇥ teléfono; el encabezado se saltea). Si en lugar del nombre viene un número (contacto no agendado), la persona entra **sin nombre y deshabilitada**: no aparece al buscar el nombre para votar, no puede votar (el servidor también la rechaza) ni aparece en Joven del Año, y no cuenta en "N personas". En Integrantes queda arriba de todo con "Sin nombre · deshabilitada" y el botón "Ponerle nombre"; al guardar un nombre con letras se habilita sola. Lo mismo si en "Agregar persona" se escribe un número como nombre.

## Contra la trampa

- Se valida todo en el servidor; al celular solo le llegan los nombres.
- 5 intentos fallidos con un nombre lo bloquean 15 minutos (el panel lo puede desbloquear).
- Además, sin importar el nombre: 8 fallos en una hora desde un mismo celular (navegador) lo bloquean 1 hora, y 40 fallos en una hora desde una misma red (alto porque en el evento muchos comparten el Wi-Fi) (IP, guardada cifrada) la bloquean 3 horas. Acertar no borra esos fallos. El panel muestra "+ N celulares bloqueados" con un botón para liberarlos. Los números se cambian en `src/lib/jcv/config.ts`.
- Si hay dos personas con el mismo nombre (sin contar tildes ni mayúsculas), el panel muestra una alerta arriba y la etiqueta "Repetido"; se arregla con "Cambiar nombre" en Integrantes.
- Cada navegador recibe un identificador al azar: si uno vota por varios nombres, el panel lo marca en "Para revisar".
- "Anular voto" borra lo que eligió esa persona de los resultados y la deja votar de nuevo.
- Abrir los resultados antes de la ceremonia, mostrar los números y anular votos quedan registrados.

## El día de la ceremonia

1. Abrí el panel en la compu del proyector y tocá **Abrir revelación**.
2. Tecla `F`: pantalla completa. **Espacio** (o flecha derecha, o un clic): avanza. Flecha izquierda: vuelve.
3. Cada categoría: primero presenta a los nominados (de 5 a 8, en una fila), después el ganador. Si hay empate lo dice.
4. El porcentaje del ganador se puede ocultar desde el panel (pestaña Resultados).
5. Desde el 27/12 (decisión de Mauro, con la votación cerrada), en Resultados el botón "Quién" de cada nominado abre la lista de quiénes lo votaron (los jueces, marcados). La página de votación ya no dice que el voto es secreto. Todo se borra con la lista el 03/01.

## Después (7 días después de la ceremonia)

Borrar la lista, los números y los votos: Panel → Integrantes → "Borrar la lista" (escribís BORRAR), o en la terminal:

```bash
JCV_DATABASE_URL="…" npm run jcv:borrar-lista
```

## Mucha gente a la vez

- Lo que ve todo el que abre `/jcv-awards` (nombres, categorías, fechas, si está abierta) sale de la caché de Vercel (`src/lib/jcv/publico.ts`): se renueva cada 30 s y al instante con cualquier cambio del panel. Ahí no hay números ni votos.
- La base solo se consulta para entrar, votar y para quien vuelve a mitad del voto. Probado: 50 visitas a la vez, todas bien (~0,4 s).
- **No publicar cambios durante la votación**: justo después de publicar la caché está vacía y una ola de visitas va toda a la base. Si hay que publicar, abrir `/jcv-awards` una vez apenas termina.
- La variable de la base tiene que usar el *pooler* de Supabase (puerto 6543), que aguanta muchas conexiones.
