# D'Madrugada

Web de pedidos para **D'Madrugada**, delivery nocturno en Chiclayo, Perú
(9:00 PM – 4:30 AM).

**El menú es la home**: al entrar se pide, sin scroll de marketing previo.

## Stack

Next.js 16 (App Router) · React · TypeScript strict · Tailwind CSS v4 · Zod

## Comandos

```bash
npm run dev         # http://localhost:3000
npm run typecheck   # tsc --noEmit
npm run lint        # eslint .
npm run test        # node --test sobre lib/**/*.test.ts
npm run check       # typecheck + lint + test + build
```

## Reglas del proyecto

Dos que conviene saber antes de tocar código:

- **El monto se calcula siempre en el servidor.** El cliente envía qué producto
  y qué opciones, nunca precios. `lib/order/compute.ts` los recalcula desde el
  catálogo y está marcado `server-only`.
- **El dinero son céntimos enteros**, nunca floats de soles. Se formatea solo al
  renderizar.

El detalle completo —incluidas las trampas de Safari/iOS y las reglas de
contraste medidas— está en [`CLAUDE.md`](./CLAUDE.md).

## Estado

Proyecto en desarrollo. No hay persistencia todavía: el pedido se calcula y se
envía por WhatsApp. El catálogo, las zonas de reparto y los datos del aviso de
privacidad están marcados `[confirmar]` y deben reemplazarse por los reales
antes de publicar el sitio.

---

Creado por [Mauricio Soto](https://mauriciosoto.vercel.app/).
