/* Pantallas de AEROBURGER: ingreso, pedidos y reporte.
   El stock sale de sumar eventos. Una corrección es una anulación. */

const RUBROS = ["Sándwiches", "Pancho", "Papas", "Bebidas"];
const MEDIOS = [
  { id: "efectivo", nombre: "Efectivo" },
  { id: "qr", nombre: "QR" },
  { id: "tarjeta", nombre: "Tarjeta" }
];

let pantalla = sessionStorage.getItem("aeroburger-pantalla") || "pedidos";
let carrito = leerCarrito();
let ingreso = { insumoId: "", cantidad: "", fecha: "", nota: "" };
let guardando = false;
let pintado = 0;
let avisoTimer = 0;

function esc(valor) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function nuevoId() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function partesBA(fecha) {
  const formato = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  });
  const mapa = {};
  formato.formatToParts(fecha).forEach((parte) => {
    mapa[parte.type] = parte.value;
  });
  return mapa;
}

function fechaHoyBA(fecha) {
  const partes = partesBA(fecha || new Date());
  return `${partes.year}-${partes.month}-${partes.day}`;
}

function isoAhora(fecha) {
  const partes = partesBA(fecha || new Date());
  return `${partes.year}-${partes.month}-${partes.day}T${partes.hour}:${partes.minute}:${partes.second}-03:00`;
}

function diaDe(iso) {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return String(iso || "").slice(0, 10);
  return fechaHoyBA(fecha);
}

function horaCorta(iso) {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return "";
  const partes = partesBA(fecha);
  return `${partes.hour}:${partes.minute}`;
}

function desplazarDia(dia, cantidad) {
  const [anio, mes, numero] = dia.split("-").map(Number);
  const fecha = new Date(Date.UTC(anio, mes - 1, numero));
  fecha.setUTCDate(fecha.getUTCDate() + cantidad);
  return fecha.toISOString().slice(0, 10);
}

function formatoPrecio(valor) {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0
  }).format(valor || 0);
}

function formatoNumero(valor) {
  return new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(valor || 0);
}

function insumoPorId(id) {
  return CATALOGO.insumos.find((insumo) => insumo.id === id) || null;
}

function productoPorId(id) {
  return CATALOGO.productos.find((producto) => producto.id === id) || null;
}

function nombreMedio(id) {
  const medio = MEDIOS.find((item) => item.id === id);
  return medio ? medio.nombre : id;
}

function aUso(cantidad, factor) {
  return Math.round(cantidad * factor * 1000) / 1000;
}

function leerCantidad(texto) {
  const limpio = String(texto ?? "").trim().replace(/\s/g, "");
  if (!limpio) return NaN;
  const normal = limpio.includes(",") ? limpio.replace(/\./g, "").replace(",", ".") : limpio;
  return Number(normal);
}

function leerCarrito() {
  try {
    const datos = JSON.parse(sessionStorage.getItem("aeroburger-carrito") || "{}");
    if (!datos || typeof datos !== "object") return {};
    const limpio = {};
    Object.keys(datos).forEach((id) => {
      const cantidad = Number(datos[id]);
      if (cantidad > 0 && productoPorId(id)) limpio[id] = cantidad;
    });
    return limpio;
  } catch (error) {
    return {};
  }
}

function guardarCarrito() {
  sessionStorage.setItem("aeroburger-carrito", JSON.stringify(carrito));
}

function itemsDelCarrito() {
  return CATALOGO.productos.filter((producto) => carrito[producto.id] > 0).map((producto) => ({
    productoId: producto.id,
    nombre: producto.nombre,
    precio: producto.precio,
    cantidad: carrito[producto.id]
  }));
}

function totalCarrito(items) {
  return items.reduce((suma, item) => suma + item.precio * item.cantidad, 0);
}

function descuentosDeItems(items) {
  const mapa = new Map();
  items.forEach((item) => {
    const receta = CATALOGO.recetas[item.productoId] || [];
    receta.forEach((linea) => {
      mapa.set(linea.insumoId, (mapa.get(linea.insumoId) || 0) + linea.cantidad * item.cantidad);
    });
  });
  return Array.from(mapa, ([insumoId, cantidad]) => ({ insumoId, cantidad }));
}

function ventasAnuladas(eventos) {
  const ids = new Set();
  eventos.forEach((evento) => {
    if (evento.tipo === "anulacion") ids.add(evento.ventaId);
  });
  return ids;
}

function descuentosDeVenta(venta) {
  if (Array.isArray(venta.descuentos) && venta.descuentos.length) return venta.descuentos;
  return descuentosDeItems(venta.items || []);
}

