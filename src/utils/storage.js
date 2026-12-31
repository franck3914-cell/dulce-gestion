import { INITIAL_INSUMOS, DEFAULT_SETTINGS } from '../data/initialCatalog';

export const STORAGE_KEY = 'dulce_gestion_db_v1';

export function generateId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getInitialDatabase() {
  return {
    version: 1,
    insumos: INITIAL_INSUMOS.map((item) => ({ ...item })),
    recetas: [],
    pedidos: [],
    compras: [],
    ajustes: { ...DEFAULT_SETTINGS }
  };
}

export function loadDatabase() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = getInitialDatabase();
      saveDatabase(initial);
      return initial;
    }
    const parsed = JSON.parse(raw);
    const mergedAjustes = {
      ...DEFAULT_SETTINGS,
      ...(parsed.ajustes && typeof parsed.ajustes === 'object' ? parsed.ajustes : {})
    };
    if (mergedAjustes.nombreEmprendimiento === 'Dulce Gestión') {
      mergedAjustes.nombreEmprendimiento = 'Sweet Memories';
    }
    const normalizedPedidos = Array.isArray(parsed.pedidos)
      ? parsed.pedidos.map((p) => {
          const sena = Math.max(0, Number(p.sena) || 0);
          let estado = p.estado || 'Pendiente';
          if (estado === 'En preparación') {
            estado = sena > 0 ? 'Señado' : 'Pendiente';
          }
          const canal = p.canal === 'Feria' ? 'Feria' : 'Encargo';
          const costoPuesto = Math.max(0, Number(p.costoPuesto) || 0);
          const medioPago = typeof p.medioPago === 'string' ? p.medioPago : '';
          return { ...p, estado, sena, canal, costoPuesto, medioPago };
        })
      : [];
    return {
      version: 1,
      insumos: Array.isArray(parsed.insumos) ? parsed.insumos : INITIAL_INSUMOS.map((i) => ({ ...i })),
      recetas: Array.isArray(parsed.recetas) ? parsed.recetas : [],
      pedidos: normalizedPedidos,
      compras: Array.isArray(parsed.compras) ? parsed.compras : [],
      ajustes: mergedAjustes
    };
  } catch (err) {
    console.error('Error al leer localStorage:', err);
    return getInitialDatabase();
  }
}

export function saveDatabase(db) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    return { ok: true };
  } catch (err) {
    console.error('Error al guardar en localStorage:', err);
    return {
      ok: false,
      error: 'Espacio insuficiente en el dispositivo. Probá eliminar fotos de tickets viejas o exportar un respaldo.'
    };
  }
}

export function validateBackupData(data) {
  if (!data || typeof data !== 'object') {
    return { valid: false, message: 'El archivo no tiene un formato JSON válido.' };
  }
  if (!Array.isArray(data.insumos)) {
    return { valid: false, message: 'Falta la lista de insumos en el archivo de respaldo.' };
  }
  return {
    valid: true,
    normalized: {
      version: 1,
      insumos: data.insumos,
      recetas: Array.isArray(data.recetas) ? data.recetas : [],
      pedidos: Array.isArray(data.pedidos) ? data.pedidos : [],
      compras: Array.isArray(data.compras) ? data.compras : [],
      ajustes: {
        ...DEFAULT_SETTINGS,
        ...(data.ajustes && typeof data.ajustes === 'object' ? data.ajustes : {})
      }
    }
  };
}

export function estimateStorageUsageKB() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || '';
    const bytes = new Blob([raw]).size;
    return Math.round(bytes / 1024);
  } catch {
    return 0;
  }
}
