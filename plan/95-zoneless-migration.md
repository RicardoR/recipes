# Plan — Issue #95: Migrar la aplicación a zoneless y retirar Zone.js

> Objetivo: ejecutar la aplicación sin Zone.js, conservar el comportamiento de la UI y comprobar si
> los rechazos de Promise llegan a `AppErrorHandler` (snackbar y evento `client_error` de Analytics).
>
> Issue: https://github.com/RicardoR/recipes/issues/95
> Relacionada: #87 — Promise rechazados sin catch no llegan a `AppErrorHandler`.

---

## 0. Seguimiento

| Fase | Tarea | Estado | Notas |
|---|---|---|---|
| **F0** | Baseline | ✅ | Build ✅ 1.80 MB · unit ✅ 24 ficheros / 143 tests · lint ✅ · e2e ✅ 24/24. La spec de rechazo Promise nueva falla como se esperaba: solo console error, sin snackbar |
| **F1** | Auditar dependencias de Zone.js | ✅ | `AppErrorHandler` era el único consumidor de `NgZone`; no hay specs `fakeAsync`/`tick`. Las actualizaciones de datos usan signals; CVA de archivo llama `markForCheck()` |
| **F2** | Migración progresiva a zoneless | ✅ | Quitado `provideZoneChangeDetection()`; Angular 22 usa zoneless por defecto. `AppErrorHandler` ya no depende de `NgZone.run()` |
| **F3** | Retirar Zone.js del proyecto | ✅ | Eliminado de `angular.json`, `package.json` y `yarn.lock`; `yarn why zone.js` confirma que no está en el árbol |
| **F4** | Verificación funcional | ✅ | Build ✅ 1.76 MB (−0.04 MB) · unit ✅ 25/145 · lint ✅ · e2e ✅ 25/25 · regresión zoneless repetida ✅ 3/3 · `yarn install --frozen-lockfile` ✅ |

Cada fase debe dejar el repositorio verificable antes de pasar a la siguiente.

## 1. Estado inicial (antes de la migración)

- La aplicación usa Angular 22, que soporta zoneless por defecto desde Angular 21, pero configura
  explícitamente el modo basado en Zone.js.
- `src/main.ts` registra `provideZoneChangeDetection()` durante el bootstrap.
- `angular.json` incluye `zone.js` en `build.options.polyfills`.
- `package.json` declara `zone.js` 0.16.3 como dependencia directa.
- `src/app/app.config.ts` ya registra `provideBrowserGlobalErrorListeners()`.
- `src/app/app-error-handle.ts` inyecta `NgZone` y usa `zone.run()` al mostrar el snackbar.
- La issue #87 documenta que, con Zone.js, los rechazos de Promise sin gestionar no llegan a
  `AppErrorHandler`; el camino de errores síncronos sí funciona.
- No se encontraron usos de `fakeAsync`, `tick`, `flush` ni `waitForAsync` en los specs.

## 2. Resultados de F0–F4

- Baseline en Node 24.22.0: build **1.80 MB**, unit **24 ficheros / 143 tests**, lint limpio y
  Playwright **24/24**.
- La nueva spec e2e `e2e/zoneless.spec.ts` reprodujo el fallo antes de migrar: el rechazo aparecía
  en consola pero no abría snackbar.
- Se retiraron el proveedor explícito de Zone.js del bootstrap y el `NgZone.run()` del handler.
  `AppErrorHandler` ahora acepta `unknown` y normaliza rechazos que no sean instancias de `Error`.
- Se retiró `zone.js` de `angular.json`, `package.json` y `yarn.lock`. `yarn why zone.js` no encuentra
  el paquete y el build ya no genera un chunk `polyfills`.
- Con zoneless, la spec e2e confirma que el rechazo llega al handler, muestra snackbar y llama
  `AnalyticsService.sendToAnalytics('client_error: …')`. En el build de test, Analytics está
  desactivado por `useEmulators`, por lo que el servicio lo informa como warning y no envía datos a
  Google.
- Verificación final: build **1.76 MB** (−0.04 MB respecto al baseline), unit **25 ficheros / 145
  tests**, lint limpio, e2e **25/25**, regresión repetida **3/3** y `yarn install --frozen-lockfile`
  correcto.