function calcularStock(eventos) {
  const stock = {};
  CATALOGO.insumos.forEach((insumo) => {
    stock[insumo.id] = 0;
  });
  const anuladas = ventasAnuladas(eventos);
  eventos.forEach((evento) => {
    if (evento.tipo === "ingreso") {
      stock[evento.insumoId] = (stock[evento.insumoId] || 0) + Number(evento.cantidadUso || 0);
    } else if (evento.tipo === "venta" && !anuladas.has(evento.id)) {
      descuentosDeVenta(evento).forEach((linea) => {
        stock[linea.insumoId] = (stock[linea.insumoId] || 0) - Number(linea.cantidad || 0);
      });
    }
  });
  return stock;
}

function faltantes(items, eventos) {
  const faltaReceta = items.filter((item) => !CATALOGO.recetas[item.productoId]);
  if (faltaReceta.length) {
    return faltaReceta.map((item) => ({
      insumoId: "",
      texto: `A ${item.nombre} le falta la receta.`
    }));
  }
  const stock = calcularStock(eventos);
  return descuentosDeItems(items).filter((linea) => {
    const hay = stock[linea.insumoId] || 0;
    return hay + 0.0001 < linea.cantidad;
  }).map((linea) => {
    const insumo = insumoPorId(linea.insumoId);
    const hay = stock[linea.insumoId] || 0;
    return {
      insumoId: linea.insumoId,
      texto: `${insumo ? insumo.nombre : linea.insumoId}: hay ${formatoNumero(hay)} ${insumo ? insumo.unidadUso : ""}, hacen falta ${formatoNumero(linea.cantidad)}`
    };
  });
}

function ultimaVentaVigente(eventos) {
  const anuladas = ventasAnuladas(eventos);
  const ventas = eventos.filter((evento) => evento.tipo === "venta" && !anuladas.has(evento.id));
  return ventas.length ? ventas[ventas.length - 1] : null;
}

function armarReporte(eventos, dia) {
  const anuladas = ventasAnuladas(eventos);
  const ventas = eventos.filter((evento) => {
    return evento.tipo === "venta" && !anuladas.has(evento.id) && diaDe(evento.en) === dia;
  });
  const anulacionesHoy = eventos.filter((evento) => evento.tipo === "anulacion" && diaDe(evento.en) === dia);
  const porProducto = new Map();
  ventas.forEach((venta) => {
    (venta.items || []).forEach((item) => {
      const previo = porProducto.get(item.productoId) || {
        nombre: item.nombre,
        cantidad: 0,
        total: 0,
        orden: CATALOGO.productos.findIndex((producto) => producto.id === item.productoId)
      };
      previo.cantidad += Number(item.cantidad);
      previo.total += Number(item.precio) * Number(item.cantidad);
      porProducto.set(item.productoId, previo);
    });
  });
  const compras = eventos.filter((evento) => evento.tipo === "ingreso" && evento.fecha === dia);
  return {
    dia,
    total: ventas.reduce((suma, venta) => suma + Number(venta.total || 0), 0),
    pedidos: ventas.length,
    anuladas: anulacionesHoy.length,
    porProducto: Array.from(porProducto.values()).sort((a, b) => a.orden - b.orden),
    porMedio: MEDIOS.map((medio) => {
      const delMedio = ventas.filter((venta) => venta.medio === medio.id);
      return {
        nombre: medio.nombre,
        pedidos: delMedio.length,
        total: delMedio.reduce((suma, venta) => suma + Number(venta.total || 0), 0)
      };
    }),
    compras,
    stock: calcularStock(eventos)
  };
}

function hojasDelReporte(reporte) {
  const ventas = [["Producto", "Cantidad", "Total"]];
  if (!reporte.porProducto.length) ventas.push(["Sin ventas", 0, 0]);
  reporte.porProducto.forEach((fila) => ventas.push([fila.nombre, fila.cantidad, fila.total]));
  ventas.push(["Total", reporte.pedidos, reporte.total]);

  const medios = [["Medio de pago", "Pedidos", "Total"]];
  reporte.porMedio.forEach((fila) => medios.push([fila.nombre, fila.pedidos, fila.total]));

  const resumen = [
    ["Fecha", reporte.dia],
    ["Total del día", reporte.total],
    ["Pedidos", reporte.pedidos],
    ["Anulaciones hechas hoy", reporte.anuladas],
    ["Generado", isoAhora()]
  ];

  const compras = [["Hora", "Insumo", "Cantidad", "Unidad de compra", "Equivale a", "Unidad de uso", "Nota"]];
  if (!reporte.compras.length) compras.push(["", "Sin compras", "", "", "", "", ""]);
  reporte.compras.forEach((evento) => {
    const insumo = insumoPorId(evento.insumoId);
    compras.push([
      horaCorta(evento.en),
      insumo ? insumo.nombre : evento.insumoId,
      Number(evento.cantidadCompra),
      insumo ? insumo.unidadCompra : "",
      Number(evento.cantidadUso),
      insumo ? insumo.unidadUso : "",
      evento.nota || ""
    ]);
  });

  const stock = [["Rubro", "Insumo", "Stock", "Unidad"]];
  CATALOGO.insumos.forEach((insumo) => {
    stock.push([insumo.rubro, insumo.nombre, reporte.stock[insumo.id] || 0, insumo.unidadUso]);
  });

  return [
    { nombre: "Ventas por producto", filas: ventas },
    { nombre: "Ventas por medio de pago", filas: medios },
    { nombre: "Resumen", filas: resumen },
    { nombre: "Compras del día", filas: compras },
    { nombre: "Stock", filas: stock }
  ];
}

