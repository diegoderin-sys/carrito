/* Subida a Google Drive.
   El Client ID vive en config.js y no se commitea.
   Alcance drive.file: la app solo ve archivos que ella crea.
   El script de Google se carga recién cuando hay red y hace falta entrar. */

const DRIVE = (() => {
  const ALCANCE = "https://www.googleapis.com/auth/drive.file";
  const CLAVE = "aeroburger-token";

  function clientId() {
    const config = window.AEROBURGER_CONFIG || {};
    return String(config.googleClientId || "").trim();
  }

  function tokenGuardado() {
    try {
      const datos = JSON.parse(localStorage.getItem(CLAVE) || "null");
      if (!datos || !datos.token || datos.vence < Date.now()) return null;
      return datos.token;
    } catch (error) {
      return null;
    }
  }

  function guardarToken(token, expiresIn) {
    const segundos = Number(expiresIn) || 3600;
    localStorage.setItem(CLAVE, JSON.stringify({
      token,
      vence: Date.now() + Math.max(30, segundos - 60) * 1000
    }));
  }

  function cargarGis() {
    if (window.google && google.accounts && google.accounts.oauth2) {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("No se pudo cargar el acceso de Google."));
      document.head.appendChild(script);
    });
  }

  function pedirToken(interactivo) {
    const guardado = tokenGuardado();
    if (guardado && !interactivo) return Promise.resolve(guardado);
    return cargarGis().then(() => new Promise((resolve, reject) => {
      const cliente = google.accounts.oauth2.initTokenClient({
        client_id: clientId(),
        scope: ALCANCE,
        callback: (respuesta) => {
          if (!respuesta || respuesta.error) {
            reject(new Error((respuesta && respuesta.error) || "auth"));
            return;
          }
          guardarToken(respuesta.access_token, respuesta.expires_in);
          resolve(respuesta.access_token);
        },
        error_callback: (error) => reject(error instanceof Error ? error : new Error("auth"))
      });
      cliente.requestAccessToken({ prompt: interactivo ? "consent" : "" });
    }));
  }

  async function api(token, url, opciones) {
    const respuesta = await fetch(url, {
      ...opciones,
      headers: {
        Authorization: "Bearer " + token,
        ...(opciones && opciones.headers ? opciones.headers : {})
      }
    });
    if (respuesta.status === 401) {
      localStorage.removeItem(CLAVE);
      const error = new Error("La sesión de Drive venció.");
      error.codigo = "auth";
      throw error;
    }
    return respuesta;
  }

  async function buscarCarpeta(token, nombre, padre) {
    const filtros = [
      "name = '" + nombre.replace(/'/g, "\\'") + "'",
      "mimeType = 'application/vnd.google-apps.folder'",
      "trashed = false"
    ];
    if (padre) filtros.push("'" + padre + "' in parents");
    const url = "https://www.googleapis.com/drive/v3/files?fields=files(id,name)&q=" +
      encodeURIComponent(filtros.join(" and "));
    const respuesta = await api(token, url, { method: "GET" });
    if (!respuesta.ok) throw new Error("No pude buscar carpetas en Drive.");
    const datos = await respuesta.json();
    return datos.files && datos.files[0] ? datos.files[0].id : null;
  }

  async function crearCarpeta(token, nombre, padre) {
    const cuerpo = {
      name: nombre,
      mimeType: "application/vnd.google-apps.folder"
    };
    if (padre) cuerpo.parents = [padre];
    const respuesta = await api(token, "https://www.googleapis.com/drive/v3/files", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo)
    });
    if (!respuesta.ok) throw new Error("No pude crear la carpeta " + nombre + ".");
    const datos = await respuesta.json();
    return datos.id;
  }

  async function carpeta(token, nombre, padre) {
    const clave = "carpeta:" + (padre || "raiz") + ":" + nombre;
    const guardada = await DB.leerEstado(clave);
    if (guardada) return guardada;
    const id = (await buscarCarpeta(token, nombre, padre)) || await crearCarpeta(token, nombre, padre);
    await DB.guardarEstado(clave, id);
    return id;
  }

  async function subir(token, item, carpetaId) {
    const boundary = "aeroburger_" + Date.now().toString(16) + Math.random().toString(16).slice(2);
    const metadata = {
      name: item.nombre,
      parents: [carpetaId]
    };
    let tipoMedio = item.mime || "application/octet-stream";
    if (item.sheets) {
      metadata.mimeType = "application/vnd.google-apps.spreadsheet";
    } else {
      metadata.mimeType = "application/json";
      tipoMedio = "application/json";
    }
    const cuerpo = new Blob([
      "--" + boundary + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" +
        JSON.stringify(metadata) + "\r\n",
      "--" + boundary + "\r\nContent-Type: " + tipoMedio + "\r\n\r\n",
      item.contenido,
      "\r\n--" + boundary + "--"
    ]);
    const respuesta = await api(
      token,
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink",
      {
        method: "POST",
        headers: { "Content-Type": "multipart/related; boundary=" + boundary },
        body: cuerpo
      }
    );
    if (!respuesta.ok) throw new Error("Drive no aceptó el archivo (" + respuesta.status + ").");
    return respuesta.json();
  }

  async function procesarCola(opciones) {
    const interactivo = Boolean(opciones && opciones.interactivo);
    if (!clientId()) return { ok: false, motivo: "sin-config" };
    if (!navigator.onLine) return { ok: false, motivo: "sin-red" };
    const cola = await DB.listarCola();
    if (!cola.length) return { ok: true, subidos: 0 };
    if (!interactivo && !tokenGuardado()) {
      return { ok: false, motivo: "auth", pendientes: cola.length };
    }
    let token;
    try {
      token = await pedirToken(interactivo);
    } catch (error) {
      return { ok: false, motivo: "auth", pendientes: cola.length };
    }
    let raiz;
    let reportes;
    let backups;
    try {
      raiz = await carpeta(token, "AEROBURGER", null);
      reportes = await carpeta(token, "reportes", raiz);
      backups = await carpeta(token, "backup", raiz);
    } catch (error) {
      return { ok: false, motivo: "drive", detalle: error.message, pendientes: cola.length };
    }
    let subidos = 0;
    let enlace = null;
    for (const item of cola) {
      try {
        const destino = item.tipo === "backup" ? backups : reportes;
        const archivo = await subir(token, item, destino);
        await DB.quitarDeCola(item.id);
        subidos += 1;
        enlace = archivo.webViewLink || enlace;
        if (item.tipo === "backup") await DB.guardarEstado("ultimoBackup", item.dia);
      } catch (error) {
        const pendientes = (await DB.listarCola()).length;
        if (error.codigo === "auth") return { ok: false, motivo: "auth", subidos, pendientes };
        return {
          ok: false,
          motivo: "drive",
          detalle: error.message,
          subidos,
          pendientes
        };
      }
    }
    return { ok: true, subidos, enlace };
  }

  function conectar() {
    if (!clientId()) return Promise.resolve({ ok: false, motivo: "sin-config" });
    return pedirToken(true)
      .then(() => procesarCola({ interactivo: false }))
      .catch(() => ({ ok: false, motivo: "auth" }));
  }

  return { procesarCola, conectar, clientId, tokenGuardado };
})();