## 3. Contexto y comportamiento esperado

Con Zone.js, `ZoneAwarePromise` reemplaza `window.Promise`. En el comportamiento observado y
documentado en #87, el evento nativo `unhandledrejection` no llega al listener global de Angular
debido a un bug en el puente de Zone.js. Como `provideBrowserGlobalErrorListeners()` escucha ese
evento nativo, un Promise rechazado sin `.catch` no produce snackbar ni evento `client_error` en
Analytics.

Al ejecutar sin Zone.js, el navegador puede emitir `unhandledrejection`; F4 confirma que Angular lo
procesa y que el error termina en `AppErrorHandler`. También se verificó que los cambios asíncronos
de la aplicación siguen notificando correctamente la UI.

## 4. Criterios de aceptación

- [x] La app funciona sin Zone.js cargado ni proveedores que fuercen el modo basado en Zone.js.
- [x] Build, tests, lint y e2e pasan.
- [x] Los flujos asíncronos y formularios siguen actualizando la UI.
- [x] Un Promise rechazado sin catch llega a `AppErrorHandler`, muestra snackbar y llama a
      `sendToAnalytics` con `client_error` (el envío real está desactivado en el entorno de emuladores).
- [x] El resultado y su relación con #87 quedan documentados.
- [x] Se compara el tamaño del bundle con el baseline de F0.

## 5. Fases

### F0 — Baseline

- Registrar resultados actuales de `yarn build`, `yarn test --watch=false`, `yarn lint` y `yarn e2e`.
- Anotar el tamaño actual del bundle.
- Registrar el comportamiento actual de un Promise rechazado sin catch.

### F1 — Auditoría de dependencias de Zone.js

- Revisar el uso de `NgZone` en `AppErrorHandler`.
- Auditar cambios asíncronos de estado: formularios reactivos/CVA, callbacks de Firebase,
  suscripciones RxJS y timers.
- Añadir un test de regresión para un Promise rechazado sin catch y verificar que llega a
  `AppErrorHandler`.

### F2 — Migración progresiva a zoneless

- Verificar el comportamiento por defecto de zoneless en Angular 22.2.x y quitar
  `provideZoneChangeDetection()` de `src/main.ts`.
- Corregir los flujos que dependan de detección de cambios implícita. Usar señales, `AsyncPipe` o
  `ChangeDetectorRef.markForCheck()` según corresponda.
- Revisar y adaptar `AppErrorHandler` sin depender de `NgZone.run()` para actualizar la UI.

### F3 — Retirar Zone.js del proyecto

- Quitar `zone.js` de `angular.json`.
- Eliminar la dependencia `zone.js` de `package.json` y actualizar `yarn.lock`.
- Confirmar que Zone.js no se carga en la aplicación ni en los tests.

### F4 — Verificación funcional

- Ejecutar `yarn install --frozen-lockfile`, `yarn build`, `yarn test --watch=false` y `yarn lint`.
- Ejecutar `yarn e2e` y repetir la regresión zoneless con `--repeat-each=3` para comprobar estabilidad.
- Hacer smoke de login/logout, navegación, formularios, validación, subida de imagen, CRUD y
  búsqueda/filtros.
- Confirmar que un Promise rechazado sin catch llega a `AppErrorHandler`, muestra snackbar y
  registra `client_error`.
- Comparar el tamaño del bundle con F0 y documentar el resultado.

## 6. Riesgos y fuera de alcance

- Los formularios reactivos no siempre notifican cambios de vista por sí mismos en zoneless.
- Los callbacks asíncronos de Firebase y los CVA personalizados podrían requerir notificar
  explícitamente los cambios de UI.
- La migración puede revelar otros comportamientos que dependían de los ticks implícitos de Zone.js.
- Fuera de alcance: monkey-patchear APIs privadas de Zone.js, cambiar la versión de Angular o
  resolver el bug upstream para aplicaciones que sigan usando Zone.js.

## 7. Esfuerzo

**M** — Angular ya soporta zoneless y el proyecto usa OnPush/señales, pero hay que auditar y probar
los flujos asíncronos y formularios.

## 8. Comandos de verificación

```bash
yarn install --frozen-lockfile
yarn build
yarn test --watch=false
yarn lint
yarn e2e
```
