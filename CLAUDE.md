@AGENTS.md

# D'Madrugada v2 — web de pedidos

Delivery nocturno en Chiclayo, Perú (9:00 PM – 4:30 AM). **El menú es la home**:
al entrar se pide, sin scroll de marketing previo.

Reemplaza a `../dmadrugada-web` (v1), que era un sitio de marketing con carrito
bolted-on. No copies documentación ni patrones del v1 sin verificarlos — su
`CLAUDE.md` describe un tema oscuro que ya no existía cuando se escribió.

## Comandos

```bash
npm run dev         # http://localhost:3000
npm run typecheck   # tsc --noEmit
npm run lint        # eslint .  (next build YA NO lintea en Next 16)
npm run test        # node --test sobre lib/**/*.test.ts
npm run check       # typecheck + lint + test + build
npm run voice:agent # crea/actualiza el agente ElevenLabs + sus 7 tools (--dev: llamadas de 3 min)
npm run voice:tools # imprime el JSON de tools + prompt sin tocar nada
npm run voice:digest# regenera el snapshot de la carta tras cambiar el catálogo
```

## Reglas que te van a morder

**El monto se calcula SIEMPRE en el servidor.** El cliente manda `productId`,
cantidad y selecciones — nunca precios. `lib/order/compute.ts` los recalcula
desde el catálogo vivo. Está marcado `server-only`: si un componente cliente lo
importa, el build falla, y eso es deliberado.

**El dinero es `Money` = céntimos enteros.** Nunca floats de soles: `12.10 + 3.30`
da `15.399999999999999`. Se formatea solo al renderizar, con `formatPrice`.

**La identidad de una línea de carrito es `lineKey()`**, no el nombre del
producto (así lo hacía v1 y colapsaba todas las variantes en una fila). La clave
ordena las selecciones canónicamente: sin ese `sort`, elegir queso→tocino y
tocino→queso generarían dos líneas para el mismo plato.

**`validateSelections` recorre la ENTRADA, no solo el esquema.** Iterar únicamente
sobre los grupos del producto dejaba pasar en silencio selecciones de otros
productos. Hay tests de regresión para esto.

**Contraste — medido, no estimado:**

| Uso | Token | Ratio |
|---|---|---|
| Bordes, iconos, texto ≥24px | `blue` #0074FF | 4.25 ✅ solo UI |
| **Todo texto normal azul** | `blue-ink` #0A57C2 | 6.66 ✅ |
| Fondos azules con texto blanco | `blue-deep` #005FD6 | 5.82 ✅ |
| Relleno de acento | `amber` #FFBE00 | 1.66 ❌ **nunca texto** |
| Botón WhatsApp | `wa` + texto `ink` | 8.32 ✅ (con blanco: 1.98 ❌) |

`blue` sobre blanco **falla AA para texto normal**. axe lo detectó en el logo.

**Safari/iOS:**
- El scroll lock congela el body con `position: fixed` (`lib/scroll-lock.ts`).
  `overflow: hidden` solo no basta en iOS.
- **Bloquear ANTES de `showModal()`**: fijar el body desplaza a sus hijos, y el
  `<dialog>` es uno. Al revés, el sheet aparece corrido por el scrollY de la página.
- `focus({ preventScroll: true })` siempre dentro del sheet.
- Inputs a **16px mínimo** o iOS hace zoom. Nunca `maximum-scale=1` (viola WCAG).
- Alturas de sheet en `.sheet-shell` (CSS plano), no con `h-[100vh] h-[100dvh]`:
  son dos clases distintas y gana la del stylesheet, no la del atributo.

**Next 16:** `params` y `searchParams` son promesas (`await`). `next lint` no
existe. `themeColor` y `viewportFit` van en el export `viewport`, no en `metadata`.

## Asistente de voz (ElevenLabs Agents)

La spec completa vive en `../nuevo/docs/` (docs 04, 05, 08). Reglas que muerden:

