// Utilidades de formato argentino (ARS), cálculos de insumos, recetas, pedidos y compresión de tickets

export function formatARS(value, options = {}) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '$0';
  const { decimals = null } = options;
  const isWhole = Math.abs(num - Math.round(num)) < 0.005;
  const minFrac = decimals !== null ? decimals : isWhole ? 0 : 2;
  const maxFrac = decimals !== null ? decimals : 2;

  const formatted = new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: minFrac,
    maximumFractionDigits: maxFrac
  }).format(num);

  return `$${formatted}`;
}

export function formatNumberAR(value, maxDecimals = 2) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '0';
  return new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals
  }).format(num);
}

/**
 * Convierte la unidad del paquete a unidad base de uso en receta:
 * kg -> gr (*1000)
 * lt -> ml (*1000)
 * gr -> gr
 * ml -> ml
 * unidades -> unidades
 */
export function getBaseUnitInfo(unidad, cantidad) {
  const qty = Number(cantidad) || 0;
  switch (unidad) {
    case 'kg':
      return { baseUnit: 'gr', baseQuantity: qty * 1000, shortLabel: 'gr' };
    case 'lt':
      return { baseUnit: 'ml', baseQuantity: qty * 1000, shortLabel: 'ml' };
    case 'gr':
      return { baseUnit: 'gr', baseQuantity: qty, shortLabel: 'gr' };
    case 'ml':
      return { baseUnit: 'ml', baseQuantity: qty, shortLabel: 'ml' };
    default:
      return { baseUnit: 'unidades', baseQuantity: qty, shortLabel: 'u.' };
  }
}

/**
 * Costo por unidad base ($/gr, $/ml o $/unidad)
 */
export function getUnitCost(insumo) {
  if (!insumo) return 0;
  const { baseQuantity } = getBaseUnitInfo(insumo.unidad, insumo.cantidad);
  const price = Number(insumo.precio) || 0;
  if (baseQuantity <= 0 || price <= 0) return 0;
  return price / baseQuantity;
}

export function formatUnitCost(insumo) {
  const { shortLabel } = getBaseUnitInfo(insumo.unidad, insumo.cantidad);
  const cost = getUnitCost(insumo);
  if (cost <= 0) return `$0/${shortLabel}`;
  if (cost < 1) {
    return `${formatARS(cost, { decimals: 2 })}/${shortLabel}`;
  }
  return `${formatARS(cost)}/${shortLabel}`;
}

/**
 * Calcula todos los valores financieros de una receta usando los precios actuales de insumos.
 * Soporta porcentajes 100% editables y modo opcional de precio final manual.
 */
export function calculateRecipeCost(recipe, insumosMap) {
  const rendimiento = Math.max(1, Number(recipe.rendimiento) || 1);
  const items = (recipe.items || []).map((item) => {
    const insumo = insumosMap.get(item.insumoId);
    const qty = Number(item.cantidad) || 0;
    const unitCost = insumo ? getUnitCost(insumo) : 0;
    const baseInfo = insumo ? getBaseUnitInfo(insumo.unidad, insumo.cantidad) : { baseUnit: 'gr', shortLabel: 'gr' };
    const subtotal = unitCost * qty;
    const missingPrice = !insumo || (Number(insumo.precio) || 0) <= 0;
    return {
      ...item,
      insumo,
      unidadUso: baseInfo.baseUnit,
      shortLabel: baseInfo.shortLabel,
      unitCost,
      subtotal,
      missingPrice
    };
  });

  const costoInsumos = items.reduce((acc, it) => acc + it.subtotal, 0);
  const hasMissingPrices = items.some((it) => it.missingPrice);

  const pctServicios = Math.max(0, Number(recipe.pctServicios) || 0);
  const pctManoDeObra = Math.max(0, Number(recipe.pctManoDeObra) || 0);

  const servicios = costoInsumos * (pctServicios / 100);
  const manoDeObra = costoInsumos * (pctManoDeObra / 100);

  const useManualPrice = Boolean(recipe.usarPrecioManual) && Number(recipe.precioManual) > 0;
  let gananciaNeta = 0;
  let pctGananciaEfectivo = Number(recipe.pctGanancia) || 0;
  let precioTotal = 0;

  if (useManualPrice) {
    precioTotal = Number(recipe.precioManual) || 0;
    gananciaNeta = precioTotal - costoInsumos - servicios - manoDeObra;
    pctGananciaEfectivo = costoInsumos > 0 ? (gananciaNeta / costoInsumos) * 100 : 0;
  } else {
    pctGananciaEfectivo = Math.max(0, Number(recipe.pctGanancia) || 0);
    gananciaNeta = costoInsumos * (pctGananciaEfectivo / 100);
    precioTotal = costoInsumos + servicios + manoDeObra + gananciaNeta;
  }

  const precioUnitario = precioTotal / rendimiento;

  return {
    items,
    rendimiento,
    costoInsumos,
    servicios,
    manoDeObra,
    gananciaNeta,
    pctServicios,
    pctManoDeObra,
    pctGananciaEfectivo,
    precioTotal,
    precioUnitario,
    useManualPrice,
    hasMissingPrices,
    // Desglose unitario (por unidad/porción del rendimiento)
    unitario: {
      costoInsumos: costoInsumos / rendimiento,
      servicios: servicios / rendimiento,
      manoDeObra: manoDeObra / rendimiento,
      gananciaNeta: gananciaNeta / rendimiento,
      precio: precioUnitario
    }
  };
}