function copiaDe(eventos) {
  return {
    app: "AEROBURGER",
    version: 1,
    exportado: isoAhora(),
    eventos
  };
}

function eventoValido(evento) {
  if (!evento || typeof evento.id !== "string" || !evento.id) return false;
  if (typeof evento.en !== "string") return false;
  if (evento.tipo === "ingreso") {
    return typeof evento.insumoId === "string" && typeof evento.cantidadUso === "number";
  }
  if (evento.tipo === "venta") return Array.isArray(evento.items) && typeof evento.medio === "string";
  if (evento.tipo === "anulacion") return typeof evento.ventaId === "string";
  return false;
}

async function nuevoEvento(campos) {
  const seq = (Number(await DB.leerEstado("seq")) || 0) + 1;
  await DB.guardarEstado("seq", seq);
  const evento = Object.assign({ id: nuevoId(), n: seq, en: isoAhora() }, campos);
  await DB.agregarEvento(evento);
  return evento;
}

function avisar(texto, esError) {
  const aviso = document.getElementById("aviso");
  aviso.textContent = texto;
  aviso.hidden = false;
  aviso.classList.toggle("error", Boolean(esError));
  clearTimeout(avisoTimer);
  if (!esError) {
    avisoTimer = setTimeout(() => {
      aviso.hidden = true;
    }, 4200);
  }
}

function abrirModal({ titulo, cuerpo, acciones }) {
  document.getElementById("modal-titulo").textContent = titulo;
  document.getElementById("modal-cuerpo").innerHTML = cuerpo;
  const caja = document.getElementById("modal-acciones");
  caja.replaceChildren();
  acciones.forEach((accion) => {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "boton " + (accion.clase || "");
    boton.textContent = accion.texto;
    boton.addEventListener("click", accion.alClick);
    caja.appendChild(boton);
  });
  document.getElementById("modal").hidden = false;
}

function cerrarModal() {
  document.getElementById("modal").hidden = true;
}

function mensajeSubida(resultado, que) {
  if (!resultado) return que + " quedó en la cola.";
  if (!resultado.ok && resultado.motivo === "sin-red") {
    return que + " quedó en la cola. Se sube cuando haya wifi.";
  }
  if (!resultado.ok && resultado.motivo === "sin-config") {
    return que + " quedó en la cola. Falta el Client ID en config.js.";
  }
  if (!resultado.ok && resultado.motivo === "auth") {
    return que + " quedó en la cola. Tocá Conectar Drive para entrar.";
  }
  if (!resultado.ok) return resultado.detalle || (que + " quedó en la cola.");
  if (resultado.subidos > 0) return que + " subido a Drive.";
  return "";
}

async function refrescarBackups() {
  const cola = await DB.listarCola();
  const pendientes = cola.filter((item) => item.tipo === "backup");
  if (!pendientes.length) return;
  const eventos = await DB.listarEventos();
  const json = JSON.stringify(copiaDe(eventos), null, 2);
  const contenido = new TextEncoder().encode(json);
  for (const item of pendientes) {
    item.contenido = contenido;
    await DB.reemplazarEnCola(item);
  }
}

async function subirCola(interactivo) {
  await refrescarBackups();
  const resultado = await DRIVE.procesarCola({ interactivo });
  await pintarConexion();
  return resultado;
}

async function programarRespaldo() {
  const eventos = await DB.listarEventos();
  if (!eventos.length) return;
  const hoy = fechaHoyBA();
  const cola = await DB.listarCola();
  if (cola.some((item) => item.tipo === "backup")) return;
  const ultimo = await DB.leerEstado("ultimoBackup");
  if (ultimo === hoy) return;
  const hora = Number(partesBA(new Date()).hour);
  const ayer = desplazarDia(hoy, -1);
  const hayAnteriores = eventos.some((evento) => diaDe(evento.en) < hoy);
  const toca = hora >= 23 || (ultimo && ultimo < ayer) || (!ultimo && hayAnteriores);
  if (!toca) return;
  const partes = partesBA(new Date());
  await DB.encolar({
    id: nuevoId(),
    tipo: "backup",
    nombre: `AEROBURGER backup ${hoy} ${partes.hour}-${partes.minute}`,
    dia: hoy,
    creado: isoAhora(),
    mime: "application/json",
    sheets: false,
    contenido: new Uint8Array()
  });
  const resultado = await subirCola(false);
  const texto = mensajeSubida(resultado, "El respaldo");
  if (texto) avisar(texto, !resultado.ok);
}