**El puente imperativo es sagrado.** El SDK registra client tools UNA vez, pero
`setQty`/`remove` del store cambian de identidad con `lines`. Por eso el SDK
solo recibe envoltorios estables `(args) => invoke(name, args)` y `VoiceProvider`
reinscribe handlers frescos con un `useEffect` SIN deps. "Simplificar" pasando
callbacks directo al SDK resucita el bug de closures rancios (doc 11, riesgo #6).

**`cart-adapter.ts` no calcula dinero.** Todo importe sale de
`unitPrice`/`lineTotal`/`cartSubtotal` de `pricing.ts` y solo se FORMATEA con
`speakPrice`. Al modelo nunca le llegan dígitos: solo campos `_hablado`.

**No existe tool de confirmar pedido** — y `schemas.test.ts` lo hace cumplir.
La acción terminal del agente es resaltar `boton_confirmar`.

**El LLM nunca manda selectores CSS.** Solo el enum de `TARGETS` (targets.ts);
los ids parametrizados se validan contra el catálogo Y pasan por `CSS.escape`.

**Cambiar un precio del catálogo rompe `npm test`** hasta correr
`npm run voice:digest` (snapshot anti-deriva) y `npm run voice:agent`
(actualiza el prompt del agente vivo). Eso es deliberado.

**El dialecto JSON-schema de ElevenLabs es restringido** (422 en
`additionalProperties` y `maxItems`, verificado en vivo): solo viajan las claves
del allowlist en `schemas.ts`; la validación estricta la hace Zod en el handler.

**Consentimiento ANTES del primer `getUserMedia`** (Ley 29733, dato biométrico).
No se graba audio. Cambiar el texto del panel exige subir `CONSENT_VERSION`.

**Secretos**: `ELEVENLABS_API_KEY` solo en `.env.local` (server + scripts),
jamás `NEXT_PUBLIC_`. `VOICE_ENABLED=false` es el kill switch (503 → el FAB
avisa "voz no disponible"). En webviews de Instagram/TikTok el FAB muestra
fallback, nunca falla mudo (`lib/webview.ts`).

## Estructura

| Ruta | Dueño |
|---|---|
| `lib/catalog/` | Tipos, catálogo local, precios, `lineKey`, validación |
| `lib/cart/` | Store (Context + localStorage validado con Zod) |
| `lib/auth/` | Cuenta demo (Context + localStorage, fixtures en `demo.ts` — sin BD aún) |
| `lib/order/` | Esquemas Zod, cálculo server-side, mensaje de WhatsApp |
| `lib/payments/` | `PaymentProvider` + adaptadores sin credenciales |
| `lib/voice/` | Asistente de voz: targets, bridge, handlers, cart-adapter, prompt, schemas |
| `lib/voice/adapters/elevenlabs.ts` | ÚNICO archivo que importa `@elevenlabs/*` (corte de portabilidad) |
| `components/voice/` | VoiceProvider (orquestación), FAB, consentimiento, transcripción |
| `app/api/voice/session/` | Signed URL + saludo contextual + variables dinámicas |
| `scripts/` | `elevenlabs-agent.ts` (agente+tools vía API), `update-menu-digest.ts` |
| `lib/hours.ts` | Horario que cruza medianoche + política de local cerrado |
| `lib/zones.ts` | Zonas de Chiclayo y tarifas |

## Datos pendientes de confirmar

Marcados `[confirmar]` en el código. **La carta actual es de ejemplo** — nombres,
precios y agregados hay que reemplazarlos por los reales. Igual las zonas, sus
tarifas y la cuenta Yape del negocio.

## Lo que aún no existe

No hay persistencia: el pedido se calcula y se envía por WhatsApp, no se guarda.
El negocio usa un POS externo cuya API se está negociando; cuando llegue será la
fuente de verdad de catálogo, pedidos, stock y comprobante electrónico. Por eso
las fronteras están desacopladas — enchufar el POS no debería tocar la UI.

Pasarela recomendada: **Culqi** (Yape 3.44%, acepta RUC 10, checkout embebible).
Yape en web es celular + código OTP que vence en 2 minutos, con app-switch: el
borrador del pedido tendrá que vivir en el servidor antes de mandar al usuario
a la app, porque iOS puede matar la página mientras está fuera.

Contenido en español, código y comentarios en inglés.
