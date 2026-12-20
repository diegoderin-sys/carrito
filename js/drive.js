// Subida a Google Drive (solo cuando hay red). Usa el permiso drive.file: la app solo ve lo que ella crea.
const DRIVE = (() => {
  const SCOPE = 'https://www.googleapis.com/auth/drive.file';
  const API = 'https://www.googleapis.com/drive/v3/files';
  const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';
  let token = null;
  let tokenClient = null;

  function loadGis() {
    return new Promise((resolve, reject) => {
      if (window.google && google.accounts) return resolve();
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.onload = resolve;
      s.onerror = () => reject(new Error('No se pudo cargar Google'));
      document.head.appendChild(s);
    });
  }

  // Pide token. La primera vez tiene que tocarse el botón "Conectar Drive" (el navegador lo exige).
  async function connect(interactive) {
    // Acepta los dos formatos de config.js: CONFIG.CLIENT_ID o AEROBURGER_CONFIG.googleClientId.
    const clientId = (window.CONFIG && window.CONFIG.CLIENT_ID) ||
      (window.AEROBURGER_CONFIG && window.AEROBURGER_CONFIG.googleClientId);
    if (!clientId) throw new Error('Falta CLIENT_ID en config.js');
    await loadGis();
    return new Promise((resolve, reject) => {
      tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: SCOPE,
        callback: (resp) => {
          if (resp.error) return reject(new Error(resp.error));
          token = resp.access_token;
          resolve(token);
        },
      });
      tokenClient.requestAccessToken({ prompt: interactive ? 'consent' : '' });
    });
  }

  async function api(url, opts = {}) {
    const r = await fetch(url, { ...opts, headers: { Authorization: 'Bearer ' + token, ...(opts.headers || {}) } });
    if (r.status === 401) throw new Error('SESION_VENCIDA');
    if (!r.ok) throw new Error('Drive respondió ' + r.status);
    return r.json();
  }

  async function carpeta(nombre, parentId) {
    const q = `name='${nombre}' and mimeType='application/vnd.google-apps.folder' and trashed=false` +
      (parentId ? ` and '${parentId}' in parents` : '');
    const found = await api(`${API}?q=${encodeURIComponent(q)}&fields=files(id)`);
    if (found.files && found.files.length) return found.files[0].id;
    const meta = { name: nombre, mimeType: 'application/vnd.google-apps.folder', ...(parentId ? { parents: [parentId] } : {}) };
    const created = await api(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(meta),
    });
    return created.id;
  }

  // AEROBURGER/reportes o AEROBURGER/backup
  async function carpetaDestino(sub) {
    const raiz = await carpeta('AEROBURGER', null);
    return carpeta(sub, raiz);
  }

  async function subir(item) {
    const destino = await carpetaDestino(item.carpeta);
    const meta = { name: item.nombre, parents: [destino] };
    // Un .xlsx se convierte a Google Sheets al subirlo.
    if (item.tipo === 'reporte') meta.mimeType = 'application/vnd.google-apps.spreadsheet';
    const fd = new FormData();
    fd.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }));
    fd.append('file', item.blob);
    await api(UPLOAD, { method: 'POST', body: fd });
  }

  // Sube todo lo que está en cola. Si no hay red o no hay sesión, no hace nada y lo deja para después.
  async function sincronizar(interactive = false) {
    if (!navigator.onLine) return { subidos: 0, pendientes: (await DB.colaAll()).length };
    if (!token) {
      try { await connect(interactive); } catch (e) { return { subidos: 0, pendientes: (await DB.colaAll()).length, error: e.message }; }
    }
    let subidos = 0;
    let error = null;
    for (const item of await DB.colaAll()) {
      try {
        await subir(item);
        await DB.colaDel(item.id);
        subidos++;
      } catch (e) {
        if (e.message === 'SESION_VENCIDA') token = null;
        error = e.message;
        break;
      }
    }
    return { subidos, pendientes: (await DB.colaAll()).length, error };
  }

  return { sincronizar, connect, get conectado() { return !!token; } };
})();
