import type { Menu, ModifierGroup } from "./types";
import { soles } from "./pricing";

/**
 * ⚠️ CARTA DE EJEMPLO — no es la carta real de D'Madrugada.
 *
 * Dish names and prices are carried over from v1, which marked them
 * "[draft — confirmar]". The MODIFIERS are new and are the point of this file:
 * they exercise every shape the engine supports so the UI can be built and
 * tested before the real menu arrives.
 *
 * When the POS API lands, this module is replaced by a `PosCatalog` that
 * implements the same `CatalogSource` port. Nothing else changes.
 *
 * TODO(negocio): reemplazar nombres, precios y agregados por la carta real.
 */

// ---------------------------------------------------------------------------
// Shared modifier groups. Reused across products so a price change happens once.
// ---------------------------------------------------------------------------

/** Free sauces, pick up to 3. The classic "cremas" of a Peruvian menu. */
const cremas: ModifierGroup = {
  id: "cremas",
  label: "Cremas",
  min: 0,
  max: 3,
  options: [
    { id: "mayonesa", label: "Mayonesa", priceDelta: 0 },
    { id: "ketchup", label: "Ketchup", priceDelta: 0 },
    { id: "mostaza", label: "Mostaza", priceDelta: 0 },
    { id: "aji", label: "Ají de la casa", priceDelta: 0 },
    { id: "tartara", label: "Tártara", priceDelta: soles(1) },
  ],
};

/** Drink bundled into a combo — required, but every option costs nothing. */
const bebidaIncluida: ModifierGroup = {
  id: "bebida-incluida",
  label: "Tu bebida incluida",
  min: 1,
  max: 1,
  options: [
    { id: "inca-kola", label: "Inca Kola", priceDelta: 0 },
    { id: "coca-cola", label: "Coca Cola", priceDelta: 0 },
    { id: "sprite", label: "Sprite", priceDelta: 0 },
    { id: "chicha", label: "Chicha morada", priceDelta: 0 },
  ],
};