/**
 * Calcula los totales de un pedido a partir de su snapshot guardado.
 */
export function calculateOrderTotals(order) {
  const items = order.items || [];
  let reposicion = 0;
  let servicios = 0;
  let manoDeObra = 0;
  let gananciaNeta = 0;
  let subtotalProductos = 0;

  for (const item of items) {
    const qty = Number(item.cantidad) || 0;
    const precioUnit = Number(item.precioUnitario) || 0;
    const lineTotal = precioUnit * qty;
    subtotalProductos += lineTotal;

    if (item.tipo === 'manual') {
      const costoUnit = Number(item.costoInsumosUnitario) || 0;
      const lineCosto = costoUnit * qty;
      reposicion += lineCosto;
      gananciaNeta += lineTotal - lineCosto;
    } else {
      reposicion += (Number(item.costoInsumosUnitario) || 0) * qty;
      servicios += (Number(item.serviciosUnitario) || 0) * qty;
      manoDeObra += (Number(item.manoDeObraUnitario) || 0) * qty;
      gananciaNeta += (Number(item.gananciaNetaUnitario) || 0) * qty;
    }
  }

  const envio = Math.max(0, Number(order.envio) || 0);
  const total = subtotalProductos + envio;

  return {
    subtotalProductos,
    envio,
    total,
    reposicion,
    servicios,
    manoDeObra,
    gananciaNeta
  };
}

/**
 * Retorna la fecha local YYYY-MM-DD de hoy.
 */
export function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateAR(isoDate) {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/**
 * Filtra una fecha YYYY-MM-DD según período: 'hoy' | 'semana' | 'mes' | 'todo'
 */
export function isDateInPeriod(isoDate, period) {
  if (period === 'todo') return true;
  if (!isoDate) return false;

  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return false;
  const target = new Date(parts[0], parts[1] - 1, parts[2]);

  if (period === 'hoy') {
    return target.getTime() === todayStart.getTime();
  }
  if (period === 'semana') {
    const dayOfWeek = todayStart.getDay(); // 0 domingo .. 6 sábado
    const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const monday = new Date(todayStart);
    monday.setDate(todayStart.getDate() - diffToMonday);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return target >= monday && target <= sunday;
  }
  if (period === 'mes') {
    return target.getFullYear() === todayStart.getFullYear() && target.getMonth() === todayStart.getMonth();
  }
  return true;
}

/**
 * Genera el mensaje formateado para copiar/enviar por WhatsApp.
 */
export function formatOrderForWhatsApp(order, nombreEmprendimiento = 'Sweet Memories') {
  const totals = calculateOrderTotals(order);
  const lines = [
    `🧁 *${nombreEmprendimiento}*`,
    `📋 *Detalle del pedido*`,
    order.cliente ? `👤 Cliente: *${order.cliente}*` : null,
    order.fecha ? `📅 Fecha: ${formatDateAR(order.fecha)}` : null,
    '',
    '*Productos:*'
  ].filter((l) => l !== null);

  for (const item of order.items || []) {
    const sub = (Number(item.precioUnitario) || 0) * (Number(item.cantidad) || 0);
    lines.push(`• ${item.cantidad}x ${item.nombre} — ${formatARS(sub)}`);
  }

  if (totals.envio > 0) {
    lines.push(`• Envío — ${formatARS(totals.envio)}`);
  }

  lines.push('');
  lines.push(`💰 *Total: ${formatARS(totals.total)}*`);

  if (order.notas && order.notas.trim()) {
    lines.push(`📝 Notas: ${order.notas.trim()}`);
  }

  lines.push('');
  lines.push('¡Muchas gracias por tu pedido! 🌷');

  return lines.join('\n');
}

/**
 * Comprime una imagen en el navegador usando <canvas> (máx 600px de ancho, JPEG calidad 0.55)
 * para ahorrar espacio en localStorage.
 */
export function compressTicketImage(file, maxWidth = 600, quality = 0.55) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Archivo de imagen inválido'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const approxKB = Math.round((dataUrl.length * 3) / 4 / 1024);
        resolve({ dataUrl, sizeKB: approxKB, width, height });
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}
