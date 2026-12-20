/* IndexedDB de AEROBURGER.
   Los eventos de negocio solo se agregan. No hay edición ni borrado.
   La cola de subida y el estado (secuencia, último respaldo) son
   operativos: no entran en la copia de los eventos. */

const DB = (() => {
  const NOMBRE = "aeroburger";
  const VERSION = 1;
  let conexion = null;

  function abrir() {
    if (conexion) return Promise.resolve(conexion);
    return new Promise((resolve, reject) => {
      const solicitud = indexedDB.open(NOMBRE, VERSION);
      solicitud.onupgradeneeded = () => {
        const base = solicitud.result;
        if (!base.objectStoreNames.contains("eventos")) {
          base.createObjectStore("eventos", { keyPath: "id" });
        }
        if (!base.objectStoreNames.contains("cola")) {
          base.createObjectStore("cola", { keyPath: "id" });
        }
        if (!base.objectStoreNames.contains("estado")) {
          base.createObjectStore("estado", { keyPath: "clave" });
        }
      };
      solicitud.onsuccess = () => {
        conexion = solicitud.result;
        conexion.onclose = () => {
          conexion = null;
        };
        resolve(conexion);
      };
      solicitud.onerror = () => reject(solicitud.error);
    });
  }

  function conTienda(tienda, modo, armar) {
    return abrir().then((base) => new Promise((resolve, reject) => {
      const tx = base.transaction(tienda, modo);
      let resultado;
      try {
        resultado = armar(tx.objectStore(tienda));
      } catch (error) {
        reject(error);
        return;
      }
      tx.oncomplete = () => resolve(resultado);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("No se pudo guardar"));
    }));
  }

  function agregarEvento(evento) {
    return conTienda("eventos", "readwrite", (store) => {
      store.add(evento);
    });
  }

  function listarEventos() {
    return abrir().then((base) => new Promise((resolve, reject) => {
      const tx = base.transaction("eventos", "readonly");
      const solicitud = tx.objectStore("eventos").getAll();
      solicitud.onsuccess = () => {
        const todos = solicitud.result || [];
        todos.sort((a, b) => (a.n || 0) - (b.n || 0));
        resolve(todos);
      };
      solicitud.onerror = () => reject(solicitud.error);
    }));
  }

  function encolar(item) {
    return conTienda("cola", "readwrite", (store) => {
      store.add(item);
    });
  }

  /* La cola no es un evento: se puede reemplazar el archivo pendiente
     (el respaldo se rearma justo antes de subir) y se saca cuando Drive lo acepta. */
  function reemplazarEnCola(item) {
    return conTienda("cola", "readwrite", (store) => {
      store.put(item);
    });
  }

  function listarCola() {
    return abrir().then((base) => new Promise((resolve, reject) => {
      const tx = base.transaction("cola", "readonly");
      const solicitud = tx.objectStore("cola").getAll();
      solicitud.onsuccess = () => {
        const todos = solicitud.result || [];
        todos.sort((a, b) => String(a.creado).localeCompare(String(b.creado)));
        resolve(todos);
      };
      solicitud.onerror = () => reject(solicitud.error);
    }));
  }

  function quitarDeCola(id) {
    return conTienda("cola", "readwrite", (store) => {
      store.delete(id);
    });
  }

  function leerEstado(clave) {
    return abrir().then((base) => new Promise((resolve, reject) => {
      const tx = base.transaction("estado", "readonly");
      const solicitud = tx.objectStore("estado").get(clave);
      solicitud.onsuccess = () => resolve(solicitud.result ? solicitud.result.valor : null);
      solicitud.onerror = () => reject(solicitud.error);
    }));
  }

  function guardarEstado(clave, valor) {
    return conTienda("estado", "readwrite", (store) => {
      store.put({ clave, valor });
    });
  }

  return {
    abrir,
    agregarEvento,
    listarEventos,
    encolar,
    reemplazarEnCola,
    listarCola,
    quitarDeCola,
    leerEstado,
    guardarEstado
  };
})();
