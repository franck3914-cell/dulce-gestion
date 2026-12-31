import React, { useMemo, useState } from 'react';
import {
  Plus,
  ShoppingBag,
  Copy,
  Send,
  Pencil,
  Trash2,
  Calendar,
  Minus,
  PlusCircle,
  Truck,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Search,
  Wallet
} from 'lucide-react';
import ModalSheet from '../ui/ModalSheet';
import ConfirmDialog from '../ui/ConfirmDialog';
import EmptyState from '../ui/EmptyState';
import { ORDER_STATUSES } from '../../data/initialCatalog';
import {
  calculateOrderTotals,
  calculateRecipeCost,
  formatARS,
  formatDateAR,
  formatOrderForWhatsApp,
  getTodayISO,
  isDateInPeriod
} from '../../utils/calculations';
import { generateId } from '../../utils/storage';
import { openExternalUrl } from '../../utils/updater';

const PERIODS = [
  { id: 'hoy', label: 'Hoy' },
  { id: 'semana', label: 'Esta semana' },
  { id: 'mes', label: 'Este mes' },
  { id: 'todo', label: 'Todo' }
];

const STATUS_BADGE_STYLES = {
  Pendiente: 'bg-amber-100 text-amber-800 border-amber-200',
  Señado: 'bg-sky-100 text-sky-800 border-sky-200',
  Pagado: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Entregado: 'bg-violet-100 text-violet-800 border-violet-200'
};

