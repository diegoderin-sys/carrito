/* Catálogo de AEROBURGER.
   Insumos, productos y recetas salen de fuentes/insumos.csv,
   productos.csv y recetas.csv. No hay precios inventados.
   El agua no estaba en productos.csv: se vende a $4000 (B01)
   y descuenta 1 unidad de I20.
   Factores tal cual la planilla: el pan kalis rinde 48 panes
   por compra y las papas rinden 5000 gr por compra. */

window.CATALOGO = {
  insumos: [
    { id: "I01", nombre: "Hamburguesa (carne picada)", rubro: "Carnes y proteínas", unidadCompra: "kg", factor: 1000, unidadUso: "gr" },
    { id: "I02", nombre: "Bondiola", rubro: "Carnes y proteínas", unidadCompra: "kg", factor: 1000, unidadUso: "gr" },
    { id: "I03", nombre: "Carne para churrasco", rubro: "Carnes y proteínas", unidadCompra: "kg", factor: 1000, unidadUso: "gr" },
    { id: "I04", nombre: "Salchicha", rubro: "Carnes y proteínas", unidadCompra: "blister", factor: 6, unidadUso: "unidad" },
    { id: "I05", nombre: "Pan kalis (hamburguesa)", rubro: "Panes", unidadCompra: "unidad", factor: 48, unidadUso: "unidad" },
    { id: "I06", nombre: "Pan Pancho", rubro: "Panes", unidadCompra: "unidad", factor: 6, unidadUso: "unidad" },
    { id: "I07", nombre: "Queso", rubro: "Fiambres y quesos", unidadCompra: "barra", factor: 140, unidadUso: "feta" },
    { id: "I08", nombre: "Jamón", rubro: "Fiambres y quesos", unidadCompra: "barra", factor: 140, unidadUso: "feta" },
    { id: "I09", nombre: "Huevo", rubro: "Huevos y verduras", unidadCompra: "maple", factor: 30, unidadUso: "unidad" },
    { id: "I10", nombre: "Lechuga", rubro: "Huevos y verduras", unidadCompra: "kg", factor: 1000, unidadUso: "gr" },
    { id: "I11", nombre: "Tomate", rubro: "Huevos y verduras", unidadCompra: "kg", factor: 1000, unidadUso: "gr" },
    { id: "I12", nombre: "Cebolla", rubro: "Huevos y verduras", unidadCompra: "kg", factor: 1000, unidadUso: "gr" },
    { id: "I13", nombre: "Papas", rubro: "Papas, aceite y salsas", unidadCompra: "kg", factor: 5000, unidadUso: "gr" },
    { id: "I14", nombre: "Aceite", rubro: "Papas, aceite y salsas", unidadCompra: "litro", factor: 1000, unidadUso: "ml" },
    { id: "I15", nombre: "Salsa (porción)", rubro: "Papas, aceite y salsas", unidadCompra: "envase", factor: 150, unidadUso: "porción" },
    { id: "I17", nombre: "Packaging sándwich", rubro: "Packaging y descartables", unidadCompra: "pack", factor: 1, unidadUso: "unidad" },
    { id: "I18", nombre: "Packaging papas", rubro: "Packaging y descartables", unidadCompra: "pack", factor: 1, unidadUso: "unidad" },
    { id: "I19", nombre: "Servilleta", rubro: "Packaging y descartables", unidadCompra: "unidad", factor: 1, unidadUso: "unidad" },
    { id: "I20", nombre: "Agua 500 ml", rubro: "Bebidas", unidadCompra: "pack", factor: 6, unidadUso: "unidad" },
    { id: "I21", nombre: "Coca", rubro: "Bebidas", unidadCompra: "pack", factor: 6, unidadUso: "unidad" },
    { id: "I22", nombre: "Coca Zero", rubro: "Bebidas", unidadCompra: "pack", factor: 6, unidadUso: "unidad" },
    { id: "I23", nombre: "Sprite", rubro: "Bebidas", unidadCompra: "pack", factor: 6, unidadUso: "unidad" },
    { id: "I24", nombre: "Fanta", rubro: "Bebidas", unidadCompra: "pack", factor: 6, unidadUso: "unidad" },
    { id: "I29", nombre: "Monster mango", rubro: "Bebidas", unidadCompra: "pack", factor: 6, unidadUso: "unidad" },
    { id: "I30", nombre: "Monster Energy", rubro: "Bebidas", unidadCompra: "pack", factor: 6, unidadUso: "unidad" },
    { id: "I35", nombre: "Monster watermelon", rubro: "Bebidas", unidadCompra: "pack", factor: 6, unidadUso: "unidad" }
  ],

  productos: [
    { id: "S01", nombre: "Hamburguesa casera sola", rubro: "Sándwiches", precio: 10000 },
    { id: "S02", nombre: "Hamburguesa casera completa", rubro: "Sándwiches", precio: 12000 },
    { id: "S03", nombre: "Hamburguesa casera re completa", rubro: "Sándwiches", precio: 15000 },
    { id: "S04", nombre: "Hamburguesa casera casa", rubro: "Sándwiches", precio: 15000 },
    { id: "S05", nombre: "Bondiola sola", rubro: "Sándwiches", precio: 10000 },
    { id: "S06", nombre: "Bondiola completa", rubro: "Sándwiches", precio: 12000 },
    { id: "S07", nombre: "Bondiola re completa", rubro: "Sándwiches", precio: 15000 },
    { id: "S08", nombre: "Bondiola casa", rubro: "Sándwiches", precio: 15000 },
    { id: "S09", nombre: "Churrasco sola", rubro: "Sándwiches", precio: 10000 },
    { id: "S10", nombre: "Churrasco completa", rubro: "Sándwiches", precio: 12000 },
    { id: "S11", nombre: "Churrasco re completa", rubro: "Sándwiches", precio: 15000 },
    { id: "S12", nombre: "Churrasco casa", rubro: "Sándwiches", precio: 15000 },
    { id: "PN01", nombre: "Pancho solo", rubro: "Pancho", precio: 4000 },
    { id: "PF01", nombre: "Papas fritas (porción)", rubro: "Papas", precio: 4000 },
    { id: "B01", nombre: "Agua 500 ml", rubro: "Bebidas", precio: 4000 },
    { id: "B02", nombre: "Coca", rubro: "Bebidas", precio: 4000 },
    { id: "B03", nombre: "Coca Zero", rubro: "Bebidas", precio: 4000 },
    { id: "B04", nombre: "Sprite", rubro: "Bebidas", precio: 4000 },
    { id: "B05", nombre: "Fanta", rubro: "Bebidas", precio: 4000 },
    { id: "B06", nombre: "Monster mango", rubro: "Bebidas", precio: 5000 },
    { id: "B07", nombre: "Monster Energy", rubro: "Bebidas", precio: 5000 },
    { id: "B08", nombre: "Monster watermelon", rubro: "Bebidas", precio: 5000 }
  ],

  /* Cantidad por porción, en la unidad de uso del insumo.
     Las bebidas no están en recetas.csv: 1 unidad del insumo vinculado. */
  recetas: {
    S01: [
      { insumoId: "I05", cantidad: 1 },
      { insumoId: "I01", cantidad: 120 },
      { insumoId: "I17", cantidad: 1 },
      { insumoId: "I19", cantidad: 1 }
    ],
    S02: [
      { insumoId: "I05", cantidad: 1 },
      { insumoId: "I01", cantidad: 120 },
      { insumoId: "I17", cantidad: 1 },
      { insumoId: "I19", cantidad: 1 },
      { insumoId: "I10", cantidad: 20 },
      { insumoId: "I11", cantidad: 30 },
      { insumoId: "I08", cantidad: 1 },
      { insumoId: "I07", cantidad: 2 }
    ],
    S03: [
      { insumoId: "I05", cantidad: 1 },
      { insumoId: "I01", cantidad: 120 },
      { insumoId: "I17", cantidad: 1 },
      { insumoId: "I19", cantidad: 1 },
      { insumoId: "I10", cantidad: 20 },
      { insumoId: "I11", cantidad: 30 },
      { insumoId: "I08", cantidad: 1 },
      { insumoId: "I07", cantidad: 2 },
      { insumoId: "I09", cantidad: 1 },
      { insumoId: "I12", cantidad: 15 }
    ],
    S04: [
      { insumoId: "I05", cantidad: 1 },
      { insumoId: "I01", cantidad: 120 },
      { insumoId: "I12", cantidad: 15 },
      { insumoId: "I07", cantidad: 2 },
      { insumoId: "I09", cantidad: 1 },
      { insumoId: "I17", cantidad: 1 },
      { insumoId: "I19", cantidad: 1 }
    ],
    S05: [
      { insumoId: "I05", cantidad: 1 },
      { insumoId: "I02", cantidad: 120 },
      { insumoId: "I17", cantidad: 1 },
      { insumoId: "I19", cantidad: 1 }
    ],
    S06: [
      { insumoId: "I05", cantidad: 1 },
      { insumoId: "I02", cantidad: 120 },
      { insumoId: "I17", cantidad: 1 },
      { insumoId: "I19", cantidad: 1 },
      { insumoId: "I10", cantidad: 20 },
      { insumoId: "I11", cantidad: 30 },
      { insumoId: "I08", cantidad: 1 },
      { insumoId: "I07", cantidad: 2 }
    ],
    S07: [
      { insumoId: "I05", cantidad: 1 },
      { insumoId: "I02", cantidad: 120 },
      { insumoId: "I17", cantidad: 1 },
      { insumoId: "I19", cantidad: 1 },
      { insumoId: "I10", cantidad: 20 },
      { insumoId: "I11", cantidad: 30 },
      { insumoId: "I08", cantidad: 1 },
      { insumoId: "I07", cantidad: 2 },
      { insumoId: "I09", cantidad: 1 },
      { insumoId: "I12", cantidad: 15 }
    ],
    S08: [
      { insumoId: "I05", cantidad: 1 },
      { insumoId: "I02", cantidad: 120 },
      { insumoId: "I12", cantidad: 15 },
      { insumoId: "I07", cantidad: 2 },
      { insumoId: "I09", cantidad: 1 },
      { insumoId: "I17", cantidad: 1 },
      { insumoId: "I19", cantidad: 1 }
    ],
    S09: [
      { insumoId: "I05", cantidad: 1 },
      { insumoId: "I03", cantidad: 120 },
      { insumoId: "I17", cantidad: 1 },
      { insumoId: "I19", cantidad: 1 }
    ],
    S10: [
      { insumoId: "I05", cantidad: 1 },
      { insumoId: "I03", cantidad: 120 },
      { insumoId: "I17", cantidad: 1 },
      { insumoId: "I19", cantidad: 1 },
      { insumoId: "I10", cantidad: 20 },
      { insumoId: "I11", cantidad: 30 },
      { insumoId: "I08", cantidad: 1 },
      { insumoId: "I07", cantidad: 2 }
    ],
    S11: [
      { insumoId: "I05", cantidad: 1 },
      { insumoId: "I03", cantidad: 120 },
      { insumoId: "I17", cantidad: 1 },
      { insumoId: "I19", cantidad: 1 },
      { insumoId: "I10", cantidad: 20 },
      { insumoId: "I11", cantidad: 30 },
      { insumoId: "I08", cantidad: 1 },
      { insumoId: "I07", cantidad: 2 },
      { insumoId: "I09", cantidad: 1 },
      { insumoId: "I12", cantidad: 15 }
    ],
    S12: [
      { insumoId: "I05", cantidad: 1 },
      { insumoId: "I03", cantidad: 120 },
      { insumoId: "I12", cantidad: 15 },
      { insumoId: "I07", cantidad: 2 },
      { insumoId: "I09", cantidad: 1 },
      { insumoId: "I17", cantidad: 1 },
      { insumoId: "I19", cantidad: 1 }
    ],
    PN01: [
      { insumoId: "I06", cantidad: 1 },
      { insumoId: "I04", cantidad: 1 },
      { insumoId: "I17", cantidad: 1 },
      { insumoId: "I19", cantidad: 1 }
    ],
    PF01: [
      { insumoId: "I13", cantidad: 120 },
      { insumoId: "I14", cantidad: 60 },
      { insumoId: "I18", cantidad: 1 },
      { insumoId: "I15", cantidad: 1 },
      { insumoId: "I19", cantidad: 1 }
    ],
    B01: [{ insumoId: "I20", cantidad: 1 }],
    B02: [{ insumoId: "I21", cantidad: 1 }],
    B03: [{ insumoId: "I22", cantidad: 1 }],
    B04: [{ insumoId: "I23", cantidad: 1 }],
    B05: [{ insumoId: "I24", cantidad: 1 }],
    B06: [{ insumoId: "I29", cantidad: 1 }],
    B07: [{ insumoId: "I30", cantidad: 1 }],
    B08: [{ insumoId: "I35", cantidad: 1 }]
  }
};
