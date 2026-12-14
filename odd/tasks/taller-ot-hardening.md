# Feature: Taller OT hardening

**Objetivo:** Endurecer el frontend PWA de gestión de órdenes antes de uso en producción con varios usuarios y datos de clientes.
**Rama:** `main` (trabajo directo, sin rama nueva; los commits van sobre main hasta que el usuario decida crear una feature branch)
**Estrategia de entrega:** `ask-on-risk` (default) — pedido antes de encadenar PR si supera ~400 líneas autorizadas.
**Runner de pruebas:** `node --test tests/*.test.mjs` (isolado, no lee credenciales de Supabase)

## Specs

S1. `deleteOrder` debe eliminar las fotos asociadas de Supabase Storage antes de borrar la fila de `work_orders`, sin dejar órfanas. ✅ Hecho
S2. `deleteSpecificPhoto` debe borrar la foto de Storage usando el path del archivo, no parseando frágilmente la URL pública. ✅ Hecho
S3. El Service Worker (`sw.js`) debe usar versionado de cache con mecanismo de actualización para no servir `index.html` viejo tras un despliegue. ✅ Hecho
S4. La configuración de Supabase (`SUPABASE_URL`, `SUPABASE_ANON_KEY`) no debe quedar hardcodeada con valores reales en el repositorio; preparar inyección por variable de entorno en el build/deploy. ✅ Hecho
S5. Validación de entrada del formulario de nueva orden (campos requeridos, teléfono, dominio) antes de enviar a Supabase. ✅ Hecho

## Tasks

| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 | S1 | inline | done | — |
| T2 | S2 | inline | done | — |
| T3 | S3 | inline | done | — |
| T4 | S4 | inline | done | — |
| T5 | S5 | inline | done | — |

## Log

L1. (Usuario) "ANALIZA EL CODIGO Y DAME TU OPINION" → análisis completo de index.html, sw.js, manifest.json, database/safe-order-operations.sql, docs/SETUP.md.
L2. (Usuario) "SI HAZLO" → implementar mejoras de hardening. Riesgo alto (datos, seguridad, contratos). Trabajo grande: feature document creado. No hay credenciales de Supabase disponibles para probar contra la BD real; los cambios de frontend se validan con pruebas estáticas y el suite de tests local aislado.
L3. T1: `deleteOrder` ahora obtiene las fotos de la orden, las borra de Supabase Storage y luego elimina la fila de BD. ✅
L4. T2: `deleteSpecificPhoto` extrae el path de Storage usando `new URL()` con regex de Supabase, con fallback a `split('/photos/')`. ✅
L5. T3: `sw.js` reescrito con `CACHE_NAME = 'taller-ot-v2'`, `skipWaiting()`, `clients.claim()`, limpieza de caches viejos en `activate`, y estrategia Cache-First para estáticos / Network-First para Supabase. ✅
L6. T4: Credenciales de Supabase reemplazadas por placeholders (`TU_PROYECTO.supabase.co`, `TU_CLAVE_ANON_AQUI`); agregada `loadSupabaseConfig()` que prioriza `window.__SUPABASE_CONFIG__` (inyectable en despliegue sin build step) con fallback a constantes. ✅
L7. T5: Agregada `validateOrderForm()` con validación de fecha, nombre, teléfono, dominio y novedades antes de enviar. ✅

## Riesgos abiertos / pendientes (requieren acceso a Supabase)

- Número de orden generado por cliente (`max+1`): posible colisión en concurrencia. Requiere RPC en BD o contador secuencial en Supabase.
- Bucket de fotos `photos` es público: URLs expuestas. Requiere bucket privado + signed URLs o políticas de Storage más estrictas.
- `deleteOrder` y `change_order_photos` RPC pueden competir por las mismas fotos si se usan ambos caminos.
- No se pudo probar contra Supabase real (no hay credenciales ni acceso al proyecto).
