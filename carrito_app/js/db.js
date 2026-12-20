// Base local en IndexedDB. Solo altas: no hay función de edición ni de borrado de eventos.
const DB = (() => {
  let db = null;

  function open() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('aeroburger', 2);
      req.onupgradeneeded = (e) => {
        const d = e.target.result;
        if (!d.objectStoreNames.contains('eventos')) d.createObjectStore('eventos', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('cola')) d.createObjectStore('cola', { keyPath: 'id' });
      };
      req.onsuccess = () => { db = req.result; resolve(db); };
      req.onerror = () => reject(req.error);
    });
  }

  function run(store, mode, fn) {
    return new Promise((resolve, reject) => {
      const t = db.transaction(store, mode);
      const req = fn(t.objectStore(store));
      let out;
      if (req) req.onsuccess = () => { out = req.result; };
      t.oncomplete = () => resolve(out);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  }

  return {
    open,
    // add() falla si el id ya existe: así nunca se pisa un evento.
    addEvento: (ev) => run('eventos', 'readwrite', (s) => s.add(ev)),
    eventos: () => run('eventos', 'readonly', (s) => s.getAll()),
    colaPut: (item) => run('cola', 'readwrite', (s) => s.put(item)),
    colaAll: () => run('cola', 'readonly', (s) => s.getAll()),
    colaDel: (id) => run('cola', 'readwrite', (s) => s.delete(id)),
  };
})();
