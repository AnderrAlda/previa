# previa

## Datos de demo

Una ciudad viva para desarrollar y hacer capturas en local: 33 personas inventadas en Madrid, 45 sitios inventados (tres secretos), unas 270 noches de las últimas semanas con rutas, fotos generadas con grano y sello de hora, fichas de vibe, listas públicas y secretas, seguidores cruzados, insignias de local y seis personas de noche ahora mismo. Entra con `demo@previa.test`: sigue a catorce personas y tiene sus propias noches, listas e insignias.

Con la pila local arrancada (`supabase db reset` carga antes la semilla):

```sh
.claude/skills/verify/scripts/verify.sh demo
```

o, con la URL y la clave de servicio de la pila local a mano:

```sh
SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_SERVICE_ROLE_KEY=<clave local> pnpm demo:load
```

Ejecutarlo otra vez deja los mismos conteos: las cuentas de demo y todo lo suyo pertenecen al script, que en cada ejecución las devuelve a su estado, así que lo que hagas con ellas en la app se pierde. Las noches van relativas a hoy. Solo carga en un Supabase local (`127.0.0.1` o `localhost`). El código está en `scripts/demo`.