function pintarIngreso(eventos) {
  if (!ingreso.fecha) ingreso.fecha = fechaHoyBA();
  const stock = calcularStock(eventos);
  const grupos = [];
  CATALOGO.insumos.forEach((insumo) => {
    let grupo = grupos.find((item) => item.rubro === insumo.rubro);
    if (!grupo) {
      grupo = { rubro: insumo.rubro, items: [] };
      grupos.push(grupo);
    }
    grupo.items.push(insumo);
  });
  const opciones = grupos.map((grupo) => {
    const items = grupo.items.map((insumo) => {
      const selected = insumo.id === ingreso.insumoId ? " selected" : "";
      return `<option value="${esc(insumo.id)}"${selected}>${esc(insumo.nombre)} · ${esc(insumo.unidadCompra)}</option>`;
    }).join("");
    return `<optgroup label="${esc(grupo.rubro)}">${items}</optgroup>`;
  }).join("");
  const insumo = insumoPorId(ingreso.insumoId);
  const cantidad = leerCantidad(ingreso.cantidad);
  let ayuda = "Elegí el insumo y cargá cuántas unidades de compra entraron.";
  let stockLinea = "";
  if (insumo) {
    const hay = stock[insumo.id] || 0;
    stockLinea = `Stock ahora: ${formatoNumero(hay)} ${insumo.unidadUso}.`;
    if (cantidad > 0) {
      ayuda = `Se suman ${formatoNumero(aUso(cantidad, insumo.factor))} ${insumo.unidadUso} al stock.`;
    } else {
      ayuda = `Cada ${insumo.unidadCompra} suma ${formatoNumero(insumo.factor)} ${insumo.unidadUso}.`;
    }
  }
  document.getElementById("contenido").innerHTML = `
    <section class="pantalla">
      <h1>Ingreso de mercadería</h1>
      <form id="form-ingreso">
        <label>Insumo
          <select name="insumo" required>
            <option value="">Elegí un insumo</option>
            ${opciones}
          </select>
        </label>
        <label>Cantidad
          <input name="cantidad" inputmode="decimal" autocomplete="off" required value="${esc(ingreso.cantidad)}">
        </label>
        <p class="ayuda" id="ayuda-cantidad">${esc(ayuda)}</p>
        <p class="stock-linea">${esc(stockLinea)}</p>
        <label>Fecha de la mercadería
          <input type="date" name="fecha" required value="${esc(ingreso.fecha)}">
        </label>
        <label>Nota (opcional)
          <input name="nota" maxlength="200" autocomplete="off" value="${esc(ingreso.nota)}">
        </label>
        <button class="boton boton-principal" type="submit">Guardar</button>
      </form>
    </section>`;
  const form = document.getElementById("form-ingreso");
  const ayudaNodo = document.getElementById("ayuda-cantidad");
  const stockNodo = document.querySelector(".stock-linea");
  const refrescarAyuda = () => {
    const datos = new FormData(form);
    ingreso.insumoId = String(datos.get("insumo") || "");
    ingreso.cantidad = String(datos.get("cantidad") || "");
    ingreso.fecha = String(datos.get("fecha") || "");
    ingreso.nota = String(datos.get("nota") || "");
    const elegido = insumoPorId(ingreso.insumoId);
    const numero = leerCantidad(ingreso.cantidad);
    if (!elegido) {
      ayudaNodo.textContent = "Elegí el insumo y cargá cuántas unidades de compra entraron.";
      stockNodo.textContent = "";
      return;
    }
    const hay = stock[elegido.id] || 0;
    stockNodo.textContent = `Stock ahora: ${formatoNumero(hay)} ${elegido.unidadUso}.`;
    ayudaNodo.textContent = numero > 0
      ? `Se suman ${formatoNumero(aUso(numero, elegido.factor))} ${elegido.unidadUso} al stock.`
      : `Cada ${elegido.unidadCompra} suma ${formatoNumero(elegido.factor)} ${elegido.unidadUso}.`;
  };
  form.addEventListener("input", refrescarAyuda);
  form.addEventListener("submit", (evento) => {
    evento.preventDefault();
    refrescarAyuda();
    guardarIngreso();
  });
}

