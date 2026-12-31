// Utilidades de formato argentino (ARS), cálculos de insumos, recetas, redondeo, pedidos y compresión de tickets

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
 * Redondeo configurable de precios:
 * - 'nearest_100': al $100 más cercano (Math.round(v / 100) * 100)
 * - 'ceil_100': siempre hacia arriba al $100 (Math.ceil(v / 100) * 100)
 * - 'floor_100': siempre hacia abajo al $100 (Math.floor(v / 100) * 100)
 * - 'exact': sin redondeo
 */
export function applyPriceRounding(value, mode = 'nearest_100') {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  switch (mode) {
    case 'ceil_100':
      return Math.ceil(num / 100) * 100;
    case 'floor_100':
      return Math.floor(num / 100) * 100;
    case 'exact':
      return num;
    case 'nearest_100':
    default:
      return Math.round(num / 100) * 100;
  }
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
 * Calcula todos los valores financieros de una receta usando los precios actuales de insumos:
 * - Separa Costo Ingredientes y Costo Packaging
 * - Servicios (%) se calcula EXCLUSIVAMENTE sobre Costo Ingredientes (sin Packaging)
 * - Costo Base Total = Costo Ingredientes + Costo Packaging + Servicios
 * - Soporta edición bidireccional (% o monto manual en $) en Servicios, Mano de Obra y Ganancia Neta
 * - Soporta Precio Final manual (recalculando Ganancia Neta $ y %)
 * - Aplica redondeo configurable al Precio de Venta Total
 */
export function calculateRecipeCost(recipe, insumosMap, roundingMode = 'nearest_100') {
  const rendimiento = Math.max(1, Number(recipe.rendimiento) || 1);
  const items = (recipe.items || []).map((item) => {
    const insumo = insumosMap.get(item.insumoId);
    const qty = Number(item.cantidad) || 0;
    const unitCost = insumo ? getUnitCost(insumo) : 0;
    const baseInfo = insumo
      ? getBaseUnitInfo(insumo.unidad, insumo.cantidad)
      : { baseUnit: 'gr', shortLabel: 'gr' };
    const subtotal = unitCost * qty;
    const missingPrice = !insumo || (Number(insumo.precio) || 0) <= 0;
    const isPackaging = insumo?.categoria === 'Packaging';
    return {
      ...item,
      insumo,
      isPackaging,
      unidadUso: baseInfo.baseUnit,
      shortLabel: baseInfo.shortLabel,
      unitCost,
      subtotal,
      missingPrice
    };
  });

  const costoIngredientes = items
    .filter((it) => !it.isPackaging)
    .reduce((acc, it) => acc + it.subtotal, 0);
  const costoPackaging = items
    .filter((it) => it.isPackaging)
    .reduce((acc, it) => acc + it.subtotal, 0);
  const costoInsumos = costoIngredientes + costoPackaging;
  const hasMissingPrices = items.some((it) => it.missingPrice);

  // 1. Servicios (base: EXCLUSIVAMENTE Costo Ingredientes)
  let servicios = 0;
  let pctServiciosEfectivo = 0;
  if (recipe.serviciosModo === 'monto') {
    servicios = Math.max(0, Number(recipe.montoServicios) || 0);
    pctServiciosEfectivo = costoIngredientes > 0 ? (servicios / costoIngredientes) * 100 : 0;
  } else {
    pctServiciosEfectivo = Math.max(0, Number(recipe.pctServicios) || 0);
    servicios = costoIngredientes * (pctServiciosEfectivo / 100);
  }

  // Costo Base Total = Ingredientes + Packaging + Servicios
  const costoBaseTotal = costoIngredientes + costoPackaging + servicios;

  // 2. Mano de Obra (base: Costo Insumos)
  let manoDeObra = 0;
  let pctManoDeObraEfectivo = 0;
  if (recipe.manoDeObraModo === 'monto') {
    manoDeObra = Math.max(0, Number(recipe.montoManoDeObra) || 0);
    pctManoDeObraEfectivo = costoInsumos > 0 ? (manoDeObra / costoInsumos) * 100 : 0;
  } else {
    pctManoDeObraEfectivo = Math.max(0, Number(recipe.pctManoDeObra) || 0);
    manoDeObra = costoInsumos * (pctManoDeObraEfectivo / 100);
  }

  // 3. Ganancia Neta y Precio Final
  const useManualPrice = Boolean(recipe.usarPrecioManual) && Number(recipe.precioManual) > 0;
  let gananciaNetaSinRedondeo = 0;
  let precioSinRedondeo = 0;
  let precioTotal = 0;
  let gananciaNeta = 0;
  let pctGananciaEfectivo = 0;

  if (useManualPrice) {
    precioSinRedondeo = Number(recipe.precioManual) || 0;
    precioTotal = precioSinRedondeo;
    gananciaNeta = precioTotal - costoIngredientes - costoPackaging - servicios - manoDeObra;
    gananciaNetaSinRedondeo = gananciaNeta;
    pctGananciaEfectivo = costoInsumos > 0 ? (gananciaNeta / costoInsumos) * 100 : 0;
  } else {
    if (recipe.gananciaModo === 'monto') {
      gananciaNetaSinRedondeo = Math.max(0, Number(recipe.montoGanancia) || 0);
    } else {
      const pctGan = Math.max(0, Number(recipe.pctGanancia) || 0);
      gananciaNetaSinRedondeo = costoInsumos * (pctGan / 100);
    }

    precioSinRedondeo = costoBaseTotal + manoDeObra + gananciaNetaSinRedondeo;
    precioTotal = applyPriceRounding(precioSinRedondeo, roundingMode);
    // Ajustamos la ganancia neta con la diferencia del redondeo para que el desglose cierre 100% con el precio cobrado
    gananciaNeta = precioTotal - costoIngredientes - costoPackaging - servicios - manoDeObra;
    pctGananciaEfectivo = costoInsumos > 0 ? (gananciaNeta / costoInsumos) * 100 : 0;
  }

  const ajusteRedondeo = precioTotal - precioSinRedondeo;
  const precioUnitario = precioTotal / rendimiento;

  return {
    items,
    rendimiento,
    costoIngredientes,
    costoPackaging,
    costoInsumos,
    servicios,
    costoBaseTotal,
    manoDeObra,
    gananciaNeta,
    gananciaNetaSinRedondeo,
    pctServicios: pctServiciosEfectivo,
    pctManoDeObra: pctManoDeObraEfectivo,
    pctGananciaEfectivo,
    precioSinRedondeo,
    ajusteRedondeo,
    precioTotal,
    precioUnitario,
    useManualPrice,
    hasMissingPrices,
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
 * Calcula los totales financieros de un pedido, incluyendo Seña y Saldo Pendiente.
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
  const costoPuesto = Math.max(0, Number(order.costoPuesto) || 0);
  const total = subtotalProductos + envio;
  const sena = Math.max(0, Number(order.sena) || 0);
  const saldoPendiente = order.estado === 'Pagado' ? 0 : Math.max(0, total - sena);
  const gananciaNetaBruta = gananciaNeta;
  const gananciaNetaReal = gananciaNeta - costoPuesto;

  return {
    subtotalProductos,
    envio,
    costoPuesto,
    total,
    sena,
    saldoPendiente,
    reposicion,
    servicios,
    manoDeObra,
    gananciaNetaBruta,
    gananciaNeta: gananciaNetaReal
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
    const dayOfWeek = todayStart.getDay();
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
 * Genera el mensaje formateado para copiar/enviar por WhatsApp con Total, Seña y Saldo Pendiente.
 */
export function formatOrderForWhatsApp(order, nombreEmprendimiento = 'Sweet Memories') {
  const totals = calculateOrderTotals(order);
  const isFeria = order.canal === 'Feria';
  const lines = [
    `🧁 *${nombreEmprendimiento}*`,
    isFeria ? `🎪 *Resumen de Venta en Feria*` : `📋 *Detalle del pedido*`,
    order.cliente ? (isFeria ? `📍 Feria: *${order.cliente}*` : `👤 Cliente: *${order.cliente}*`) : null,
    order.fecha ? `📅 Fecha: ${formatDateAR(order.fecha)}` : null,
    order.medioPago ? `💳 Medio de pago: ${order.medioPago}` : null,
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

  if (isFeria) {
    if (totals.costoPuesto > 0) {
      lines.push(`🏷️ Costo del puesto / gastos: -${formatARS(totals.costoPuesto)}`);
    }
    lines.push(`✨ Ganancia neta real: ${formatARS(totals.gananciaNeta)}`);
  } else if (order.estado === 'Pagado') {
    if (totals.sena > 0) {
      lines.push(`💵 Seña abonada: ${formatARS(totals.sena)}`);
    }
    lines.push(`✅ *Estado: Pagado (Saldo pendiente: $0)*`);
  } else if (totals.sena > 0 || order.estado === 'Señado') {
    lines.push(`💵 Seña abonada: ${formatARS(totals.sena)}`);
    lines.push(`🧾 *Resta pagar / Saldo pendiente: ${formatARS(totals.saldoPendiente)}*`);
  } else {
    lines.push(`🧾 *Saldo pendiente: ${formatARS(totals.saldoPendiente)}*`);
  }

  if (order.notas && order.notas.trim()) {
    lines.push(`📝 Notas: ${order.notas.trim()}`);
  }

  if (!isFeria) {
    lines.push('');
    lines.push('¡Muchas gracias por tu pedido! 🌷');
  }

  return lines.join('\n');
}

/**
 * Comprime una imagen en el cliente usando <canvas> HTML5 (máx 600px de ancho, JPEG calidad 0.55)
 * para guardarla liviana en base64 dentro de localStorage.
 * Usa createObjectURL con fallback a FileReader para soportar fotos de alta resolución en Android/iOS.
 */
export function compressTicketImage(file, maxWidth = 600, quality = 0.55) {
  return new Promise((resolve, reject) => {
    const compressLoadedImage = (img, cleanup) => {
      try {
        const naturalW = img.naturalWidth || img.width;
        const naturalH = img.naturalHeight || img.height;
        if (!naturalW || !naturalH) {
          throw new Error('No se pudieron leer las dimensiones de la imagen');
        }
        const scale = naturalW > maxWidth ? maxWidth / naturalW : 1;
        const width = Math.max(1, Math.round(naturalW * scale));
        const height = Math.max(1, Math.round(naturalH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const approxKB = Math.max(1, Math.round((dataUrl.length * 3) / 4 / 1024));
        cleanup?.();
        resolve({ dataUrl, sizeKB: approxKB, width, height });
      } catch (err) {
        cleanup?.();
        reject(err);
      }
    };

    const loadViaFileReader = () => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada'));
      reader.onload = (e) => {
        const img = new Image();
        img.onerror = () => reject(new Error('Formato de imagen no compatible'));
        img.onload = () => compressLoadedImage(img);
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    };

    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => compressLoadedImage(img, () => URL.revokeObjectURL(objectUrl));
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        loadViaFileReader();
      };
      img.src = objectUrl;
    } else {
      loadViaFileReader();
    }
  });
}
