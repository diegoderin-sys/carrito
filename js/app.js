// Pantallas: Ingreso, Pedidos, Reporte y Copia. Todo sale de eventos guardados en IndexedDB.
const APP = (() => {
  const TZ = 'America/Buenos_Aires';
  const C = window.CATALOGO;
  const insumoPorId = Object.fromEntries(C.insumos.map((i) => [i.id, i]));
  const productoPorId = Object.fromEntries(C.productos.map((p) => [p.id, p]));
  // "activo": false en el catálogo oculta un producto o insumo de las pantallas,
  // pero sigue existiendo para que el historial (ventas, ingresos, stock) no se rompa.
  const activo = (x) => x.activo !== false;
  const recetaPorProducto = {};
  C.recetas.forEach((r) => (recetaPorProducto[r.producto] = recetaPorProducto[r.producto] || []).push(r));

  let eventos = [];
  let carrito = {};
  let medio = null;

  const $ = (sel) => document.querySelector(sel);
  const pesos = (n) => '$' + Math.round(n).toLocaleString('es-AR');
  const hoy = () => new Intl.DateTimeFormat('sv-SE', { timeZone: TZ }).format(new Date());
  const ahora = () => new Date().toLocaleTimeString('es-AR', { timeZone: TZ, hour12: false });

  let avisoTimer = null;
  function aviso(texto, tipo = 'ok') {
    const el = $('#aviso');
    el.textContent = texto;
    el.className = tipo;
    el.hidden = false;
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(() => (el.hidden = true), tipo === 'ok' ? 1800 : 2500);
  }

  function nuevoId() {
    return crypto.randomUUID();
  }

  async function guardar(ev) {
    ev.id = nuevoId();
    ev.creado = new Date().toISOString();
    await DB.addEvento(ev);
    eventos = await DB.eventos();
  }

  // Stock = ingresos - recetas de ventas vigentes (las anuladas no cuentan).
  function calcularStock() {
    const anuladas = new Set(eventos.filter((e) => e.tipo === 'anulacion').map((e) => e.venta));
    const stock = {};
    C.insumos.forEach((i) => (stock[i.id] = 0));
    for (const e of eventos) {
      if (e.tipo === 'ingreso') stock[e.insumo] += e.cantidadUso;
      if (e.tipo === 'venta' && !anuladas.has(e.id)) {
        for (const l of e.lineas) {
          const p = productoPorId[l.producto];
          if (p.insumo) stock[p.insumo] -= l.cantidad;
          (recetaPorProducto[l.producto] || []).forEach((r) => (stock[r.insumo] -= r.cantidad * l.cantidad));
        }
      }
    }
    return stock;
  }

  // ---------- Ingreso de mercadería ----------
  function pantallaIngreso() {
    const sel = $('#ing-insumo');
    sel.innerHTML = C.insumos.filter(activo)
      .map((i) => `<option value="${i.id}">${i.nombre} (compra: ${i.unidadCompra})</option>`)
      .join('');
    $('#ing-fecha').value = hoy();
    listaIngresosHoy();
  }

  function listaIngresosHoy() {
    const lista = eventos.filter((e) => e.tipo === 'ingreso' && e.fecha === hoy()).reverse();
    $('#ing-lista').innerHTML = lista.length
      ? lista.map((e) => `<li>${e.hora} · ${insumoPorId[e.insumo].nombre}: ${e.cantidadCompra} ${insumoPorId[e.insumo].unidadCompra}${e.nota ? ' · ' + e.nota : ''}</li>`).join('')
      : '<li class="vacio">Sin ingresos hoy</li>';
  }

  async function guardarIngreso() {
    const insumo = insumoPorId[$('#ing-insumo').value];
    const cantidad = parseFloat($('#ing-cantidad').value);
    if (!cantidad || cantidad <= 0) return aviso('Poné una cantidad mayor a cero', 'error');
    await guardar({
      tipo: 'ingreso',
      insumo: insumo.id,
      cantidadCompra: cantidad,
      cantidadUso: cantidad * insumo.factor,
      fecha: $('#ing-fecha').value || hoy(),
      hora: ahora(),
      nota: $('#ing-nota').value.trim(),
    });
    $('#ing-cantidad').value = '';
    $('#ing-nota').value = '';
    listaIngresosHoy();
    aviso('Ingreso guardado ✓');
  }

  // ---------- Pedidos ----------
  function pantallaPedidos() {
    const productos = C.productos.filter(activo);
    const cats = [...new Set(productos.map((p) => p.categoria))];
    $('#ped-productos').innerHTML = cats
      .map((cat) => `<h3>${cat}</h3><div class="grilla">` +
        productos.filter((p) => p.categoria === cat)
          .map((p) => `<button class="prod" data-id="${p.id}">${p.corto || p.nombre}<small>${pesos(p.precio)}</small></button>`)
          .join('') + '</div>')
      .join('');
    document.querySelectorAll('.prod').forEach((b) => b.addEventListener('click', () => {
      carrito[b.dataset.id] = (carrito[b.dataset.id] || 0) + 1;
      pintarCarrito();
    }));
    pintarCarrito();
  }

  function totalCarrito() {
    return Object.entries(carrito).reduce((t, [id, n]) => t + productoPorId[id].precio * n, 0);
  }

  function pintarCarrito() {
    const ids = Object.keys(carrito);
    $('#ped-carrito').innerHTML = ids.length
      ? ids.map((id) => `<li>
          <span class="item">${productoPorId[id].nombre}</span>
          <span class="cant">
            <button class="menos" data-id="${id}" aria-label="Uno menos">−</button>
            <b>${carrito[id]}</b>
            <button class="mas" data-id="${id}" aria-label="Uno más">+</button>
          </span>
          <span class="sub">${pesos(productoPorId[id].precio * carrito[id])}</span></li>`).join('')
      : '<li class="vacio">Carrito vacío</li>';
    document.querySelectorAll('.menos').forEach((b) => b.addEventListener('click', () => {
      carrito[b.dataset.id]--;
      if (carrito[b.dataset.id] <= 0) delete carrito[b.dataset.id];
      pintarCarrito();
    }));
    document.querySelectorAll('.mas').forEach((b) => b.addEventListener('click', () => {
      carrito[b.dataset.id]++;
      pintarCarrito();
    }));
    $('#ped-total').textContent = pesos(totalCarrito());
    document.querySelectorAll('.medio').forEach((b) => b.classList.toggle('activo', b.dataset.medio === medio));
  }

  async function confirmarVenta() {
    const ids = Object.keys(carrito);
    if (!ids.length) return aviso('El carrito está vacío', 'error');
    if (!medio) return aviso('Elegí Efectivo o QR', 'error');
    const lineas = ids.map((id) => ({ producto: id, cantidad: carrito[id], precio: productoPorId[id].precio }));
    const total = totalCarrito();
    await guardar({ tipo: 'venta', lineas, total, medio, fecha: hoy(), hora: ahora() });
    carrito = {};
    medio = null;
    pintarCarrito();
    aviso('Pedido exitoso ✓');
  }

  async function anularUltimaVenta() {
    const anuladas = new Set(eventos.filter((e) => e.tipo === 'anulacion').map((e) => e.venta));
    const ventas = eventos.filter((e) => e.tipo === 'venta' && !anuladas.has(e.id));
    if (!ventas.length) return aviso('No hay ventas para anular', 'error');
    const ultima = ventas.sort((a, b) => (a.creado < b.creado ? 1 : -1))[0];
    if (!confirm(`¿Anular la última venta (${pesos(ultima.total)}, ${ultima.medio})? Queda registrada como anulada.`)) return;
    await guardar({ tipo: 'anulacion', venta: ultima.id, fecha: hoy(), hora: ahora() });
    aviso('Venta anulada');
  }

  // ---------- Reporte ----------
  function resumenDia(dia) {
    const ventas = eventos.filter((e) => e.tipo === 'venta' && e.fecha === dia);
    const anuladas = new Set(eventos.filter((e) => e.tipo === 'anulacion').map((e) => e.venta));
    const vigentes = ventas.filter((v) => !anuladas.has(v.id));
    const porProducto = {};
    const porMedio = { efectivo: 0, qr: 0 };
    let total = 0;
    for (const v of vigentes) {
      total += v.total;
      porMedio[v.medio] = (porMedio[v.medio] || 0) + v.total;
      for (const l of v.lineas) {
        porProducto[l.producto] = porProducto[l.producto] || { cantidad: 0, monto: 0 };
        porProducto[l.producto].cantidad += l.cantidad;
        porProducto[l.producto].monto += l.cantidad * l.precio;
      }
    }
    const compras = eventos.filter((e) => e.tipo === 'ingreso' && e.fecha === dia);
    return { vigentes, porProducto, porMedio, total, compras };
  }

  function pintarReporte() {
    const r = resumenDia(hoy());
    $('#rep-resumen').innerHTML = `
      <p><b>Ventas de hoy:</b> ${pesos(r.total)} (${r.vigentes.length} ventas)</p>
      <p>Efectivo ${pesos(r.porMedio.efectivo)} · QR ${pesos(r.porMedio.qr)}${r.porMedio.tarjeta ? ' · Tarjeta ' + pesos(r.porMedio.tarjeta) : ''}</p>`;
  }

  function armarExcel(dia) {
    const r = resumenDia(dia);
    const stock = calcularStock();
    const sheets = [
      { name: 'Resumen', rows: [
        ['Fecha', dia],
        ['Total vendido', r.total],
        ['Cantidad de ventas', r.vigentes.length],
        ['Efectivo', r.porMedio.efectivo],
        ['QR', r.porMedio.qr],
        ...(r.porMedio.tarjeta ? [['Tarjeta', r.porMedio.tarjeta]] : []),
      ] },
      { name: 'Ventas por producto', rows: [['Producto', 'Cantidad', 'Monto'],
        ...Object.entries(r.porProducto).map(([id, v]) => [productoPorId[id].nombre, v.cantidad, v.monto])] },
      { name: 'Compras del dia', rows: [['Insumo', 'Cantidad compra', 'Unidad compra', 'Nota'],
        ...r.compras.map((c) => [insumoPorId[c.insumo].nombre, c.cantidadCompra, insumoPorId[c.insumo].unidadCompra, c.nota || ''])] },
      { name: 'Stock actual', rows: [['Insumo', 'Stock', 'Unidad de uso'],
        ...C.insumos.map((i) => [i.nombre, stock[i.id], i.unidadUso])] },
    ];
    return XLSXLite.build(sheets);
  }

  async function generarReporte() {
    const dia = hoy();
    const blob = armarExcel(dia);
    await DB.colaPut({ id: nuevoId(), tipo: 'reporte', carpeta: 'reportes', nombre: `reporte_${dia}`, blob, creado: new Date().toISOString() });
    const res = await DB.colaAll();
    await actualizarEstadoSync(`Reporte en cola (${res.length} pendiente/s).`);
    if (navigator.onLine) sincronizarAhora(false);
    alert('Reporte generado. Se sube a Drive cuando haya wifi y Drive conectado.');
  }

  // ---------- Copia ----------
  async function exportarCopia() {
    const blob = new Blob([JSON.stringify({ version: 1, eventos }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `copia_${hoy()}.json`;
    a.click();
  }

  async function encolarRespaldo() {
    const blob = new Blob([JSON.stringify({ version: 1, eventos }, null, 1)], { type: 'application/json' });
    await DB.colaPut({ id: nuevoId(), tipo: 'backup', carpeta: 'backup', nombre: `copia_${hoy()}.json`, blob, creado: new Date().toISOString() });
    localStorage.setItem('ultimoRespaldo', Date.now());
  }

  async function restaurarCopia(file) {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data.eventos)) return alert('Archivo no válido.');
    const existentes = new Set(eventos.map((e) => e.id));
    let agregados = 0;
    for (const ev of data.eventos) {
      if (existentes.has(ev.id)) continue;
      await DB.addEvento(ev);
      agregados++;
    }
    eventos = await DB.eventos();
    alert(`Copia restaurada: ${agregados} eventos agregados. Lo que ya estaba no se tocó.`);
  }

  // ---------- Sincronización ----------
  async function actualizarEstadoSync(msg) {
    $('#estado').textContent = msg || '';
  }

  async function sincronizarAhora(interactive) {
    const res = await DRIVE.sincronizar(interactive);
    // Mientras Drive no esté configurado, no se muestra nada arriba.
    if (res.error && res.error.includes('CLIENT_ID')) return actualizarEstadoSync('');
    let msg = `Subidos: ${res.subidos} · Pendientes: ${res.pendientes}`;
    if (res.error) msg += ` · Error: ${res.error}`;
    actualizarEstadoSync(msg);
  }

  // Al abrir: si pasó más de un día desde el último respaldo, lo encola y sube.
  async function respaldoAutomatico() {
    const ultimo = Number(localStorage.getItem('ultimoRespaldo') || 0);
    if (Date.now() - ultimo > 24 * 3600 * 1000) await encolarRespaldo();
    if (navigator.onLine) sincronizarAhora(false);
  }

  // ---------- Navegación ----------
  // Pedidos es la pantalla principal. "Stock ▾" abre el menú con Ingreso, Reporte y Volver.
  function abrirMenu() {
    $('#stock-menu').hidden = false;
    $('#stock-boton').setAttribute('aria-expanded', 'true');
  }

  function cerrarMenu() {
    $('#stock-menu').hidden = true;
    $('#stock-boton').setAttribute('aria-expanded', 'false');
  }

  function mostrar(id) {
    document.querySelectorAll('section.pantalla').forEach((s) => s.hidden = s.id !== id);
    // El botón Stock queda marcado mientras estás en una pantalla de Stock.
    $('#stock-boton').classList.toggle('activo', id !== 'pedidos');
    cerrarMenu();
    window.scrollTo(0, 0);
    if (id === 'ingreso') pantallaIngreso();
    if (id === 'pedidos') pantallaPedidos();
    if (id === 'reporte') pintarReporte();
  }

  async function iniciar() {
    await DB.open();
    if (navigator.storage && navigator.storage.persist) await navigator.storage.persist();
    eventos = await DB.eventos();

    $('#stock-boton').addEventListener('click', (e) => {
      e.stopPropagation();
      $('#stock-menu').hidden ? abrirMenu() : cerrarMenu();
    });
    document.querySelectorAll('#stock-menu button').forEach((b) => b.addEventListener('click', () => mostrar(b.dataset.ir)));
    // Tocar fuera del menú lo cierra.
    document.addEventListener('click', (e) => { if (!e.target.closest('.menu-stock')) cerrarMenu(); });
    $('#ing-guardar').addEventListener('click', guardarIngreso);
    $('#ped-confirmar').addEventListener('click', confirmarVenta);
    $('#ped-anular').addEventListener('click', anularUltimaVenta);
    document.querySelectorAll('.medio').forEach((b) => b.addEventListener('click', () => { medio = b.dataset.medio; pintarCarrito(); }));
    $('#rep-generar').addEventListener('click', generarReporte);
    $('#cop-exportar').addEventListener('click', exportarCopia);
    $('#cop-restaurar').addEventListener('change', (e) => e.target.files[0] && restaurarCopia(e.target.files[0]));
    $('#drive-conectar').addEventListener('click', () => sincronizarAhora(true));
    window.addEventListener('online', () => sincronizarAhora(false));

    $('#version').textContent = 'Versión ' + (window.VERSION || '?');
    mostrar('pedidos');
    respaldoAutomatico();
  }

  return { iniciar };
})();

document.addEventListener('DOMContentLoaded', () => {
  APP.iniciar().catch((e) => alert('Error al iniciar: ' + e.message));
});