export const MENU: Menu = {
  categories: [
    { id: "alitas", label: "Alitas", blurb: "Crocantes, en la salsa que elijas" },
    { id: "broaster", label: "Broaster", blurb: "Dorado y calientito" },
    { id: "chaufas", label: "Chaufas & Arroces", blurb: "Directo del wok" },
    { id: "salchipapas", label: "Salchipapas & Piqueos" },
    { id: "hamburguesas", label: "Hamburguesas" },
    { id: "bebidas", label: "Bebidas", blurb: "Bien heladas" },
  ],

  products: [
    // ---------------------------------------------------------------- ALITAS
    {
      id: "alitas-8",
      categoryId: "alitas",
      name: "Alitas x8",
      desc: "Crocantes por fuera, jugosas por dentro.",
      basePrice: soles(18),
      tag: "top",
      groups: [
        {
          id: "salsa",
          label: "Elige tu salsa",
          min: 1,
          max: 1,
          options: [
            { id: "bbq", label: "BBQ", priceDelta: 0 },
            { id: "honey-mustard", label: "Honey Mustard", priceDelta: 0 },
            { id: "buffalo", label: "Buffalo", priceDelta: 0 },
            { id: "acevichada", label: "Acevichada", priceDelta: soles(2) },
            { id: "maracuya", label: "Maracuyá picante", priceDelta: soles(2) },
          ],
        },
        {
          id: "alitas-extras",
          label: "Agregados",
          min: 0,
          max: 3,
          options: [
            { id: "papas", label: "Papas fritas", priceDelta: soles(5) },
            { id: "mas-alitas", label: "4 alitas más", priceDelta: soles(8) },
            { id: "queso", label: "Queso derretido", priceDelta: soles(3) },
          ],
        },
        cremas,
      ],
    },
    {
      id: "combo-alitas",
      categoryId: "alitas",
      name: "Combo alitas + papas",
      desc: "8 alitas, papas y tu bebida.",
      basePrice: soles(22),
      tag: "top",
      groups: [
        {
          id: "salsa",
          label: "Elige tu salsa",
          min: 1,
          max: 1,
          options: [
            { id: "bbq", label: "BBQ", priceDelta: 0 },
            { id: "honey-mustard", label: "Honey Mustard", priceDelta: 0 },
            { id: "buffalo", label: "Buffalo", priceDelta: 0 },
          ],
        },
        bebidaIncluida,
        cremas,
      ],
    },

    // -------------------------------------------------------------- BROASTER
    {
      id: "broaster-cuarto",
      categoryId: "broaster",
      name: "¼ Broaster + papas",
      desc: "Dorado, caliente, sin excusas.",
      basePrice: soles(16),
      tag: "top",
      groups: [
        {
          id: "presa",
          label: "Elige tu presa",
          min: 1,
          max: 1,
          options: [
            { id: "pierna", label: "Pierna", priceDelta: 0 },
            { id: "pecho", label: "Pecho", priceDelta: soles(2) },
            { id: "ala", label: "Ala", priceDelta: 0 },
          ],
        },
        cremas,
      ],
    },
    {
      id: "broaster-octavo",
      categoryId: "broaster",
      name: "⅛ Broaster",
      desc: "El clásico para el antojo exacto.",
      basePrice: soles(10),
      groups: [cremas],
    },
    {
      id: "combo-familiar",
      categoryId: "broaster",
      name: "Combo familiar",
      desc: "Broaster, papas y gaseosa de litro.",
      basePrice: soles(45),
      groups: [
        {
          id: "gaseosa-litro",
          label: "Tu gaseosa de 1L",
          min: 1,
          max: 1,
          options: [
            { id: "inca-kola", label: "Inca Kola", priceDelta: 0 },
            { id: "coca-cola", label: "Coca Cola", priceDelta: 0 },
            { id: "sprite", label: "Sprite", priceDelta: 0 },
          ],
        },
        cremas,
      ],
    },

    // --------------------------------------------------------------- CHAUFAS
    {
      id: "chaufa-pollo",
      categoryId: "chaufas",
      name: "Chaufa de pollo",
      desc: "El wok que salva la madrugada.",
      basePrice: soles(15),
      tag: "top",
      groups: [
        {
          id: "tamano",
          label: "Tamaño",
          min: 1,
          max: 1,
          options: [
            { id: "personal", label: "Personal", priceDelta: 0 },
            { id: "familiar", label: "Familiar", priceDelta: soles(12) },
          ],
        },
        {
          id: "chaufa-extras",
          label: "Agregados",
          min: 0,
          max: 4,
          options: [
            { id: "huevo", label: "Huevo frito", priceDelta: soles(2) },
            { id: "tocino", label: "Tocino", priceDelta: soles(4) },
            { id: "chancho", label: "Chancho", priceDelta: soles(4) },
            { id: "camaron", label: "Camarones", priceDelta: soles(7) },
          ],
        },
      ],
    },
    {
      id: "chaufa-mixto",
      categoryId: "chaufas",
      name: "Chaufa mixto",
      desc: "Pollo, carne y chancho al wok.",
      basePrice: soles(18),
      groups: [
        {
          id: "tamano",
          label: "Tamaño",
          min: 1,
          max: 1,
          options: [
            { id: "personal", label: "Personal", priceDelta: 0 },
            { id: "familiar", label: "Familiar", priceDelta: soles(12) },
          ],
        },
      ],
    },
    {
      id: "aeropuerto",
      categoryId: "chaufas",
      name: "Aeropuerto",
      desc: "Chaufa y tallarín saltado en un solo plato.",
      basePrice: soles(17),
      groups: [
        {
          id: "tamano",
          label: "Tamaño",
          min: 1,
          max: 1,
          options: [
            { id: "personal", label: "Personal", priceDelta: 0 },
            { id: "familiar", label: "Familiar", priceDelta: soles(13) },
          ],
        },
      ],
    },

    // ----------------------------------------------------------- SALCHIPAPAS
    {
      id: "salchipapa-clasica",
      categoryId: "salchipapas",
      name: "Salchipapa clásica",
      desc: "Papa dorada, salchicha y cremas.",
      basePrice: soles(12),
      groups: [
        {
          id: "salchi-extras",
          label: "Agregados",
          min: 0,
          max: 4,
          options: [
            { id: "huevo", label: "Huevo frito", priceDelta: soles(2) },
            { id: "queso", label: "Queso derretido", priceDelta: soles(3) },
            { id: "salchicha", label: "Doble salchicha", priceDelta: soles(4) },
            { id: "pollo", label: "Trozos de pollo", priceDelta: soles(6) },
          ],
        },
        cremas,
      ],
    },
    {
      id: "salchipapa-dmadrugada",
      categoryId: "salchipapas",
      name: "Salchipapa D'Madrugada",
      desc: "Con todo: huevo, queso y más.",
      basePrice: soles(18),
      tag: "top",
      groups: [cremas],
    },
    {
      id: "mollejitas",
      categoryId: "salchipapas",
      name: "Mollejitas",
      desc: "Doraditas y bien sazonadas.",
      basePrice: soles(15),
      groups: [cremas],
    },
    {
      id: "papa-rellena",
      categoryId: "salchipapas",
      name: "Papa rellena",
      desc: "Rellena de carne, para el camino.",
      basePrice: soles(8),
    },

    // -------------------------------------------------------- HAMBURGUESAS
    {
      id: "hamburguesa-clasica",
      categoryId: "hamburguesas",
      name: "Hamburguesa clásica",
      desc: "Carne, queso, huevo y papas al hilo.",
      basePrice: soles(12),
      groups: [
        {
          id: "burger-extras",
          label: "Agregados",
          min: 0,
          max: 5,
          options: [
            { id: "carne", label: "Carne extra", priceDelta: soles(5) },
            { id: "queso", label: "Queso extra", priceDelta: soles(3), maxPerLine: 2 },
            { id: "tocino", label: "Tocino", priceDelta: soles(4) },
            { id: "huevo", label: "Huevo", priceDelta: soles(2) },
            { id: "palta", label: "Palta", priceDelta: soles(3) },
          ],
        },
        {
          id: "sin",
          label: "Quitar ingredientes",
          min: 0,
          max: 4,
          options: [
            { id: "sin-cebolla", label: "Sin cebolla", priceDelta: 0 },
            { id: "sin-tomate", label: "Sin tomate", priceDelta: 0 },
            { id: "sin-lechuga", label: "Sin lechuga", priceDelta: 0 },
            { id: "sin-huevo", label: "Sin huevo", priceDelta: 0 },
          ],
        },
      ],
    },
    {
      id: "hamburguesa-dmadrugada",
      categoryId: "hamburguesas",
      name: "Hamburguesa D'Madrugada",
      desc: "Doble carne para el hambre real.",
      basePrice: soles(14),
      tag: "top",
      groups: [
        {
          id: "burger-extras",
          label: "Agregados",
          min: 0,
          max: 5,
          options: [
            { id: "queso", label: "Queso extra", priceDelta: soles(3), maxPerLine: 2 },
            { id: "tocino", label: "Tocino", priceDelta: soles(4) },
            { id: "huevo", label: "Huevo", priceDelta: soles(2) },
            { id: "palta", label: "Palta", priceDelta: soles(3) },
          ],
        },
      ],
    },
    {
      id: "royal",
      categoryId: "hamburguesas",
      name: "Royal",
      desc: "Doble queso y tocino crocante.",
      basePrice: soles(16),
    },

    // -------------------------------------------------------------- BEBIDAS
    // No groups → these add to the cart in a single tap from the menu.
    {
      id: "gaseosa-personal",
      categoryId: "bebidas",
      name: "Gaseosa personal",
      desc: "Bien helada, cualquier sabor.",
      basePrice: soles(5),
      groups: [
        {
          id: "sabor",
          label: "Sabor",
          min: 1,
          max: 1,
          options: [
            { id: "inca-kola", label: "Inca Kola", priceDelta: 0 },
            { id: "coca-cola", label: "Coca Cola", priceDelta: 0 },
            { id: "sprite", label: "Sprite", priceDelta: 0 },
            { id: "fanta", label: "Fanta", priceDelta: 0 },
          ],
        },
      ],
    },
    {
      id: "gaseosa-litro",
      categoryId: "bebidas",
      name: "Gaseosa 1L",
      desc: "Para compartir la trasnochada.",
      basePrice: soles(9),
      groups: [
        {
          id: "sabor",
          label: "Sabor",
          min: 1,
          max: 1,
          options: [
            { id: "inca-kola", label: "Inca Kola", priceDelta: 0 },
            { id: "coca-cola", label: "Coca Cola", priceDelta: 0 },
            { id: "sprite", label: "Sprite", priceDelta: 0 },
          ],
        },
      ],
    },
    {
      id: "chicha",
      categoryId: "bebidas",
      name: "Chicha morada",
      desc: "De la casa, bien fresca.",
      basePrice: soles(6),
    },
    {
      id: "agua",
      categoryId: "bebidas",
      name: "Agua mineral",
      desc: "Con o sin gas.",
      basePrice: soles(3),
      groups: [
        {
          id: "gas",
          label: "¿Con gas?",
          min: 1,
          max: 1,
          options: [
            { id: "sin-gas", label: "Sin gas", priceDelta: 0 },
            { id: "con-gas", label: "Con gas", priceDelta: 0 },
          ],
        },
      ],
    },
  ],
};

export function productById(id: string) {
  return MENU.products.find((p) => p.id === id);
}

export function productsByCategory(categoryId: string) {
  return MENU.products.filter((p) => p.categoryId === categoryId);
}
