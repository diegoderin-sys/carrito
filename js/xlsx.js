/* Arma un .xlsx sin librerías. Es un ZIP sin comprimir con el XML de Excel.
   Alcanza para abrirlo en Excel y para que Drive lo convierta a Sheets. */

const XLSX = (() => {
  const tablaCrc = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    tablaCrc[n] = c >>> 0;
  }

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i += 1) {
      c = tablaCrc[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function xmlTexto(valor) {
    return String(valor)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function columna(indice) {
    let n = indice + 1;
    let letras = "";
    while (n > 0) {
      const resto = (n - 1) % 26;
      letras = String.fromCharCode(65 + resto) + letras;
      n = Math.floor((n - 1) / 26);
    }
    return letras;
  }

  function numeroCelda(valor) {
    if (Number.isInteger(valor)) return String(valor);
    return String(Math.round(valor * 1000) / 1000);
  }

  function hojaXml(filas) {
    const rows = filas.map((fila, i) => {
      const celdas = fila.map((valor, j) => {
        const ref = `${columna(j)}${i + 1}`;
        if (typeof valor === "number" && Number.isFinite(valor)) {
          return `<c r="${ref}"><v>${numeroCelda(valor)}</v></c>`;
        }
        return `<c r="${ref}" t="inlineStr"><is><t>${xmlTexto(valor ?? "")}</t></is></c>`;
      }).join("");
      return `<row r="${i + 1}">${celdas}</row>`;
    }).join("");
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<sheetData>${rows}</sheetData></worksheet>`;
  }

  function libroXml(nombres) {
    const hojas = nombres.map((nombre, i) => {
      return `<sheet name="${xmlTexto(nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`;
    }).join("");
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ` +
      `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      `<sheets>${hojas}</sheets></workbook>`;
  }

  function relacionesLibro(cantidad) {
    const items = [];
    for (let i = 1; i <= cantidad; i += 1) {
      items.push(
        `<Relationship Id="rId${i}" ` +
        `Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" ` +
        `Target="worksheets/sheet${i}.xml"/>`
      );
    }
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `${items.join("")}</Relationships>`;
  }

  function tipos(cantidad) {
    const overrides = [
      `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>`
    ];
    for (let i = 1; i <= cantidad; i += 1) {
      overrides.push(
        `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
      );
    }
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `${overrides.join("")}</Types>`;
  }

  function relacionesRaiz() {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
      `</Relationships>`;
  }

  function dosTiempo(fecha) {
    const partes = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Argentina/Buenos_Aires",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23"
    }).formatToParts(fecha);
    const mapa = {};
    partes.forEach((parte) => {
      mapa[parte.type] = parte.value;
    });
    const hora = Number(mapa.hour) || 0;
    const time = (hora << 11) | (Number(mapa.minute) << 5) | Math.floor(Number(mapa.second) / 2);
    const date = ((Number(mapa.year) - 1980) << 9) | (Number(mapa.month) << 5) | Number(mapa.day);
    return { time, date };
  }

  function unir(partes) {
    const total = partes.reduce((suma, parte) => suma + parte.length, 0);
    const salida = new Uint8Array(total);
    let cursor = 0;
    partes.forEach((parte) => {
      salida.set(parte, cursor);
      cursor += parte.length;
    });
    return salida;
  }

  function u16(valor) {
    const buffer = new Uint8Array(2);
    new DataView(buffer.buffer).setUint16(0, valor, true);
    return buffer;
  }

  function u32(valor) {
    const buffer = new Uint8Array(4);
    new DataView(buffer.buffer).setUint32(0, valor >>> 0, true);
    return buffer;
  }

  function zip(archivos) {
    const encoder = new TextEncoder();
    const { time, date } = dosTiempo(new Date());
    const locales = [];
    const centrales = [];
    let offset = 0;

    archivos.forEach((archivo) => {
      const nombre = encoder.encode(archivo.nombre);
      const datos = archivo.datos;
      const crc = crc32(datos);
      const local = unir([
        u32(0x04034b50),
        u16(20),
        u16(0),
        u16(0),
        u16(time),
        u16(date),
        u32(crc),
        u32(datos.length),
        u32(datos.length),
        u16(nombre.length),
        u16(0),
        nombre,
        datos
      ]);
      const central = unir([
        u32(0x02014b50),
        u16(20),
        u16(20),
        u16(0),
        u16(0),
        u16(time),
        u16(date),
        u32(crc),
        u32(datos.length),
        u32(datos.length),
        u16(nombre.length),
        u16(0),
        u16(0),
        u16(0),
        u16(0),
        u32(0),
        u32(offset),
        nombre
      ]);
      locales.push(local);
      centrales.push(central);
      offset += local.length;
    });

    const cd = unir(centrales);
    const eocd = unir([
      u32(0x06054b50),
      u16(0),
      u16(0),
      u16(archivos.length),
      u16(archivos.length),
      u32(cd.length),
      u32(offset),
      u16(0)
    ]);
    return unir([...locales, cd, eocd]);
  }

  function libro(hojas) {
    const encoder = new TextEncoder();
    const archivos = [
      { nombre: "[Content_Types].xml", datos: encoder.encode(tipos(hojas.length)) },
      { nombre: "_rels/.rels", datos: encoder.encode(relacionesRaiz()) },
      { nombre: "xl/workbook.xml", datos: encoder.encode(libroXml(hojas.map((hoja) => hoja.nombre))) },
      { nombre: "xl/_rels/workbook.xml.rels", datos: encoder.encode(relacionesLibro(hojas.length)) }
    ];
    hojas.forEach((hoja, i) => {
      archivos.push({
        nombre: `xl/worksheets/sheet${i + 1}.xml`,
        datos: encoder.encode(hojaXml(hoja.filas))
      });
    });
    const bytes = zip(archivos);
    return new Blob([bytes], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
  }

  return { libro };
})();
