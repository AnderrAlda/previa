# Contenido de arranque

Un archivo YAML por ciudad (`content/madrid.yaml`) con las cuentas del equipo, los sitios, las listas y las rutas con las que arranca la ciudad. `pnpm content:load` lo carga en un proyecto de Supabase.

El formato lleva claves en inglés que reflejan las columnas de la base de datos. Las claves `key` de sitios y listas solo sirven dentro del archivo y no se muestran. Las fotos de cada parada se indican con rutas relativas al YAML y deben ser `.jpg`. `madrid.yaml` es contenido inventado de relleno: el operador lo sustituye por sitios reales antes del lanzamiento.

Si el archivo es inválido, el cargador falla antes de escribir nada y dice la ruta del error, por ejemplo `lists[0].venues[2].venue: unknown venue "x"`.

## Cargar en local

```sh
eval "$(.claude/skills/verify/scripts/verify.sh env)"   # apunta la CLI a la pila de este worktree
eval "$(supabase status -o env)"                        # define API_URL y SERVICE_ROLE_KEY
SUPABASE_URL="$API_URL" SUPABASE_SERVICE_ROLE_KEY="$SERVICE_ROLE_KEY" pnpm content:load content/madrid.yaml
```

## Cargar en producción

```sh
SUPABASE_URL=https://<proyecto>.supabase.co SUPABASE_SERVICE_ROLE_KEY=<clave> pnpm content:load content/madrid.yaml
```

La clave de servicio viene del entorno. No la escribas en ningún archivo ni la subas al repositorio.

## Volver a cargar

Repetir la carga es seguro. Los ids salen del nombre de cada elemento, así que una segunda carga actualiza las mismas filas y deja el mismo estado. Si quitas un sitio de una lista o una parada de una ruta, desaparece en la siguiente carga. Si quitas una lista, una ruta, un sitio o una cuenta enteros, sus filas se quedan en la base de datos y hay que borrarlas a mano. Las cuentas del equipo tienen `ghost_mode` activo, así que no aparecen como gente que está de noche. Si una cuenta ya tiene una noche real en la misma fecha de una ruta, la ruta pasa a ser el contenido de esa noche. La noche toma la reseña, la ciudad y la visibilidad de la ruta, y sus otros check-ins se borran junto con sus notas. Sus fotos se quedan en storage.

Al terminar, el script imprime los conteos de filas de la ciudad y de sus cuentas. Compara dos ejecuciones para comprobar que no cambian.
