# Revisión de producto contra `vision.md`

Revisión del 2026-12-15 (#95, P40). Se recorrió la app en web (Expo web, 390×844) con la semilla
y la ciudad de demo cargadas, de dos maneras:

- **usuario nuevo**: registro desde cero en Bilbao saltándose las sugerencias, para ver los
  estados vacíos de cada pestaña, actividad, ajustes, check-in y lista nueva;
- **usuario de demo** (`demo@previa.test`, Madrid): feed, buscar (lista y mapa), ficha de sitio,
  listas y detalle de lista, tu perfil, tu año, perfil ajeno, actividad, ajustes, check-in y cámara.

Se comparó cada pantalla con "Estilo y vibra", "Qué NO puede parecer" y "Cómo sé que la app está
terminada". Las capturas están en [`revision-producto/`](revision-producto/).

Para repetirla: `verify.sh up web`, `verify.sh demo` y los flujos `demo.mjs`, `nav.mjs`,
`onboarding.mjs` y `review.mjs` (este último no comprueba nada: fotografía las pantallas que los
otros no cubren y deja `fail-*.png` si una no se puede abrir).

## Lo que ya cumple

- Onboarding: tres tarjetas, ciudad, nombre con foto opcional, gente de la ciudad con insignia de
  local y aviso semanal. Textos cortos y en el tono.
- Feed con noches a foto completa, doble foto, sello de fecha y hora tipo carrete, ruta y vibe.
- Ficha de sitio: fotos, nota grande, ficha de vibe completa, precios, check-in, quién ha ido y en
  qué listas sale.
- Tu perfil: números grandes, insignias, noches con foto y "tu año de noche".
- Actividad y ajustes con estados vacíos que explican qué pasará.
- Fondo negro, un solo acento, sin sombras ni gradientes; barra de pestañas con iconos y check-in
  siempre a un toque.

## Problemas, de más a menos visible

Cada uno es una issue `pulido` con captura y criterio de "hecho". Se trabajan en ese orden.

| # | Issue | Pantalla | Qué falla contra la visión |
|---|-------|----------|----------------------------|
| 1 | #100 | perfil ajeno | Solo filas de texto: sin noches, fotos ni números aunque la persona sale en el feed. "Ninguna pantalla solo texto gris"; perfiles llenos con la demo. |
| 2 | #101 | pestaña listas | No propone listas de otros; usuario nuevo ve un botón y dos frases. Estado vacío sin "listas populares". |
| 3 | #102 | detalle de lista | Parece un formulario: sin fotos y con quitar, nota y ↑↓ siempre a la vista. |
| 4 | #103 | buscar | En una ciudad sin notas, sin filtro, la pantalla queda vacía. "Nunca una pantalla vacía". |
| 5 | #104 | noche | La tira de presencia dice "nadie ha salido" encima de noches recientes, y repite el vacío del feed al usuario nuevo. "Textos revisados". |
| 6 | #105 | mapa | Los nombres de zona quedan pisados por los puntos. |
| 7 | #106 | tarjetas de sitio | Un sitio sin foto enseña un cuadrado gris que parece una imagen rota. |
| 8 | #107 | modales | "cerrar"/"atrás" en texto suelto, distinto del "‹ atrás" del resto. |

## Fuera de esta revisión

- Lo que en web no se puede ver: cámara real, háptica, deslizar para volver, permisos nativos.
  Queda para la revisión del operador en el iPhone.
- Accesibilidad (#96), rendimiento (#97) e inglés (#98) tienen sus propias issues.
