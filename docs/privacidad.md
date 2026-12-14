# Privacidad de previa

> Borrador para la ficha de las tiendas. Lo revisa y firma el operador antes de
> publicar (falta el responsable del tratamiento y un contacto).

## Qué guardamos
- **Tu email**, para entrar con un código. No lo enseñamos a nadie.
- **Tu perfil**: nombre de usuario, ciudad y lo que escribas en él.
- **Tus noches**: los sitios en los que haces check-in, las dos fotos del
  check-in, tus notas, fichas de vibe, reseñas, listas y a quién sigues.
- **Tu zona aproximada**, solo al hacer check-in y solo para tus amigos (gente
  a la que sigues y que te sigue): una celda de ~1 km y el barrio, nunca tus
  coordenadas. Caduca a las 6 horas y el modo fantasma la borra.
- **Un token de notificaciones** del dispositivo, para avisarte. La app lo
  borra al cerrar sesión.

## Qué usamos sin guardarlo
- **La posición del teléfono**, mientras usas la app y solo si das permiso,
  para ordenar los sitios por cercanía. No se envía ni se guarda.

## Qué no hacemos
- No vendemos datos ni enseñamos anuncios.
- No leemos tu galería: las fotos se hacen en el momento.
- No seguimos tu ubicación en segundo plano.

## Quién ve qué
Lo que marcas como secreto solo lo ve tu gente de confianza; el resto, según
la visibilidad que elijas en cada noche y lista. Las reglas se aplican en la
base de datos (Supabase, con seguridad por filas), no solo en la app.

Cuando sigues a alguien, reaccionas o comentas una de sus noches, o te copias
su ruta, esa persona lo ve en su actividad (y puede recibir un aviso, si no los
ha apagado en ajustes). Si lo deshaces, desaparece de su actividad.

## Tus derechos
Puedes pedir una copia o el borrado de tus datos abriendo una incidencia en
https://github.com/AnderrAlda/previa/issues.