async function guardarIngreso() {
  if (guardando) return;
  const insumo = insumoPorId(ingreso.insumoId);
  const cantidad = leerCantidad(ingreso.cantidad);
  if (!insumo) {
    avisar("Elegí un insumo.", true);
    return;
  }
  if (!Number.isFinite(cantidad) || cantidad <= 0) {
    avisar("La cantidad tiene que ser mayor a cero.", true);
    return;
  }
  if (!ingreso.fecha) {
    avisar("Elegí la fecha de la mercadería.", true);
    return;
  }
  guardando = true;
  try {
    const uso = aUso(cantidad, insumo.factor);
    await nuevoEvento({
      tipo: "ingreso",
      fecha: ingreso.fecha,
      insumoId: insumo.id,
      cantidadCompra: cantidad,
      cantidadUso: uso,
      nota: ingreso.nota.trim()
    });
    ingreso.cantidad = "";
    ingreso.nota = "";
    avisar(`Listo. Sumaste ${formatoNumero(cantidad)} ${insumo.unidadCompra} de ${insumo.nombre}.`);
    await pintar();
  } catch (error) {
    avisar("No pude guardar el ingreso.", true);
  } finally {
    guardando = false;
  }
}

function pintarPedidos(eventos) {
  const carta = document.querySelector(".carta");
  const scroll = carta ? carta.scrollTop : 0;
  const bloques = RUBROS.map((rubro) => {
    const productos = CATALOGO.productos.filter((producto) => producto.rubro === rubro);
    const botones = productos.map((producto) => {
      const cantidad = carrito[producto.id] || 0;
      const badge = cantidad ? `<span class="badge">${cantidad}</span>` : "";
      return `<button type="button" class="boton producto" data-sumar="${esc(producto.id)}">
        ${badge}
        <span>${esc(producto.nombre)}</span>
        <span class="precio">${esc(formatoPrecio(producto.precio))}</span>
      </button>`;
    }).join("");
    return `<h2 class="rubro">${esc(rubro)}</h2><div class="grilla">${botones}</div>`;
  }).join("");
  const items = itemsDelCarrito();
  const lineas = items.map((item) => `
    <div class="linea">
      <div class="pasos">
        <button type="button" data-menos="${esc(item.productoId)}" aria-label="Sacar uno">−</button>
        <span class="cant">${item.cantidad}</span>
        <button type="button" data-mas="${esc(item.productoId)}" aria-label="Sumar uno">+</button>
      </div>
      <span class="nombre-linea">${esc(item.nombre)}</span>
      <span class="subtotal">${esc(formatoPrecio(item.precio * item.cantidad))}</span>
    </div>`).join("");
  const ultima = ultimaVentaVigente(eventos);
  const textoAnular = ultima
    ? `Anular última venta · ${formatoPrecio(ultima.total)}`
    : "Anular última venta";
  document.getElementById("contenido").innerHTML = `
    <section class="pedido">
      <div class="carta">
        <h1>Toma de pedidos</h1>
        ${bloques}
      </div>
      <div class="cuenta">
        ${lineas || `<p class="vacio">Todavía no hay nada en el pedido.</p>`}
        <p class="total"><span>Total</span><span>${esc(formatoPrecio(totalCarrito(items)))}</span></p>
        <button type="button" class="boton boton-principal" id="confirmar" ${items.length ? "" : "disabled"}>Confirmar pedido</button>
        <button type="button" class="boton boton-rojo" id="anular" ${ultima ? "" : "disabled"}>${esc(textoAnular)}</button>
      </div>
    </section>`;
  const nuevaCarta = document.querySelector(".carta");
  if (nuevaCarta) nuevaCarta.scrollTop = scroll;
  document.getElementById("contenido").querySelectorAll("[data-sumar]").forEach((boton) => {
    boton.addEventListener("click", () => cambiarCantidad(boton.dataset.sumar, 1));
  });
  document.getElementById("contenido").querySelectorAll("[data-mas]").forEach((boton) => {
    boton.addEventListener("click", () => cambiarCantidad(boton.dataset.mas, 1));
  });
  document.getElementById("contenido").querySelectorAll("[data-menos]").forEach((boton) => {
    boton.addEventListener("click", () => cambiarCantidad(boton.dataset.menos, -1));
  });
  document.getElementById("confirmar").addEventListener("click", pedirMedio);
  document.getElementById("anular").addEventListener("click", () => pedirAnulacion(ultima));
}

function cambiarCantidad(id, delta) {
  const actual = carrito[id] || 0;
  const siguiente = actual + delta;
  if (siguiente <= 0) delete carrito[id];
  else carrito[id] = siguiente;
  guardarCarrito();
  pintar();
}