export default function PedidosTab({
  pedidos,
  recetas,
  insumos,
  ajustes,
  onSavePedido,
  onUpdateOrderStatus,
  onDeletePedido,
  onGoToRecetas,
  showToast
}) {
  const [period, setPeriod] = useState('mes');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [expandedBreakdown, setExpandedBreakdown] = useState({});

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(null);
  const [recipeSearch, setRecipeSearch] = useState('');
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualDraft, setManualDraft] = useState({
    nombre: '',
    cantidad: '1',
    precioUnitario: '',
    costoInsumosUnitario: ''
  });
  const [deleteTarget, setDeleteTarget] = useState(null);

  const roundingMode = ajustes.redondeoPrecios || 'nearest_100';

  const insumosMap = useMemo(() => {
    const map = new Map();
    for (const it of insumos) map.set(it.id, it);
    return map;
  }, [insumos]);

  const recipesWithCalc = useMemo(() => {
    return recetas.map((recipe) => ({
      recipe,
      calc: calculateRecipeCost(recipe, insumosMap, roundingMode)
    }));
  }, [recetas, insumosMap, roundingMode]);

  // Pedidos dentro del período elegido
  const periodOrders = useMemo(() => {
    return pedidos
      .filter((p) => isDateInPeriod(p.fecha, period))
      .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '') || (b.createdAt || 0) - (a.createdAt || 0));
  }, [pedidos, period]);

  // Resumen financiero del período incluyendo Saldos por cobrar ($)
  const summary = useMemo(() => {
    const acc = {
      totalVendido: 0,
      saldosPorCobrar: 0,
      reposicion: 0,
      servicios: 0,
      manoDeObra: 0,
      gananciaNeta: 0,
      envios: 0,
      count: periodOrders.length,
      pagados: 0,
      senados: 0
    };
    for (const order of periodOrders) {
      const t = calculateOrderTotals(order);
      acc.totalVendido += t.total;
      acc.reposicion += t.reposicion;
      acc.servicios += t.servicios;
      acc.manoDeObra += t.manoDeObra;
      acc.gananciaNeta += t.gananciaNeta;
      acc.envios += t.envio;
      if (order.estado === 'Pagado') acc.pagados += 1;
      if (order.estado === 'Señado') acc.senados += 1;
      if (order.estado === 'Pendiente' || order.estado === 'Señado') {
        acc.saldosPorCobrar += t.saldoPendiente;
      }
    }
    return acc;
  }, [periodOrders]);

  const statusCounts = useMemo(() => {
    const map = { Todos: periodOrders.length };
    for (const st of ORDER_STATUSES) map[st.id] = 0;
    for (const order of periodOrders) {
      if (map[order.estado] !== undefined) map[order.estado] += 1;
    }
    return map;
  }, [periodOrders]);

  const visibleOrders = useMemo(() => {
    if (statusFilter === 'Todos') return periodOrders;
    return periodOrders.filter((o) => o.estado === statusFilter);
  }, [periodOrders, statusFilter]);

  const openCreateModal = () => {
    setForm({
      id: null,
      fecha: getTodayISO(),
      cliente: '',
      notas: '',
      estado: 'Pendiente',
      sena: '',
      envio: '',
      items: [],
      createdAt: Date.now()
    });
    setRecipeSearch('');
    setShowManualForm(false);
    setManualDraft({ nombre: '', cantidad: '1', precioUnitario: '', costoInsumosUnitario: '' });
    setModalOpen(true);
  };

  const openEditModal = (order) => {
    setForm({
      ...order,
      sena: order.sena ? String(order.sena) : '',
      envio: order.envio ? String(order.envio) : '',
      items: (order.items || []).map((it) => ({ ...it }))
    });
    setRecipeSearch('');
    setShowManualForm(false);
    setManualDraft({ nombre: '', cantidad: '1', precioUnitario: '', costoInsumosUnitario: '' });
    setModalOpen(true);
  };

  const addRecipeToOrder = (recipe, calc, mode = 'total') => {
    const useUnit = mode === 'unidad' && calc.rendimiento > 1;
    const itemName = useUnit ? `${recipe.nombre} (por u.)` : recipe.nombre;
    const snap = useUnit
      ? {
          precioUnitario: calc.unitario.precio,
          costoInsumosUnitario: calc.unitario.costoInsumos,
          serviciosUnitario: calc.unitario.servicios,
          manoDeObraUnitario: calc.unitario.manoDeObra,
          gananciaNetaUnitario: calc.unitario.gananciaNeta
        }
      : {
          precioUnitario: calc.precioTotal,
          costoInsumosUnitario: calc.costoInsumos,
          serviciosUnitario: calc.servicios,
          manoDeObraUnitario: calc.manoDeObra,
          gananciaNetaUnitario: calc.gananciaNeta
        };

    setForm((prev) => {
      const existingIdx = prev.items.findIndex(
        (it) => it.tipo === 'receta' && it.recetaId === recipe.id && it.modo === mode
      );
      if (existingIdx >= 0) {
        const nextItems = prev.items.map((it, idx) =>
          idx === existingIdx ? { ...it, cantidad: (Number(it.cantidad) || 0) + 1 } : it
        );
        return { ...prev, items: nextItems };
      }
      return {
        ...prev,
        items: [
          ...prev.items,
          {
            id: generateId('oi'),
            tipo: 'receta',
            recetaId: recipe.id,
            modo: mode,
            nombre: itemName,
            cantidad: 1,
            ...snap
          }
        ]
      };
    });
  };

  const addManualItemToOrder = () => {
    const nombre = manualDraft.nombre.trim();
    const cantidad = Math.max(1, Number(manualDraft.cantidad) || 1);
    const precioUnitario = Number(manualDraft.precioUnitario);
    const costoInsumosUnitario =
      manualDraft.costoInsumosUnitario === ''
        ? 0
        : Math.max(0, Number(manualDraft.costoInsumosUnitario) || 0);

    if (!nombre) {
      showToast('Escribí el nombre del ítem manual', 'error');
      return;
    }
    if (!Number.isFinite(precioUnitario) || precioUnitario <= 0) {
      showToast('Ingresá un precio válido', 'error');
      return;
    }

    setForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: generateId('man'),
          tipo: 'manual',
          nombre,
          cantidad,
          precioUnitario,
          costoInsumosUnitario,
          serviciosUnitario: 0,
          manoDeObraUnitario: 0,
          gananciaNetaUnitario: precioUnitario - costoInsumosUnitario
        }
      ]
    }));
    setManualDraft({ nombre: '', cantidad: '1', precioUnitario: '', costoInsumosUnitario: '' });
    setShowManualForm(false);
  };

  const updateItemQuantity = (itemId, delta) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items
        .map((it) => (it.id === itemId ? { ...it, cantidad: (Number(it.cantidad) || 0) + delta } : it))
        .filter((it) => it.cantidad > 0)
    }));
  };

  const removeItemFromOrder = (itemId) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((it) => it.id !== itemId)
    }));
  };

  const liveOrderTotals = useMemo(() => {
    if (!form) return null;
    return calculateOrderTotals({
      ...form,
      sena: Number(form.sena) || 0,
      envio: Number(form.envio) || 0
    });
  }, [form]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form) return;
    if (!form.cliente.trim()) {
      showToast('Ingresá el nombre del cliente', 'error');
      return;
    }
    if (!form.items || form.items.length === 0) {
      showToast('Agregá al menos un producto o ítem manual al pedido', 'error');
      return;
    }

    const orderToSave = {
      id: form.id || generateId('ped'),
      fecha: form.fecha || getTodayISO(),
      cliente: form.cliente.trim(),
      notas: (form.notas || '').trim(),
      estado: form.estado || 'Pendiente',
      sena: Math.max(0, Number(form.sena) || 0),
      envio: Math.max(0, Number(form.envio) || 0),
      items: form.items,
      createdAt: form.createdAt || Date.now()
    };

    onSavePedido(orderToSave);
    setModalOpen(false);
    showToast(form.id ? 'Pedido actualizado' : 'Pedido registrado');
  };

  const handleCopyWhatsApp = async (order) => {
    const text = formatOrderForWhatsApp(order, ajustes.nombreEmprendimiento);
    try {
      await navigator.clipboard.writeText(text);
      showToast('Detalle copiado para WhatsApp');
    } catch {
      showToast('No se pudo copiar al portapapeles', 'error');
    }
  };

  const handleOpenWhatsApp = (order) => {
    const text = formatOrderForWhatsApp(order, ajustes.nombreEmprendimiento);
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    openExternalUrl(url);
  };

  const filteredModalRecipes = useMemo(() => {
    const q = recipeSearch.trim().toLowerCase();
    return recipesWithCalc.filter(({ recipe }) => !q || recipe.nombre.toLowerCase().includes(q));
  }, [recipesWithCalc, recipeSearch]);

  const toggleBreakdown = (orderId) => {
    setExpandedBreakdown((prev) => ({ ...prev, [orderId]: prev[orderId] === false ? true : false }));
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold text-tinta">Pedidos y Ventas</h1>
          <p className="text-xs text-gray-500">Tu cuaderno digital, señas y caja separada</p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 rounded-xl bg-rosa-400 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rosa-500 active:scale-95"
        >
          <Plus className="h-4 w-4" />
          Pedido
        </button>
      </div>

      {/* Selector de Período */}
      <div className="grid grid-cols-4 gap-1 rounded-2xl border border-rose-100 bg-white p-1 shadow-card">
        {PERIODS.map((p) => {
          const active = period === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                active ? 'bg-rosa-400 text-white shadow-sm' : 'text-gray-500 hover:text-tinta'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* Tarjeta Resumen / Caja del período */}
      <div className="rounded-2xl border border-rosa-200/80 bg-gradient-to-br from-white via-rosa-50/40 to-amber-50/30 p-4 shadow-soft">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-rosa-600">
              Total vendido ({PERIODS.find((p) => p.id === period)?.label})
            </p>
            <div className="mt-0.5 text-3xl font-extrabold tracking-tight tabular-nums text-tinta">
              {formatARS(summary.totalVendido)}
            </div>
          </div>
          <div className="text-right">
            <span className="inline-flex items-center rounded-full bg-rosa-100 px-2.5 py-1 text-xs font-bold text-rosa-600">
              {summary.count} {summary.count === 1 ? 'pedido' : 'pedidos'}
            </span>
            {summary.count > 0 && (
              <p className="mt-1 text-[11px] font-medium text-emerald-700">
                {summary.pagados} pag. · {summary.senados} señ.
              </p>
            )}
          </div>
        </div>

        {/* Indicador de Saldos por cobrar ($) */}
        <div className="mt-3 flex items-center justify-between rounded-xl border border-amber-200/90 bg-amber-50/70 px-3 py-2">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-amber-600" />
            <div>
              <p className="text-[11px] font-bold text-amber-800">Saldos por cobrar</p>
              <p className="text-[10px] text-amber-700">Pedidos pendientes y señados</p>
            </div>
          </div>
          <span className="text-base font-extrabold tabular-nums text-amber-800">
            {formatARS(summary.saldosPorCobrar)}
          </span>
        </div>

        {/* Separación de dinero en 4 cajas */}
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-rose-100 bg-white/90 p-2.5">
            <p className="text-[11px] font-semibold text-gray-500">1. Reposición / Insumos</p>
            <p className="mt-0.5 text-base font-extrabold tabular-nums text-tinta">
              {formatARS(summary.reposicion)}
            </p>
          </div>
          <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-2.5">
            <p className="text-[11px] font-semibold text-amber-700">2. Servicios / Variables</p>
            <p className="mt-0.5 text-base font-extrabold tabular-nums text-amber-800">
              {formatARS(summary.servicios)}
            </p>
          </div>
          <div className="rounded-xl border border-sky-100 bg-sky-50/60 p-2.5">
            <p className="text-[11px] font-semibold text-sky-700">3. Mano de Obra</p>
            <p className="mt-0.5 text-base font-extrabold tabular-nums text-sky-800">
              {formatARS(summary.manoDeObra)}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-2.5">
            <p className="text-[11px] font-semibold text-emerald-700">4. Ganancia Neta</p>
            <p className="mt-0.5 text-base font-extrabold tabular-nums text-emerald-700">
              {formatARS(summary.gananciaNeta)}
            </p>
          </div>
        </div>

        {summary.envios > 0 && (
          <p className="mt-2.5 flex items-center gap-1.5 text-[11px] font-medium text-gray-500">
            <Truck className="h-3.5 w-3.5 text-rosa-400" />
            Incluye {formatARS(summary.envios)} en costos de envío.
          </p>
        )}
      </div>

      {/* Filtros rápidos de estado */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
        {['Todos', ...ORDER_STATUSES.map((s) => s.id)].map((st) => {
          const active = statusFilter === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'bg-tinta text-white shadow-sm'
                  : 'border border-rose-100 bg-white text-gray-600 hover:border-rosa-200'
              }`}
            >
              <span>{st}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                  active ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'
                }`}
              >
                {statusCounts[st] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Lista de pedidos */}
      {visibleOrders.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title={pedidos.length === 0 ? 'Anotá tu primer pedido' : 'Sin pedidos con este filtro'}
          description={
            pedidos.length === 0
              ? 'Reemplazá el cuaderno: controlá señas, saldos pendientes y separación automática de ganancias.'
              : 'Probá cambiar el período o el estado seleccionado.'
          }
          actionLabel="Nuevo pedido"
          onAction={openCreateModal}
        />
      ) : (
        <div className="space-y-3">
          {visibleOrders.map((order) => {
            const totals = calculateOrderTotals(order);
            const isExpanded = expandedBreakdown[order.id] !== false;

            return (
              <div
                key={order.id}
                className="rounded-2xl border border-rose-100/90 bg-white p-4 shadow-card"
              >
                {/* Top row: cliente, fecha, estado */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-extrabold text-tinta">{order.cliente}</h3>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-gray-500">
                      <Calendar className="h-3.5 w-3.5 text-rosa-400" />
                      {formatDateAR(order.fecha)}
                    </p>
                  </div>

                  <select
                    value={order.estado}
                    onChange={(e) => {
                      onUpdateOrderStatus(order.id, e.target.value);
                      showToast(`Estado: ${e.target.value}`);
                    }}
                    aria-label="Cambiar estado del pedido"
                    className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-bold outline-none ${
                      STATUS_BADGE_STYLES[order.estado] || 'border-gray-200 bg-gray-100 text-gray-700'
                    }`}
                  >
                    {ORDER_STATUSES.map((st) => (
                      <option key={st.id} value={st.id} className="bg-white text-tinta">
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Items */}
                <div className="mt-3 space-y-1 border-t border-rose-50 pt-2.5">
                  {(order.items || []).map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className="min-w-0 truncate text-gray-700">
                        <strong className="font-bold text-tinta">{item.cantidad}x</strong> {item.nombre}
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums text-gray-600">
                        {formatARS((Number(item.precioUnitario) || 0) * (Number(item.cantidad) || 0))}
                      </span>
                    </div>
                  ))}
                  {totals.envio > 0 && (
                    <div className="flex items-center justify-between gap-2 text-sm text-gray-500">
                      <span className="inline-flex items-center gap-1">
                        <Truck className="h-3.5 w-3.5" /> Envío
                      </span>
                      <span className="font-semibold tabular-nums">{formatARS(totals.envio)}</span>
                    </div>
                  )}
                </div>

                {order.notas && (
                  <p className="mt-2 rounded-xl bg-crema-soft px-3 py-2 text-xs text-gray-600">
                    📝 {order.notas}
                  </p>
                )}

                {/* Resumen de cobro: Total, Seña abonada y Resta pagar / Saldo pendiente */}
                <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl border border-rose-100 bg-crema-soft p-2.5 text-center">
                  <div>
                    <p className="text-[10px] font-semibold text-gray-500">Total</p>
                    <p className="mt-0.5 text-xs font-extrabold tabular-nums text-tinta">
                      {formatARS(totals.total)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold text-sky-700">Seña abonada</p>
                    <p className="mt-0.5 text-xs font-extrabold tabular-nums text-sky-800">
                      {formatARS(totals.sena)}
                    </p>
                  </div>
                  <div>
                    <p
                      className={`text-[10px] font-semibold ${
                        totals.saldoPendiente === 0 ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      Resta pagar
                    </p>
                    <p
                      className={`mt-0.5 text-xs font-extrabold tabular-nums ${
                        totals.saldoPendiente === 0 ? 'text-emerald-700' : 'text-amber-800'
                      }`}
                    >
                      {formatARS(totals.saldoPendiente)}
                    </p>
                  </div>
                </div>

                {/* Toggle de desglose financiero */}
                <div className="mt-2.5 flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => toggleBreakdown(order.id)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-rosa-600"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Separación del dinero
                    {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>
                  {order.estado === 'Pagado' && (
                    <span className="text-[11px] font-bold text-emerald-700">Saldado ✓</span>
                  )}
                </div>

                {/* Desglose automático de la venta */}
                {isExpanded && (
                  <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-xl bg-crema-soft p-2.5 text-xs">
                    <div className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5">
                      <span className="text-gray-500">Reposición</span>
                      <span className="font-bold tabular-nums text-tinta">
                        {formatARS(totals.reposicion)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-amber-50/70 px-2.5 py-1.5">
                      <span className="text-amber-700">Servicios</span>
                      <span className="font-bold tabular-nums text-amber-800">
                        {formatARS(totals.servicios)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-sky-50/70 px-2.5 py-1.5">
                      <span className="text-sky-700">Mano obra</span>
                      <span className="font-bold tabular-nums text-sky-800">
                        {formatARS(totals.manoDeObra)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-emerald-50/80 px-2.5 py-1.5">
                      <span className="text-emerald-700">Ganancia</span>
                      <span className="font-bold tabular-nums text-emerald-700">
                        {formatARS(totals.gananciaNeta)}
                      </span>
                    </div>
                  </div>
                )}

                {/* Acciones: WhatsApp, Editar, Eliminar */}
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-rose-50 pt-2.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopyWhatsApp(order)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100 active:scale-95"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copiar WhatsApp
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenWhatsApp(order)}
                      title="Abrir en WhatsApp"
                      aria-label="Enviar por WhatsApp"
                      className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500 text-white transition hover:bg-emerald-600 active:scale-95"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(order)}
                      aria-label="Editar pedido"
                      className="flex h-8 w-8 items-center justify-center rounded-xl bg-rosa-50 text-rosa-500 transition hover:bg-rosa-100"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(order)}
                      aria-label="Eliminar pedido"
                      className="flex h-8 w-8 items-center justify-center rounded-xl bg-gray-50 text-gray-400 transition hover:bg-rose-50 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Nuevo / Editar Pedido */}
      <ModalSheet
        open={modalOpen && Boolean(form)}
        onClose={() => setModalOpen(false)}
        title={form?.id ? 'Editar pedido' : 'Nuevo pedido'}
        subtitle="Se guarda una foto financiera del precio actual de tus recetas"
        footer={
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="flex-1 rounded-xl border border-gray-200 bg-white py-3 text-sm font-semibold text-gray-600 transition hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="pedido-form"
              className="flex-[1.6] rounded-xl bg-rosa-400 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-rosa-500 active:scale-[0.98]"
            >
              {form?.id ? 'Guardar pedido' : 'Registrar pedido'}
            </button>
          </div>
        }
      >
        {form && liveOrderTotals && (
          <form id="pedido-form" onSubmit={handleSubmit} className="space-y-4">
            {/* Cliente y fecha */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-gray-500">
                  Cliente
                </label>
                <input
                  type="text"
                  required
                  value={form.cliente}
                  onChange={(e) => setForm((f) => ({ ...f, cliente: e.target.value }))}
                  placeholder="Ej: María López"
                  className="w-full rounded-xl border border-rose-100 bg-white px-3.5 py-2.5 text-sm font-semibold text-tinta outline-none focus:border-rosa-400 focus:ring-2 focus:ring-rosa-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-gray-500">
                  Fecha pedido / entrega
                </label>
                <input
                  type="date"
                  required
                  value={form.fecha}
                  onChange={(e) => setForm((f) => ({ ...f, fecha: e.target.value }))}
                  className="w-full rounded-xl border border-rose-100 bg-white px-3.5 py-2.5 text-sm font-semibold text-tinta outline-none focus:border-rosa-400 focus:ring-2 focus:ring-rosa-100"
                />
              </div>
            </div>

            {/* Estado */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-gray-500">
                Estado del pedido
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {ORDER_STATUSES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, estado: st.id }))}
                    className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      form.estado === st.id
                        ? STATUS_BADGE_STYLES[st.id]
                        : 'border-gray-200 bg-white text-gray-500'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Selector de recetas */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wide text-gray-500">
                  Agregar recetas / productos
                </label>
                <button
                  type="button"
                  onClick={() => setShowManualForm((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-rosa-600 hover:underline"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  {showManualForm ? 'Ocultar manual' : 'Ítem manual'}
                </button>
              </div>

              {recipesWithCalc.length === 0 ? (
                <div className="rounded-xl border border-dashed border-rose-200 bg-white p-3.5 text-center">
                  <p className="text-xs text-gray-500">
                    Todavía no cargaste recetas. Podés agregar un ítem manual o crear tus recetas primero.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setModalOpen(false);
                      onGoToRecetas?.();
                    }}
                    className="mt-2 rounded-lg bg-rosa-100 px-3 py-1.5 text-xs font-bold text-rosa-600"
                  >
                    Ir a Recetas
                  </button>
                </div>
              ) : (
                <div className="rounded-2xl border border-rose-100 bg-white p-2.5">
                  <div className="relative mb-2">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      value={recipeSearch}
                      onChange={(e) => setRecipeSearch(e.target.value)}
                      placeholder="Filtrar tus recetas..."
                      className="w-full rounded-xl bg-crema-soft py-2 pl-8 pr-3 text-xs font-medium text-tinta outline-none"
                    />
                  </div>
                  <div className="max-h-40 space-y-1.5 overflow-y-auto pr-0.5">
                    {filteredModalRecipes.map(({ recipe, calc }) => (
                      <div
                        key={recipe.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-rose-50 bg-crema/60 px-2.5 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-tinta">{recipe.nombre}</p>
                          <p className="text-[11px] text-gray-500">
                            {formatARS(calc.precioTotal)}
                            {calc.rendimiento > 1 && ` (${formatARS(calc.precioUnitario)} c/u)`}
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <button
                            type="button"
                            onClick={() => addRecipeToOrder(recipe, calc, 'total')}
                            className="rounded-lg bg-rosa-400 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-rosa-500 active:scale-95"
                          >
                            + {calc.rendimiento > 1 ? 'Receta' : 'Agregar'}
                          </button>
                          {calc.rendimiento > 1 && (
                            <button
                              type="button"
                              onClick={() => addRecipeToOrder(recipe, calc, 'unidad')}
                              className="rounded-lg bg-rosa-100 px-2 py-1 text-[11px] font-bold text-rosa-600 transition hover:bg-rosa-200 active:scale-95"
                            >
                              + 1 u.
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Formulario de ítem manual */}
              {showManualForm && (
                <div className="space-y-2.5 rounded-2xl border border-rosa-200 bg-rosa-50/50 p-3">
                  <p className="text-xs font-bold text-rosa-700">Agregar producto o extra manual</p>
                  <input
                    type="text"
                    value={manualDraft.nombre}
                    onChange={(e) => setManualDraft((d) => ({ ...d, nombre: e.target.value }))}
                    placeholder="Ej: Topper personalizado, Caja especial"
                    className="w-full rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-tinta outline-none"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="number"
                      min="1"
                      value={manualDraft.cantidad}
                      onChange={(e) => setManualDraft((d) => ({ ...d, cantidad: e.target.value }))}
                      placeholder="Cant."
                      className="rounded-xl border border-rose-200 bg-white px-2.5 py-2 text-xs font-semibold text-tinta outline-none"
                    />
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={manualDraft.precioUnitario}
                      onChange={(e) =>
                        setManualDraft((d) => ({ ...d, precioUnitario: e.target.value }))
                      }
                      placeholder="Precio $"
                      className="rounded-xl border border-rose-200 bg-white px-2.5 py-2 text-xs font-semibold text-tinta outline-none"
                    />
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={manualDraft.costoInsumosUnitario}
                      onChange={(e) =>
                        setManualDraft((d) => ({ ...d, costoInsumosUnitario: e.target.value }))
                      }
                      placeholder="Costo $ opc."
                      className="rounded-xl border border-rose-200 bg-white px-2.5 py-2 text-xs font-semibold text-tinta outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={addManualItemToOrder}
                    className="w-full rounded-xl bg-tinta py-2 text-xs font-bold text-white transition hover:bg-gray-800"
                  >
                    Sumar al pedido
                  </button>
                </div>
              )}
            </div>

            {/* Items seleccionados en el pedido */}
            {form.items.length > 0 && (
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wide text-gray-500">
                  Detalle del pedido ({form.items.length})
                </label>
                {form.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-rose-100 bg-white p-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-tinta">{item.nombre}</p>
                      <p className="text-[11px] text-gray-500">
                        {formatARS(item.precioUnitario)} c/u · Sub:{' '}
                        <strong className="text-rosa-600">
                          {formatARS((Number(item.precioUnitario) || 0) * (Number(item.cantidad) || 0))}
                        </strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateItemQuantity(item.id, -1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rosa-600 hover:bg-rose-100"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm font-extrabold tabular-nums">
                        {item.cantidad}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateItemQuantity(item.id, 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rosa-600 hover:bg-rose-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItemFromOrder(item.id)}
                        className="ml-0.5 flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 hover:bg-rose-50 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Monto de Seña ($) y Costo de envío ($) */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div
                className={`rounded-xl p-2.5 ${
                  form.estado === 'Señado'
                    ? 'border border-sky-200 bg-sky-50/50'
                    : 'border border-rose-100 bg-white'
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-1">
                  <label className="text-xs font-bold uppercase tracking-wide text-sky-700">
                    Monto de Seña ($)
                  </label>
                  {liveOrderTotals.total > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          sena: String(Math.round(liveOrderTotals.total / 2)),
                          estado: f.estado === 'Pendiente' ? 'Señado' : f.estado
                        }))
                      }
                      className="rounded-md bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-700 hover:bg-sky-200"
                    >
                      50%
                    </button>
                  )}
                </div>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-gray-400">
                    $
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={form.sena}
                    onChange={(e) => setForm((f) => ({ ...f, sena: e.target.value }))}
                    placeholder="0"
                    className="w-full rounded-xl border border-sky-200 bg-white py-2 pl-7 pr-3 text-sm font-extrabold text-tinta outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-rose-100 bg-white p-2.5">
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-gray-500">
                  Costo de envío ($ opc.)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-gray-400">
                    $
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={form.envio}
                    onChange={(e) => setForm((f) => ({ ...f, envio: e.target.value }))}
                    placeholder="0"
                    className="w-full rounded-xl border border-rose-100 bg-white py-2 pl-7 pr-3 text-sm font-bold text-tinta outline-none focus:border-rosa-400"
                  />
                </div>
              </div>
            </div>

            {/* Notas */}
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-gray-500">
                Detalle / Notas
              </label>
              <textarea
                rows={2}
                value={form.notas}
                onChange={(e) => setForm((f) => ({ ...f, notas: e.target.value }))}
                placeholder="Ej: Relleno dulce de leche y crema, dedicatoria Feliz Cumple..."
                className="w-full rounded-xl border border-rose-100 bg-white px-3.5 py-2.5 text-sm text-tinta outline-none focus:border-rosa-400"
              />
            </div>

            {/* Vista previa de Total, Seña, Saldo pendiente y separación de dinero */}
            <div className="rounded-2xl border border-rosa-200 bg-gradient-to-br from-rosa-50 via-white to-amber-50/40 p-3.5">
              <div className="grid grid-cols-3 gap-2 border-b border-rosa-200/70 pb-2.5 text-center">
                <div>
                  <span className="text-[10px] font-bold uppercase text-gray-500">Total</span>
                  <div className="text-base font-extrabold tabular-nums text-tinta">
                    {formatARS(liveOrderTotals.total)}
                  </div>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-sky-700">Seña</span>
                  <div className="text-base font-extrabold tabular-nums text-sky-800">
                    {formatARS(liveOrderTotals.sena)}
                  </div>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-amber-700">Resta pagar</span>
                  <div className="text-base font-extrabold tabular-nums text-amber-800">
                    {formatARS(liveOrderTotals.saldoPendiente)}
                  </div>
                </div>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-xs">
                <div className="flex justify-between rounded-lg bg-white px-2.5 py-1.5">
                  <span className="text-gray-500">Reposición</span>
                  <strong className="tabular-nums">{formatARS(liveOrderTotals.reposicion)}</strong>
                </div>
                <div className="flex justify-between rounded-lg bg-amber-50 px-2.5 py-1.5 text-amber-800">
                  <span>Servicios</span>
                  <strong className="tabular-nums">{formatARS(liveOrderTotals.servicios)}</strong>
                </div>
                <div className="flex justify-between rounded-lg bg-sky-50 px-2.5 py-1.5 text-sky-800">
                  <span>Mano obra</span>
                  <strong className="tabular-nums">{formatARS(liveOrderTotals.manoDeObra)}</strong>
                </div>
                <div className="flex justify-between rounded-lg bg-emerald-50 px-2.5 py-1.5 text-emerald-700">
                  <span>Ganancia</span>
                  <strong className="tabular-nums">{formatARS(liveOrderTotals.gananciaNeta)}</strong>
                </div>
              </div>
            </div>
          </form>
        )}
      </ModalSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Eliminar pedido"
        message={
          deleteTarget
            ? `¿Querés eliminar el pedido de "${deleteTarget.cliente}"? Esta acción no se puede deshacer.`
            : ''
        }
        confirmLabel="Eliminar"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeletePedido(deleteTarget.id);
            showToast('Pedido eliminado');
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
