import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  BookOpen,
  Copy,
  Pencil,
  Trash2,
  AlertCircle,
  Table2,
  LayoutGrid,
  Share2,
  X,
  Check,
  SlidersHorizontal,
  Sparkles
} from 'lucide-react';
import ModalSheet from '../ui/ModalSheet';
import ConfirmDialog from '../ui/ConfirmDialog';
import EmptyState from '../ui/EmptyState';
import { RECIPE_CATEGORIES } from '../../data/initialCatalog';
import {
  applyPriceRounding,
  calculateRecipeCost,
  formatARS,
  formatNumberAR,
  formatUnitCost,
  getBaseUnitInfo
} from '../../utils/calculations';
import { generateId } from '../../utils/storage';

function toInputNumber(val, decimals = 2) {
  const num = Number(val);
  if (!Number.isFinite(num) || Math.abs(num) < 0.0001) return '0';
  const rounded = Number(num.toFixed(decimals));
  return String(rounded);
}

export default function RecetasTab({
  recetas,
  insumos,
  ajustes,
  onSaveReceta,
  onDeleteReceta,
  showToast
}) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Todas');
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'table'

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(null);
  const [insumoSearch, setInsumoSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const roundingMode = ajustes.redondeoPrecios || 'nearest_100';

  const insumosMap = useMemo(() => {
    const map = new Map();
    for (const it of insumos) map.set(it.id, it);
    return map;
  }, [insumos]);

  const enrichedRecipes = useMemo(() => {
    return recetas.map((recipe) => ({
      recipe,
      calc: calculateRecipeCost(recipe, insumosMap, roundingMode)
    }));
  }, [recetas, insumosMap, roundingMode]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedRecipes
      .filter(({ recipe }) => {
        if (categoryFilter !== 'Todas' && recipe.categoria !== categoryFilter) return false;
        if (q && !recipe.nombre.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => a.recipe.nombre.localeCompare(b.recipe.nombre, 'es'));
  }, [enrichedRecipes, categoryFilter, search]);

  const openCreateModal = () => {
    setForm({
      id: null,
      nombre: '',
      categoria: 'Tortas',
      rendimiento: '1',
      items: [],
      serviciosModo: 'pct',
      pctServicios: String(ajustes.pctServiciosDefault ?? 15),
      montoServicios: '0',
      manoDeObraModo: 'pct',
      pctManoDeObra: String(ajustes.pctManoDeObraDefault ?? 30),
      montoManoDeObra: '0',
      gananciaModo: 'pct',
      pctGanancia: String(ajustes.pctGananciaDefault ?? 50),
      montoGanancia: '0',
      usarPrecioManual: false,
      precioManual: ''
    });
    setInsumoSearch('');
    setModalOpen(true);
  };

  const openEditModal = (recipe) => {
    const calc = calculateRecipeCost(recipe, insumosMap, roundingMode);
    setForm({
      id: recipe.id,
      nombre: recipe.nombre,
      categoria: recipe.categoria || 'Tortas',
      rendimiento: String(recipe.rendimiento || 1),
      items: (recipe.items || []).map((it) => ({
        insumoId: it.insumoId,
        cantidad: String(it.cantidad)
      })),
      serviciosModo: recipe.serviciosModo === 'monto' ? 'monto' : 'pct',
      pctServicios: toInputNumber(recipe.serviciosModo === 'monto' ? calc.pctServicios : recipe.pctServicios ?? 15, 1),
      montoServicios: toInputNumber(recipe.serviciosModo === 'monto' ? recipe.montoServicios : calc.servicios, 2),
      manoDeObraModo: recipe.manoDeObraModo === 'monto' ? 'monto' : 'pct',
      pctManoDeObra: toInputNumber(recipe.manoDeObraModo === 'monto' ? calc.pctManoDeObra : recipe.pctManoDeObra ?? 30, 1),
      montoManoDeObra: toInputNumber(recipe.manoDeObraModo === 'monto' ? recipe.montoManoDeObra : calc.manoDeObra, 2),
      gananciaModo: recipe.gananciaModo === 'monto' ? 'monto' : 'pct',
      pctGanancia: toInputNumber(recipe.gananciaModo === 'monto' ? calc.pctGananciaEfectivo : recipe.pctGanancia ?? 50, 1),
      montoGanancia: toInputNumber(recipe.gananciaModo === 'monto' ? recipe.montoGanancia : calc.gananciaNetaSinRedondeo, 2),
      usarPrecioManual: Boolean(recipe.usarPrecioManual),
      precioManual: recipe.precioManual ? String(recipe.precioManual) : ''
    });
    setInsumoSearch('');
    setModalOpen(true);
  };

  const handleDuplicate = (recipe) => {
    const copy = {
      ...recipe,
      id: generateId('rec'),
      nombre: `${recipe.nombre} (copia)`,
      items: (recipe.items || []).map((it) => ({ ...it }))
    };
    onSaveReceta(copy);
    showToast('Receta duplicada');
  };

  const matchingInsumos = useMemo(() => {
    if (!form) return [];
    const addedIds = new Set(form.items.map((it) => it.insumoId));
    const q = insumoSearch.trim().toLowerCase();
    return insumos
      .filter((ins) => {
        if (addedIds.has(ins.id)) return false;
        if (!q) return false;
        return ins.nombre.toLowerCase().includes(q) || ins.categoria.toLowerCase().includes(q);
      })
      .slice(0, 8);
  }, [insumos, insumoSearch, form]);

  const addInsumoToForm = (insumo) => {
    const baseInfo = getBaseUnitInfo(insumo.unidad, insumo.cantidad);
    const defaultQty = baseInfo.baseUnit === 'unidades' ? '1' : '100';
    setForm((prev) => ({
      ...prev,
      items: [...prev.items, { insumoId: insumo.id, cantidad: defaultQty }]
    }));
    setInsumoSearch('');
  };

  const updateFormItemQty = (insumoId, value) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.insumoId === insumoId ? { ...it, cantidad: value } : it))
    }));
  };

  const removeFormItem = (insumoId) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((it) => it.insumoId !== insumoId)
    }));
  };

  const liveCalc = useMemo(() => {
    if (!form) return null;
    return calculateRecipeCost(
      {
        ...form,
        rendimiento: Number(form.rendimiento) || 1,
        items: form.items.map((it) => ({
          insumoId: it.insumoId,
          cantidad: Number(it.cantidad) || 0
        })),
        serviciosModo: form.serviciosModo,
        pctServicios: Number(form.pctServicios) || 0,
        montoServicios: Number(form.montoServicios) || 0,
        manoDeObraModo: form.manoDeObraModo,
        pctManoDeObra: Number(form.pctManoDeObra) || 0,
        montoManoDeObra: Number(form.montoManoDeObra) || 0,
        gananciaModo: form.gananciaModo,
        pctGanancia: Number(form.pctGanancia) || 0,
        montoGanancia: Number(form.montoGanancia) || 0,
        usarPrecioManual: Boolean(form.usarPrecioManual),
        precioManual: Number(form.precioManual) || 0
      },
      insumosMap,
      roundingMode
    );
  }, [form, insumosMap, roundingMode]);

  // Handlers bidireccionales (% <-> $)
  const handleServiciosPctChange = (val) => {
    setForm((f) => ({ ...f, serviciosModo: 'pct', pctServicios: val }));
  };
  const handleServiciosMontoChange = (val) => {
    setForm((f) => ({ ...f, serviciosModo: 'monto', montoServicios: val }));
  };

  const handleManoObraPctChange = (val) => {
    setForm((f) => ({ ...f, manoDeObraModo: 'pct', pctManoDeObra: val }));
  };
  const handleManoObraMontoChange = (val) => {
    setForm((f) => ({ ...f, manoDeObraModo: 'monto', montoManoDeObra: val }));
  };

  const handleGananciaPctChange = (val) => {
    setForm((f) => ({ ...f, usarPrecioManual: false, gananciaModo: 'pct', pctGanancia: val }));
  };
  const handleGananciaMontoChange = (val) => {
    setForm((f) => ({ ...f, usarPrecioManual: false, gananciaModo: 'monto', montoGanancia: val }));
  };

  const handleQuickRoundPrice = () => {
    if (!liveCalc) return;
    const effectiveRule = roundingMode === 'exact' ? 'nearest_100' : roundingMode;
    const baseValue = form.usarPrecioManual
      ? Number(form.precioManual) || liveCalc.precioTotal
      : liveCalc.precioSinRedondeo;
    const rounded = applyPriceRounding(baseValue, effectiveRule);
    setForm((f) => ({
      ...f,
      usarPrecioManual: true,
      precioManual: String(rounded)
    }));
    showToast(`Precio redondeado a ${formatARS(rounded)}`);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form || !liveCalc) return;
    const nombre = form.nombre.trim();
    if (!nombre) {
      showToast('Ingresá un nombre para la receta', 'error');
      return;
    }
    const rendimiento = Math.max(1, Number(form.rendimiento) || 1);

    const recipeData = {
      id: form.id || generateId('rec'),
      nombre,
      categoria: form.categoria,
      rendimiento,
      items: form.items
        .map((it) => ({
          insumoId: it.insumoId,
          cantidad: Math.max(0, Number(it.cantidad) || 0)
        }))
        .filter((it) => it.cantidad > 0),
      serviciosModo: form.serviciosModo,
      pctServicios: Number(liveCalc.pctServicios.toFixed(2)),
      montoServicios: Number(liveCalc.servicios.toFixed(2)),
      manoDeObraModo: form.manoDeObraModo,
      pctManoDeObra: Number(liveCalc.pctManoDeObra.toFixed(2)),
      montoManoDeObra: Number(liveCalc.manoDeObra.toFixed(2)),
      gananciaModo: form.gananciaModo,
      pctGanancia:
        form.gananciaModo === 'pct' && !form.usarPrecioManual
          ? Math.max(0, Number(form.pctGanancia) || 0)
          : Number(liveCalc.pctGananciaEfectivo.toFixed(2)),
      montoGanancia:
        form.gananciaModo === 'monto' && !form.usarPrecioManual
          ? Math.max(0, Number(form.montoGanancia) || 0)
          : Number(liveCalc.gananciaNeta.toFixed(2)),
      usarPrecioManual: Boolean(form.usarPrecioManual),
      precioManual: form.usarPrecioManual ? Math.max(0, Number(form.precioManual) || 0) : 0
    };

    onSaveReceta(recipeData);
    setModalOpen(false);
    showToast(form.id ? 'Receta actualizada' : 'Receta guardada');
  };

  const copyPriceTable = async () => {
    if (filtered.length === 0) return;
    const lines = [
      `🧁 *${ajustes.nombreEmprendimiento || 'Sweet Memories'} — Lista de Precios*`,
      ''
    ];
    for (const { recipe, calc } of filtered) {
      if (calc.rendimiento > 1) {
        lines.push(
          `• *${recipe.nombre}* (${calc.rendimiento} u.) — ${formatARS(calc.precioTotal)} (${formatARS(calc.precioUnitario)} c/u)`
        );
      } else {
        lines.push(`• *${recipe.nombre}* — ${formatARS(calc.precioTotal)}`);
      }
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast('Tabla de precios copiada para WhatsApp');
    } catch {
      showToast('No se pudo copiar automáticamente', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold text-tinta">Recetas y Precios</h1>
          <p className="text-xs text-gray-500">
            {recetas.length} {recetas.length === 1 ? 'producto costeado' : 'productos costeados'}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode((v) => (v === 'cards' ? 'table' : 'cards'))}
            aria-label={viewMode === 'cards' ? 'Ver como tabla de precios' : 'Ver como tarjetas'}
            title={viewMode === 'cards' ? 'Ver tabla de precios' : 'Ver tarjetas'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-rose-100 bg-white text-gray-600 shadow-card transition hover:border-rosa-300 hover:text-rosa-500"
          >
            {viewMode === 'cards' ? <Table2 className="h-4 w-4" /> : <LayoutGrid className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rosa-400 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rosa-500 active:scale-95"
          >
            <Plus className="h-4 w-4" />
            Nueva
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar torta, bandeja, budín..."
          className="w-full rounded-2xl border border-rose-100 bg-white py-2.5 pl-10 pr-9 text-sm text-tinta shadow-card outline-none transition placeholder:text-gray-400 focus:border-rosa-300 focus:ring-2 focus:ring-rosa-100"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Category pills */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
        {['Todas', ...RECIPE_CATEGORIES].map((cat) => {
          const active = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'bg-rosa-400 text-white shadow-sm'
                  : 'border border-rose-100 bg-white text-gray-600 hover:border-rosa-200'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Content */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={recetas.length === 0 ? 'Armá tu primera receta' : 'Sin recetas en esta categoría'}
          description={
            recetas.length === 0
              ? 'Elegí tus ingredientes y packaging, definí porcentajes o montos en $ y calculá tu precio de venta al instante.'
              : 'Probá con otra categoría o creá una receta nueva.'
          }
          actionLabel="Crear receta"
          onAction={openCreateModal}
        />
      ) : viewMode === 'table' ? (
        /* Tabla de precios compacta */
        <div className="overflow-hidden rounded-2xl border border-rose-100 bg-white shadow-card">
          <div className="flex items-center justify-between border-b border-rose-100 bg-rosa-50/60 px-4 py-3">
            <div>
              <h2 className="text-sm font-bold text-tinta">Tabla de Precios</h2>
              <p className="text-[11px] text-gray-500">Actualizada automáticamente con tus insumos</p>
            </div>
            <button
              type="button"
              onClick={copyPriceTable}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-rosa-600 shadow-sm ring-1 ring-rosa-200 transition hover:bg-rosa-50 active:scale-95"
            >
              <Share2 className="h-3.5 w-3.5" />
              Copiar lista
            </button>
          </div>
          <div className="divide-y divide-rose-50">
            {filtered.map(({ recipe, calc }) => (
              <div
                key={recipe.id}
                onClick={() => openEditModal(recipe)}
                className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 transition hover:bg-rosa-50/30"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-sm font-bold text-tinta">{recipe.nombre}</p>
                    {calc.hasMissingPrices && (
                      <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-500" title="Tiene insumos en $0" />
                    )}
                  </div>
                  <p className="text-[11px] text-gray-500">
                    {recipe.categoria} · Rinde {calc.rendimiento} {calc.rendimiento === 1 ? 'u.' : 'u./porc.'}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-extrabold tabular-nums text-rosa-600">
                    {formatARS(calc.precioTotal)}
                  </p>
                  {calc.rendimiento > 1 && (
                    <p className="text-[11px] font-medium tabular-nums text-gray-500">
                      {formatARS(calc.precioUnitario)} c/u
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Tarjetas detalladas */
        <div className="space-y-3">
          {filtered.map(({ recipe, calc }) => (
            <div
              key={recipe.id}
              className="rounded-2xl border border-rose-100/90 bg-white p-4 shadow-card transition hover:border-rosa-200"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-rosa-100 px-2.5 py-0.5 text-[11px] font-bold text-rosa-600">
                      {recipe.categoria}
                    </span>
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-600">
                      Rinde {calc.rendimiento}
                    </span>
                    {calc.useManualPrice && (
                      <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-semibold text-violet-700">
                        Precio manual
                      </span>
                    )}
                    {calc.hasMissingPrices && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                        <AlertCircle className="h-3 w-3" />
                        Insumo $0
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1.5 text-base font-extrabold text-tinta">{recipe.nombre}</h3>
                  <p className="text-xs text-gray-400">
                    Ing: {formatARS(calc.costoIngredientes)} · Pack: {formatARS(calc.costoPackaging)}
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                    Precio venta
                  </span>
                  <div className="text-lg font-extrabold tabular-nums text-rosa-600">
                    {formatARS(calc.precioTotal)}
                  </div>
                  {calc.rendimiento > 1 && (
                    <div className="text-xs font-bold tabular-nums text-gray-600">
                      {formatARS(calc.precioUnitario)} / u.
                    </div>
                  )}
                </div>
              </div>

              {/* Desglose financiero */}
              <div className="mt-3 grid grid-cols-4 gap-1.5 rounded-xl bg-crema-soft p-2.5 text-center">
                <div>
                  <p className="text-[10px] font-semibold text-gray-500">Base</p>
                  <p className="mt-0.5 text-xs font-bold tabular-nums text-tinta">
                    {formatARS(calc.costoBaseTotal)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-amber-700">
                    Serv. {formatNumberAR(calc.pctServicios, 0)}%
                  </p>
                  <p className="mt-0.5 text-xs font-bold tabular-nums text-amber-800">
                    {formatARS(calc.servicios)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-sky-700">
                    M.O. {formatNumberAR(calc.pctManoDeObra, 0)}%
                  </p>
                  <p className="mt-0.5 text-xs font-bold tabular-nums text-sky-800">
                    {formatARS(calc.manoDeObra)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-emerald-700">
                    Gan. {formatNumberAR(calc.pctGananciaEfectivo, 1)}%
                  </p>
                  <p
                    className={`mt-0.5 text-xs font-bold tabular-nums ${
                      calc.gananciaNeta < 0 ? 'text-rose-600' : 'text-emerald-700'
                    }`}
                  >
                    {formatARS(calc.gananciaNeta)}
                  </p>
                </div>
              </div>

              {/* Acciones */}
              <div className="mt-3 flex items-center justify-end gap-1.5 border-t border-rose-50 pt-2.5">
                <button
                  type="button"
                  onClick={() => handleDuplicate(recipe)}
                  className="inline-flex items-center gap-1 rounded-xl bg-gray-50 px-2.5 py-1.5 text-xs font-semibold text-gray-600 transition hover:bg-gray-100"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Duplicar
                </button>
                <button
                  type="button"
                  onClick={() => openEditModal(recipe)}
                  className="inline-flex items-center gap-1 rounded-xl bg-rosa-50 px-3 py-1.5 text-xs font-bold text-rosa-600 transition hover:bg-rosa-100"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(recipe)}
                  aria-label={`Eliminar ${recipe.nombre}`}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-gray-50 text-gray-400 transition hover:bg-rose-50 hover:text-rose-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Crear / Editar Receta */}
      <ModalSheet
        open={modalOpen && Boolean(form)}
        onClose={() => setModalOpen(false)}
        title={form?.id ? 'Editar receta' : 'Nueva receta / producto'}
        subtitle="Editá libremente en % o en $ · Servicios se calcula solo sobre Ingredientes"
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
              form="receta-form"
              className="flex-[1.6] rounded-xl bg-rosa-400 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-rosa-500 active:scale-[0.98]"
            >
              {form?.id ? 'Guardar receta' : 'Crear receta'}
            </button>
          </div>
        }
      >
        {form && liveCalc && (
          <form id="receta-form" onSubmit={handleSubmit} className="space-y-5">
            {/* Datos básicos */}
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-gray-500">
                  Nombre del producto / receta
                </label>
                <input
                  type="text"
                  required
                  value={form.nombre}
                  onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                  placeholder="Ej: Torta 20 cm, Bandeja dulce, Budín de limón"
                  className="w-full rounded-xl border border-rose-100 bg-white px-3.5 py-2.5 text-sm font-semibold text-tinta outline-none focus:border-rosa-400 focus:ring-2 focus:ring-rosa-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-gray-500">
                    Categoría
                  </label>
                  <select
                    value={form.categoria}
                    onChange={(e) => setForm((f) => ({ ...f, categoria: e.target.value }))}
                    className="w-full rounded-xl border border-rose-100 bg-white px-3 py-2.5 text-sm font-semibold text-tinta outline-none focus:border-rosa-400 focus:ring-2 focus:ring-rosa-100"
                  >
                    {RECIPE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-gray-500">
                    Rendimiento (u./porc.)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={form.rendimiento}
                    onChange={(e) => setForm((f) => ({ ...f, rendimiento: e.target.value }))}
                    className="w-full rounded-xl border border-rose-100 bg-white px-3.5 py-2.5 text-sm font-semibold text-tinta outline-none focus:border-rosa-400 focus:ring-2 focus:ring-rosa-100"
                  />
                </div>
              </div>
            </div>

            {/* Ingredientes y Packaging */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <label className="text-xs font-bold uppercase tracking-wide text-gray-500">
                  Ingredientes y Packaging
                </label>
                <span className="text-[11px] font-bold text-rosa-600">
                  Ing: {formatARS(liveCalc.costoIngredientes)} · Pack: {formatARS(liveCalc.costoPackaging)}
                </span>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={insumoSearch}
                  onChange={(e) => setInsumoSearch(e.target.value)}
                  placeholder="Buscar ingrediente o packaging para agregar..."
                  className="w-full rounded-xl border border-rose-200 bg-white py-2.5 pl-9 pr-3 text-sm text-tinta outline-none focus:border-rosa-400 focus:ring-2 focus:ring-rosa-100"
                />

                {insumoSearch.trim() !== '' && (
                  <div className="mt-1.5 max-h-48 overflow-y-auto rounded-xl border border-rose-100 bg-white shadow-lg">
                    {matchingInsumos.length === 0 ? (
                      <p className="p-3 text-center text-xs text-gray-400">
                        Sin resultados disponibles
                      </p>
                    ) : (
                      matchingInsumos.map((ins) => (
                        <button
                          key={ins.id}
                          type="button"
                          onClick={() => addInsumoToForm(ins)}
                          className="flex w-full items-center justify-between border-b border-rose-50 px-3 py-2.5 text-left transition last:border-b-0 hover:bg-rosa-50"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-tinta">{ins.nombre}</p>
                            <p className="text-[11px] text-gray-500">
                              <span
                                className={`mr-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                  ins.categoria === 'Packaging'
                                    ? 'bg-violet-100 text-violet-700'
                                    : 'bg-rosa-100 text-rosa-600'
                                }`}
                              >
                                {ins.categoria}
                              </span>
                              {formatUnitCost(ins)}
                              {ins.precio === 0 && (
                                <span className="ml-1 font-bold text-amber-600">(Sin precio)</span>
                              )}
                            </p>
                          </div>
                          <span className="ml-2 shrink-0 rounded-lg bg-rosa-100 px-2 py-1 text-xs font-bold text-rosa-600">
                            + Agregar
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Lista de ítems agregados */}
              {liveCalc.items.length === 0 ? (
                <div className="rounded-xl border border-dashed border-rose-200 bg-white/70 p-4 text-center text-xs text-gray-500">
                  Escribí arriba para agregar harina, huevos, dulce de leche, cajas o bases.
                </div>
              ) : (
                <div className="space-y-2">
                  {liveCalc.items.map((item) => {
                    const formItem = form.items.find((f) => f.insumoId === item.insumoId);
                    return (
                      <div
                        key={item.insumoId}
                        className="flex items-center gap-2 rounded-xl border border-rose-100 bg-white p-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-sm font-semibold text-tinta">
                              {item.insumo ? item.insumo.nombre : 'Insumo eliminado'}
                            </p>
                            {item.isPackaging && (
                              <span className="shrink-0 rounded bg-violet-100 px-1.5 py-0.5 text-[9px] font-bold text-violet-700">
                                Pack
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-gray-500">
                            {item.missingPrice ? (
                              <span className="font-semibold text-amber-600">
                                Falta cargar precio en Insumos
                              </span>
                            ) : (
                              <>
                                {formatARS(item.subtotal)} ({formatUnitCost(item.insumo)})
                              </>
                            )}
                          </p>
                        </div>

                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            value={formItem ? formItem.cantidad : ''}
                            onChange={(e) => updateFormItemQty(item.insumoId, e.target.value)}
                            className="w-20 rounded-lg border border-rose-200 bg-crema px-2 py-1.5 text-right text-sm font-bold text-tinta outline-none focus:border-rosa-400"
                          />
                          <span className="w-8 text-xs font-semibold text-gray-500">
                            {item.shortLabel}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeFormItem(item.insumoId)}
                            aria-label="Quitar insumo"
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 hover:bg-rose-50 hover:text-rose-500"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Edición bidireccional (% o monto manual en $) */}
            <div className="space-y-3 rounded-2xl border border-rose-100 bg-white p-3.5 shadow-card">
              <div className="flex items-center gap-1.5">
                <SlidersHorizontal className="h-4 w-4 text-rosa-500" />
                <h3 className="text-xs font-bold uppercase tracking-wide text-tinta">
                  Servicios, Mano de Obra y Ganancia (% o $)
                </h3>
              </div>

              {/* Servicios (% sobre Ingredientes <-> $) */}
              <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-2.5">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-800">Servicios / Variables</span>
                  <span className="text-[10px] font-semibold text-amber-700">
                    Solo sobre Ingredientes ({formatARS(liveCalc.costoIngredientes)})
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="relative">
                    <input
                      type="number"
                      step="any"
                      min="0"
                      aria-label="Porcentaje de Servicios"
                      value={
                        form.serviciosModo === 'pct'
                          ? form.pctServicios
                          : toInputNumber(liveCalc.pctServicios, 1)
                      }
                      onChange={(e) => handleServiciosPctChange(e.target.value)}
                      className="w-full rounded-xl border border-amber-200 bg-white py-2 pl-3 pr-7 text-sm font-bold text-tinta outline-none focus:border-amber-400"
                    />
                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-amber-600">
                      %
                    </span>
                  </div>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-amber-600">
                      $
                    </span>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      aria-label="Monto en pesos de Servicios"
                      value={
                        form.serviciosModo === 'monto'
                          ? form.montoServicios
                          : toInputNumber(liveCalc.servicios, 2)
                      }
                      onChange={(e) => handleServiciosMontoChange(e.target.value)}
                      className="w-full rounded-xl border border-amber-200 bg-white py-2 pl-6 pr-3 text-sm font-bold text-tinta outline-none focus:border-amber-400"
                    />
                  </div>
                </div>
              </div>

              {/* Mano de Obra (% <-> $) */}
              <div className="rounded-xl border border-sky-200/80 bg-sky-50/40 p-2.5">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-bold text-sky-800">Mano de Obra</span>
                  <span className="text-[10px] font-semibold text-sky-700">
                    Porcentaje o monto fijo
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="relative">
                    <input
                      type="number"
                      step="any"
                      min="0"
                      aria-label="Porcentaje de Mano de Obra"
                      value={
                        form.manoDeObraModo === 'pct'
                          ? form.pctManoDeObra
                          : toInputNumber(liveCalc.pctManoDeObra, 1)
                      }
                      onChange={(e) => handleManoObraPctChange(e.target.value)}
                      className="w-full rounded-xl border border-sky-200 bg-white py-2 pl-3 pr-7 text-sm font-bold text-tinta outline-none focus:border-sky-400"
                    />
                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-sky-600">
                      %
                    </span>
                  </div>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-sky-600">
                      $
                    </span>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      aria-label="Monto en pesos de Mano de Obra"
                      value={
                        form.manoDeObraModo === 'monto'
                          ? form.montoManoDeObra
                          : toInputNumber(liveCalc.manoDeObra, 2)
                      }
                      onChange={(e) => handleManoObraMontoChange(e.target.value)}
                      className="w-full rounded-xl border border-sky-200 bg-white py-2 pl-6 pr-3 text-sm font-bold text-tinta outline-none focus:border-sky-400"
                    />
                  </div>
                </div>
              </div>

              {/* Ganancia Neta (% <-> $) */}
              <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-2.5">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-800">Ganancia Neta</span>
                  <span className="text-[10px] font-semibold text-emerald-700">
                    {form.usarPrecioManual ? 'Recalculada por precio manual' : 'Porcentaje o monto fijo'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="relative">
                    <input
                      type="number"
                      step="any"
                      min="0"
                      aria-label="Porcentaje de Ganancia Neta"
                      value={
                        !form.usarPrecioManual && form.gananciaModo === 'pct'
                          ? form.pctGanancia
                          : toInputNumber(liveCalc.pctGananciaEfectivo, 1)
                      }
                      onChange={(e) => handleGananciaPctChange(e.target.value)}
                      className="w-full rounded-xl border border-emerald-200 bg-white py-2 pl-3 pr-7 text-sm font-bold text-tinta outline-none focus:border-emerald-400"
                    />
                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-emerald-600">
                      %
                    </span>
                  </div>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-emerald-600">
                      $
                    </span>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      aria-label="Monto en pesos de Ganancia Neta"
                      value={
                        !form.usarPrecioManual && form.gananciaModo === 'monto'
                          ? form.montoGanancia
                          : toInputNumber(liveCalc.gananciaNeta, 2)
                      }
                      onChange={(e) => handleGananciaMontoChange(e.target.value)}
                      className="w-full rounded-xl border border-emerald-200 bg-white py-2 pl-6 pr-3 text-sm font-bold text-tinta outline-none focus:border-emerald-400"
                    />
                  </div>
                </div>
              </div>

              {/* Opción Precio Final Manual + Botón Redondear */}
              <div className="border-t border-rose-50 pt-3">
                <button
                  type="button"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      usarPrecioManual: !f.usarPrecioManual,
                      precioManual:
                        !f.usarPrecioManual && !f.precioManual
                          ? String(Math.round(liveCalc.precioTotal))
                          : f.precioManual
                    }))
                  }
                  className="flex w-full items-center justify-between text-left"
                >
                  <div>
                    <span className="text-xs font-bold text-tinta">
                      Fijar Precio de Venta Total manual ($)
                    </span>
                    <p className="text-[11px] text-gray-500">
                      Recalcula la ganancia neta ($ y %) resultante
                    </p>
                  </div>
                  <span
                    className={`flex h-6 w-11 items-center rounded-full p-0.5 transition ${
                      form.usarPrecioManual ? 'bg-rosa-400' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full bg-white shadow transition ${
                        form.usarPrecioManual ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    >
                      {form.usarPrecioManual && <Check className="h-3 w-3 text-rosa-500" />}
                    </span>
                  </span>
                </button>

                {form.usarPrecioManual && (
                  <div className="mt-2.5 flex items-center gap-2">
                    <div className="relative flex-1">
                      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-gray-400">
                        $
                      </span>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={form.precioManual}
                        onChange={(e) => setForm((f) => ({ ...f, precioManual: e.target.value }))}
                        placeholder="Ej: 25000"
                        className="w-full rounded-xl border border-rosa-300 bg-rosa-50/30 py-2.5 pl-8 pr-3 text-base font-extrabold text-tinta outline-none focus:border-rosa-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleQuickRoundPrice}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-rosa-100 px-3 py-2.5 text-xs font-bold text-rosa-600 transition hover:bg-rosa-200 active:scale-95"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Redondear
                    </button>
                  </div>
                )}

                {liveCalc.gananciaNeta < 0 && (
                  <p className="mt-1.5 text-xs font-semibold text-rose-600">
                    Atención: este precio está por debajo de tus costos + servicios + mano de obra.
                  </p>
                )}
              </div>
            </div>

            {/* Desglose financiero claro en pantalla (Ingredientes y Packaging separados) */}
            <div className="rounded-2xl border border-rosa-200 bg-gradient-to-br from-rosa-50 via-white to-amber-50/40 p-4 shadow-soft">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wide text-rosa-600">
                  Desglose financiero de la receta
                </p>
                {!form.usarPrecioManual && (
                  <button
                    type="button"
                    onClick={handleQuickRoundPrice}
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-rosa-600 shadow-sm ring-1 ring-rosa-200 transition hover:bg-rosa-50 active:scale-95"
                  >
                    <Sparkles className="h-3 w-3" />
                    Redondear
                  </button>
                )}
              </div>

              <div className="mt-2.5 space-y-1.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">1. Costo Ingredientes</span>
                  <span className="font-bold tabular-nums text-tinta">
                    {formatARS(liveCalc.costoIngredientes)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">2. Costo Packaging</span>
                  <span className="font-bold tabular-nums text-tinta">
                    {formatARS(liveCalc.costoPackaging)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-amber-700">
                    Servicios ({formatNumberAR(liveCalc.pctServicios, 1)}% s/ Ing.)
                  </span>
                  <span className="font-bold tabular-nums text-amber-800">
                    {formatARS(liveCalc.servicios)}
                  </span>
                </div>

                <div className="flex items-center justify-between border-y border-rose-100 py-1.5 text-xs font-bold">
                  <span className="text-gray-700">Costo Base Total (Ing. + Pack. + Serv.)</span>
                  <span className="tabular-nums text-tinta">
                    {formatARS(liveCalc.costoBaseTotal)}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sky-700">
                    Mano de Obra ({formatNumberAR(liveCalc.pctManoDeObra, 1)}%)
                  </span>
                  <span className="font-bold tabular-nums text-sky-800">
                    {formatARS(liveCalc.manoDeObra)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-emerald-700">
                    Ganancia Neta ({formatNumberAR(liveCalc.pctGananciaEfectivo, 1)}%)
                  </span>
                  <span
                    className={`font-bold tabular-nums ${
                      liveCalc.gananciaNeta < 0 ? 'text-rose-600' : 'text-emerald-700'
                    }`}
                  >
                    {formatARS(liveCalc.gananciaNeta)}
                  </span>
                </div>
              </div>

              <div className="mt-3 flex items-end justify-between border-t border-rosa-200/80 pt-3">
                <div>
                  <span className="text-xs font-semibold text-gray-500">Precio de Venta Total</span>
                  <div className="text-2xl font-extrabold tabular-nums text-rosa-600">
                    {formatARS(liveCalc.precioTotal)}
                  </div>
                  {Math.abs(liveCalc.ajusteRedondeo) >= 0.01 && !form.usarPrecioManual && (
                    <p className="text-[10px] text-gray-500">
                      Exacto: {formatARS(liveCalc.precioSinRedondeo)} (redondeado automáticamente)
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <span className="text-xs font-semibold text-gray-500">
                    Por unidad / porción
                  </span>
                  <div className="text-lg font-extrabold tabular-nums text-tinta">
                    {formatARS(liveCalc.precioUnitario)}
                  </div>
                </div>
              </div>
            </div>
          </form>
        )}
      </ModalSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Eliminar receta"
        message={
          deleteTarget
            ? `¿Querés eliminar "${deleteTarget.nombre}"? Tus pedidos ya registrados conservarán sus importes guardados.`
            : ''
        }
        confirmLabel="Eliminar"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteReceta(deleteTarget.id);
            showToast('Receta eliminada');
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