function pedirMedio() {
  const items = itemsDelCarrito();
  if (!items.length) return;
  const cuerpo = items.map((item) => {
    return `<p>${esc(item.cantidad)} × ${esc(item.nombre)}</p>`;
  }).join("") + `<p class="total"><span>Total</span><span>${esc(formatoPrecio(totalCarrito(items)))}</span></p><p>Elegí cómo pagan.</p>`;
  abrirModal({
    titulo: "Confirmar pedido",
    cuerpo,
    acciones: MEDIOS.map((medio) => ({
      texto: medio.nombre,
      clase: "boton-" + medio.id,
      alClick: () => confirmarVenta(medio.id)
    })).concat([{ texto: "Volver", alClick: cerrarModal }])
  });
}

async function confirmarVenta(medio) {
  if (guardando) return;
  guardando = true;
  try {
    const items = itemsDelCarrito();
    if (!items.length) {
      cerrarModal();
      avisar("El pedido está vacío.", true);
      return;
    }
    const eventos = await DB.listarEventos();
    const falta = faltantes(items, eventos);
    if (falta.length) {
      abrirModal({
        titulo: "No alcanza el stock",
        cuerpo: `<p>No puedo anotar esta venta.</p><p>${falta.map((item) => esc(item.texto)).join("<br>")}</p>`,
        acciones: [{ texto: "Volver", clase: "boton-principal", alClick: cerrarModal }]
      });
      return;
    }
    const total = totalCarrito(items);
    await nuevoEvento({
      tipo: "venta",
      items,
      descuentos: descuentosDeItems(items),
      medio,
      total
    });
    carrito = {};
    guardarCarrito();
    cerrarModal();
    avisar(`Venta anotada. ${formatoPrecio(total)} en ${nombreMedio(medio)}.`);
    await pintar();
  } catch (error) {
    avisar("No pude anotar la venta.", true);
  } finally {
    guardando = false;
  }
}

function pedirAnulacion(venta) {
  if (!venta) return;
  const lineas = (venta.items || []).map((item) => `${esc(item.cantidad)} × ${esc(item.nombre)}`).join("<br>");
  abrirModal({
    titulo: "¿Anulás esta venta?",
    cuerpo: `<p>${lineas}</p><p><strong>${esc(formatoPrecio(venta.total))}</strong> en ${esc(nombreMedio(venta.medio))}, ${esc(horaCorta(venta.en))}.</p><p>No se borra. Queda anotada la anulación y el stock vuelve.</p>`,
    acciones: [
      { texto: "Anular venta", clase: "boton-rojo", alClick: () => anularVenta(venta.id) },
      { texto: "Volver", alClick: cerrarModal }
    ]
  });
}

async function anularVenta(ventaId) {
  if (guardando) return;
  guardando = true;
  try {
    const eventos = await DB.listarEventos();
    const anuladas = ventasAnuladas(eventos);
    if (anuladas.has(ventaId) || !eventos.some((evento) => evento.id === ventaId && evento.tipo === "venta")) {
      cerrarModal();
      avisar("Esa venta ya estaba anulada.", true);
      await pintar();
      return;
    }
    await nuevoEvento({ tipo: "anulacion", ventaId });
    cerrarModal();
    avisar("Venta anulada. El stock volvió.");
    await pintar();
  } catch (error) {
    avisar("No pude anotar la anulación.", true);
  } finally {
    guardando = false;
  }
}

