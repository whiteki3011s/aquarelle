/**
 * Aquarelle — Local Persistence Module (localStorage + IndexedDB)
 *
 * Keeps pre-made drawings, current draft, and mixing well recipes safe across
 * page reloads and sheet switches:
 *  - Metadata, thumbnails, gallery index, and mixing well live in localStorage
 *  - Full-resolution Kubelka-Munk (dryK, dryS, mask) layer data is gzipped and
 *    stored in IndexedDB (with automatic localStorage image fallback).
 */
(function (global) {
  'use strict';

  const Aquarelle = (global.Aquarelle = global.Aquarelle || {});

  const LS_GALLERY_KEY = 'aquarelle:gallery:v1';
  const LS_ACTIVE_KEY = 'aquarelle:active:v1';
  const LS_MIX_KEY = 'aquarelle:mix:v1';
  const LS_FALLBACK_PREFIX = 'aquarelle:img:v1:';
  const DB_NAME = 'aquarelle-studio-db';
  const DB_STORE = 'drawings';
  const MAX_SAVED = 12;

  function isSafeRasterDataUrl(url) {
    return (
      typeof url === 'string' &&
      /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(url)
    );
  }

  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    if (typeof indexedDB === 'undefined') {
      return Promise.resolve(null);
    }
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(DB_STORE)) {
            db.createObjectStore(DB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
    return dbPromise;
  }

  async function gzipBytes(uint8) {
    if (typeof CompressionStream === 'undefined') return { bytes: uint8, gzipped: false };
    try {
      const cs = new CompressionStream('gzip');
      const writer = cs.writable.getWriter();
      writer.write(uint8);
      writer.close();
      const buf = await new Response(cs.readable).arrayBuffer();
      return { bytes: new Uint8Array(buf), gzipped: true };
    } catch (_) {
      return { bytes: uint8, gzipped: false };
    }
  }

  async function gunzipBytes(uint8, gzipped) {
    if (!gzipped || typeof DecompressionStream === 'undefined') return uint8;
    try {
      const ds = new DecompressionStream('gzip');
      const writer = ds.writable.getWriter();
      writer.write(uint8);
      writer.close();
      const buf = await new Response(ds.readable).arrayBuffer();
      return new Uint8Array(buf);
    } catch (_) {
      return uint8;
    }
  }

  async function idbPut(key, value) {
    const db = await openDB();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).put(value, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (_) {
        resolve(false);
      }
    });
  }

  async function idbGet(key) {
    const db = await openDB();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(DB_STORE, 'readonly');
        const req = tx.objectStore(DB_STORE).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
  }

  async function idbDelete(key) {
    const db = await openDB();
    if (!db) return;
    try {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).delete(key);
    } catch (_) {}
  }

  function makeThumbnailDataUrl(canvas, maxDim = 320) {
    const scale = Math.min(1, maxDim / Math.max(canvas.width, canvas.height));
    const tw = Math.max(64, Math.round(canvas.width * scale));
    const th = Math.max(64, Math.round(canvas.height * scale));
    const tc = document.createElement('canvas');
    tc.width = tw;
    tc.height = th;
    const tctx = tc.getContext('2d');
    tctx.imageSmoothingEnabled = true;
    tctx.imageSmoothingQuality = 'high';
    tctx.drawImage(canvas, 0, 0, tw, th);
    try {
      const webp = tc.toDataURL('image/webp', 0.84);
      if (webp.startsWith('data:image/webp')) return webp;
    } catch (_) {}
    return tc.toDataURL('image/png');
  }

  function readGalleryIndex() {
    try {
      const raw = localStorage.getItem(LS_GALLERY_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function writeGalleryIndex(list) {
    try {
      localStorage.setItem(LS_GALLERY_KEY, JSON.stringify(list));
      return true;
    } catch (_) {
      // Trim oldest item once if localStorage quota is tight
      if (list.length > 1) {
        const trimmed = list.slice(0, list.length - 1);
        try {
          localStorage.setItem(LS_GALLERY_KEY, JSON.stringify(trimmed));
          return true;
        } catch (__) {}
      }
      return false;
    }
  }

  function getActiveDrawingId() {
    try {
      return localStorage.getItem(LS_ACTIVE_KEY) || null;
    } catch (_) {
      return null;
    }
  }

  function setActiveDrawingId(id) {
    try {
      if (id) localStorage.setItem(LS_ACTIVE_KEY, id);
      else localStorage.removeItem(LS_ACTIVE_KEY);
    } catch (_) {}
  }

  function saveMixingWell(mixEntries, mixWater) {
    try {
      const data = {
        water: mixWater,
        entries: mixEntries.map((e) => ({ id: e.pigment.id, weight: e.weight })),
      };
      localStorage.setItem(LS_MIX_KEY, JSON.stringify(data));
    } catch (_) {}
  }

  function loadMixingWell() {
    try {
      const raw = localStorage.getItem(LS_MIX_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (_) {
      return null;
    }
  }

  /**
   * Save a drawing record (metadata + thumbnail in localStorage,
   * gzipped KM buffers in IndexedDB with localStorage image fallback).
   */
  async function saveDrawing(sim, meta) {
    const id = meta.id || `drw-${Date.now().toString(36)}`;
    const thumbDataUrl = makeThumbnailDataUrl(sim.canvas, 340);

    let storedInIdb = false;
    if (typeof sim.exportLayerData === 'function') {
      const layers = sim.exportLayerData();
      if (layers) {
        const [kComp, sComp] = await Promise.all([
          gzipBytes(layers.dryK),
          gzipBytes(layers.dryS),
        ]);
        storedInIdb = await idbPut(id, {
          width: layers.width,
          height: layers.height,
          dryK: kComp.bytes,
          kGzipped: kComp.gzipped,
          dryS: sComp.bytes,
          sGzipped: sComp.gzipped,
          mask: layers.mask || null,
        });
      }
    }

    // Fallback image in localStorage if IndexedDB was unavailable
    if (!storedInIdb) {
      try {
        localStorage.setItem(LS_FALLBACK_PREFIX + id, makeThumbnailDataUrl(sim.canvas, 800));
      } catch (_) {}
    } else {
      try {
        localStorage.removeItem(LS_FALLBACK_PREFIX + id);
      } catch (_) {}
    }

    const entry = {
      id,
      name: meta.name || 'Untitled',
      templateId: meta.templateId || 'blank',
      paperPreset: meta.paperPreset || 'cold-press',
      pageSizeId: meta.pageSizeId || 'landscape',
      updatedAt: Date.now(),
      thumbDataUrl,
    };

    const list = readGalleryIndex().filter((item) => item.id !== id);
    list.unshift(entry);
    while (list.length > MAX_SAVED) {
      const removed = list.pop();
      if (removed) {
        idbDelete(removed.id);
        try {
          localStorage.removeItem(LS_FALLBACK_PREFIX + removed.id);
        } catch (_) {}
      }
    }
    writeGalleryIndex(list);
    setActiveDrawingId(id);
    return entry;
  }

  async function loadDrawingPayload(id) {
    const idbPayload = await idbGet(id);
    if (idbPayload && idbPayload.dryK && idbPayload.dryS) {
      const [dryK, dryS] = await Promise.all([
        gunzipBytes(idbPayload.dryK, idbPayload.kGzipped),
        gunzipBytes(idbPayload.dryS, idbPayload.sGzipped),
      ]);
      return {
        type: 'layers',
        width: idbPayload.width,
        height: idbPayload.height,
        dryK,
        dryS,
        mask: idbPayload.mask || null,
      };
    }

    const fallbackUrl = (() => {
      try {
        return localStorage.getItem(LS_FALLBACK_PREFIX + id);
      } catch (_) {
        return null;
      }
    })();
    if (isSafeRasterDataUrl(fallbackUrl)) {
      return { type: 'image', dataUrl: fallbackUrl };
    }

    const meta = readGalleryIndex().find((m) => m.id === id);
    if (meta && isSafeRasterDataUrl(meta.thumbDataUrl)) {
      return { type: 'image', dataUrl: meta.thumbDataUrl };
    }
    return null;
  }

  async function deleteDrawing(id) {
    const list = readGalleryIndex().filter((item) => item.id !== id);
    writeGalleryIndex(list);
    if (getActiveDrawingId() === id) {
      setActiveDrawingId(list[0] ? list[0].id : null);
    }
    await idbDelete(id);
    try {
      localStorage.removeItem(LS_FALLBACK_PREFIX + id);
    } catch (_) {}
    return list;
  }

  Aquarelle.Storage = {
    readGalleryIndex,
    getActiveDrawingId,
    setActiveDrawingId,
    saveMixingWell,
    loadMixingWell,
    saveDrawing,
    loadDrawingPayload,
    deleteDrawing,
  };
})(window);
