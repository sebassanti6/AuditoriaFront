# Motor GAT - Front

App en Angular para llevar auditorías territoriales con la metodología de la GAT 4.0. Es una herramienta de apoyo: no reemplaza el pronunciamiento de la contraloría.

## Arrancar

Necesita el back ([AuditoriaBack](https://github.com/sebassanti6/AuditoriaBack)) en `http://localhost:3004`.

```
npm install
npm start
```

Abre `http://localhost:4200` y elige "Probar la demostración" para entrar con datos ficticios.

En desarrollo, `proxy.conf.json` envía `/api` al back. En producción, el servidor web debe publicar el back en la misma dirección, bajo `/api`.

Otros comandos: `npm run build`, `npm test`.

## Estructura

- `src/app/core`: sesión, llamadas a la API, formatos y definición de los formularios (`campos.ts`).
- `src/app/ui`: formulario, diálogo y tabla reutilizables.
- `src/app/paginas`: una pantalla por opción del menú.
- `src/app/auditoria`: detalle de una auditoría y sus pestañas.

Los cálculos (riesgo, materialidad, opinión, fenecimiento) los hace solo el back. Para agregar un campo, defínelo en `campos.ts` y en la entidad del back.