function pintarReporte(eventos) {
  const reporte = armarReporte(eventos, fechaHoyBA());
  const productos = reporte.porProducto.length
    ? reporte.porProducto.map((fila) => `<li><span>${esc(fila.cantidad)} × ${esc(fila.nombre)}</span><span>${esc(formatoPrecio(fila.total))}</span></li>`).join("")
    : `<li><span>Hoy no hubo ventas.</span><span></span></li>`;
  const medios = reporte.porMedio.map((fila) => {
    return `<li><span>${esc(fila.nombre)} · ${fila.pedidos}</span><span>${esc(formatoPrecio(fila.total))}</span></li>`;
  }).join("");
  const compras = reporte.compras.length
    ? reporte.compras.map((evento) => {
      const insumo = insumoPorId(evento.insumoId);
      const nombre = insumo ? insumo.nombre : evento.insumoId;
      const unidad = insumo ? insumo.unidadCompra : "";
      return `<li><span>${esc(horaCorta(evento.en))} ${esc(nombre)}</span><span>${esc(formatoNumero(evento.cantidadCompra))} ${esc(unidad)}</span></li>`;
    }).join("")
    : `<li><span>Hoy no cargaste mercadería.</span><span></span></li>`;
  let rubroActual = "";
  const stock = CATALOGO.insumos.map((insumo) => {
    const titulo = insumo.rubro !== rubroActual
      ? `<h2>${esc(insumo.rubro)}</h2>`
      : "";
    rubroActual = insumo.rubro;
    const hay = reporte.stock[insumo.id] || 0;
    const clase = hay < -0.0001 ? "negativo" : (hay === 0 ? "bajo" : "");
    return `${titulo}<li><span class="${clase}">${esc(insumo.nombre)}</span><span class="${clase}">${esc(formatoNumero(hay))} ${esc(insumo.unidadUso)}</span></li>`;
  }).join("");
  const anuladas = reporte.anuladas
    ? `<p class="nota">Anulaciones hechas hoy: ${reporte.anuladas}. Esas ventas no entran en el total.</p>`
    : "";
  document.getElementById("contenido").innerHTML = `
    <section class="pantalla">
      <h1>Reporte del día</h1>
      <p class="nota">${esc(reporte.dia)} · hora de Buenos Aires</p>
      <p class="resumen-total">${esc(formatoPrecio(reporte.total))}</p>
      <p class="nota">${reporte.pedidos} ${reporte.pedidos === 1 ? "pedido" : "pedidos"}</p>
      ${anuladas}
      <h2>Por medio de pago</h2>
      <ul class="lista">${medios}</ul>
      <h2>Por producto</h2>
      <ul class="lista">${productos}</ul>
      <h2>Compras del día</h2>
      <ul class="lista">${compras}</ul>
      <h2>Stock actual</h2>
      <ul class="lista">${stock}</ul>
      <button type="button" class="boton boton-principal" id="generar">Generar reporte</button>
      <button type="button" class="boton" id="conectar">Conectar Drive</button>
      <button type="button" class="boton" id="exportar">Exportar copia</button>
      <button type="button" class="boton" id="restaurar">Restaurar copia</button>
      <input id="archivo-copia" type="file" accept="application/json,.json" hidden>
      <p class="nota">El reporte va a AEROBURGER/reportes, como Google Sheets. El respaldo va a AEROBURGER/backup. Sin wifi, quedan en la tablet.</p>
    </section>`;
  document.getElementById("generar").addEventListener("click", generarReporte);
  document.getElementById("conectar").addEventListener("click", conectarDrive);
  document.getElementById("exportar").addEventListener("click", exportarCopia);
  document.getElementById("restaurar").addEventListener("click", () => {
    document.getElementById("archivo-copia").click();
  });
  document.getElementById("archivo-copia").addEventListener("change", (evento) => {
    const archivo = evento.target.files && evento.target.files[0];
    evento.target.value = "";
    if (archivo) restaurarCopia(archivo);
  });
}

async function generarReporte() {
  if (guardando) return;
  guardando = true;
  try {
    const eventos = await DB.listarEventos();
    const dia = fechaHoyBA();
    const reporte = armarReporte(eventos, dia);
    const blob = XLSX.libro(hojasDelReporte(reporte));
    const contenido = new Uint8Array(await blob.arrayBuffer());
    const partes = partesBA(new Date());
    await DB.encolar({
      id: nuevoId(),
      tipo: "reporte",
      nombre: `AEROBURGER reporte ${dia} ${partes.hour}-${partes.minute}`,
      dia,
      creado: isoAhora(),
      mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      sheets: true,
      contenido
    });
    const resultado = await subirCola(true);
    avisar(mensajeSubida(resultado, "El reporte"), !resultado.ok);
    await pintar();
  } catch (error) {
    avisar("No pude armar el reporte.", true);
  } finally {
    guardando = false;
  }
}

async function conectarDrive() {
  if (guardando) return;
  guardando = true;
  try {
    const resultado = await DRIVE.conectar();
    if (resultado.ok && resultado.subidos > 0) avisar("Drive conectado. Subí lo que estaba en la cola.");
    else if (resultado.ok) avisar("Drive conectado.");
    else avisar(mensajeSubida(resultado, "La cola"), true);
    await pintarConexion();
  } finally {
    guardando = false;
  }
}

async function exportarCopia() {
  const eventos = await DB.listarEventos();
  const json = JSON.stringify(copiaDe(eventos), null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const enlace = document.createElement("a");
  const url = URL.createObjectURL(blob);
  enlace.href = url;
  enlace.download = `aeroburger-copia-${fechaHoyBA()}.json`;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  avisar(eventos.length ? "Copia descargada. Guardala en el pendrive." : "Descargué una copia vacía.");
}

async function restaurarCopia(archivo) {
  if (guardando) return;
  guardando = true;
  try {
    const datos = JSON.parse(await archivo.text());
    if (!datos || datos.app !== "AEROBURGER" || !Array.isArray(datos.eventos)) {
      avisar("Esa copia no es de AEROBURGER.", true);
      return;
    }
    const actuales = await DB.listarEventos();
    const ids = new Set(actuales.map((evento) => evento.id));
    let nuevos = 0;
    let repetidos = 0;
    let ignorados = 0;
    let maxN = actuales.reduce((maximo, evento) => Math.max(maximo, evento.n || 0), 0);
    for (const evento of datos.eventos) {
      if (!eventoValido(evento)) {
        ignorados += 1;
        continue;
      }
      if (ids.has(evento.id)) {
        repetidos += 1;
        continue;
      }
      await DB.agregarEvento(evento);
      ids.add(evento.id);
      nuevos += 1;
      if (Number(evento.n) > maxN) maxN = Number(evento.n);
    }
    const seq = Number(await DB.leerEstado("seq")) || 0;
    if (maxN > seq) await DB.guardarEstado("seq", maxN);
    avisar(`Restauré ${nuevos} eventos. ${repetidos} ya estaban. ${ignorados ? ignorados + " no servían." : ""}`.trim());
    await pintar();
  } catch (error) {
    avisar("No pude leer esa copia.", true);
  } finally {
    guardando = false;
  }
}

async function pintarConexion() {
  const nodo = document.getElementById("conexion");
  let cola = [];
  try {
    cola = await DB.listarCola();
  } catch (error) {
    cola = [];
  }
  const partes = [navigator.onLine ? "En línea" : "Sin conexión"];
  if (cola.length) partes.push(cola.length + " en cola");
  if (DRIVE.clientId() && DRIVE.tokenGuardado()) partes.push("Drive listo");
  nodo.textContent = partes.join(" · ");
  nodo.classList.toggle("offline", !navigator.onLine);
}

async function pintar() {
  const turno = ++pintado;
  document.querySelectorAll(".nav button").forEach((boton) => {
    const activa = boton.dataset.pantalla === pantalla;
    boton.classList.toggle("activa", activa);
    if (activa) boton.setAttribute("aria-current", "page");
    else boton.removeAttribute("aria-current");
  });
  const eventos = await DB.listarEventos();
  if (turno !== pintado) return;
  if (pantalla === "ingreso") pintarIngreso(eventos);
  else if (pantalla === "reporte") pintarReporte(eventos);
  else pintarPedidos(eventos);
  await pintarConexion();
}

function registrarServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  if (location.protocol === "file:") return;
  let recargando = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (recargando) return;
    recargando = true;
    location.reload();
  });
  navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then((registro) => {
    if (registro.waiting && navigator.serviceWorker.controller) {
      registro.waiting.postMessage({ tipo: "activar" });
    }
    registro.addEventListener("updatefound", () => {
      const nuevo = registro.installing;
      if (!nuevo) return;
      nuevo.addEventListener("statechange", () => {
        if (nuevo.state === "installed" && navigator.serviceWorker.controller) {
          avisar("Hay una versión nueva. Se va a usar la próxima vez que abras la app.");
        }
      });
    });
    const buscar = () => {
      if (navigator.onLine) registro.update().catch(() => {});
    };
    buscar();
    window.addEventListener("online", buscar);
  }).catch(() => {});
}

async function alVolverLaRed() {
  await pintarConexion();
  if (!navigator.onLine) return;
  try {
    const resultado = await subirCola(false);
    if (resultado && resultado.ok && resultado.subidos > 0) avisar("Subí lo que estaba en la cola.");
  } catch (error) {
    /* La cola sigue en la tablet. */
  }
  programarRespaldo();
}

async function iniciar() {
  try {
    await DB.abrir();
  } catch (error) {
    document.getElementById("contenido").textContent = "No pude abrir la base de la tablet. Permití que el sitio guarde datos.";
    return;
  }
  try {
    if (navigator.storage && navigator.storage.persist) await navigator.storage.persist();
  } catch (error) {
    /* Si el navegador no lo da, igual seguimos. */
  }
  document.querySelectorAll(".nav button").forEach((boton) => {
    boton.addEventListener("click", () => {
      pantalla = boton.dataset.pantalla;
      sessionStorage.setItem("aeroburger-pantalla", pantalla);
      cerrarModal();
      pintar();
    });
  });
  document.getElementById("aviso").addEventListener("click", () => {
    document.getElementById("aviso").hidden = true;
  });
  document.getElementById("modal").addEventListener("click", (evento) => {
    if (evento.target.id === "modal") cerrarModal();
  });
  await pintar();
  registrarServiceWorker();
  window.addEventListener("online", alVolverLaRed);
  window.addEventListener("offline", pintarConexion);
  setInterval(programarRespaldo, 60000);
  programarRespaldo();
}

iniciar();
