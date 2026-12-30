import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Package,
  Wheat,
  AlertCircle,
  Pencil,
  Trash2,
  X,
  Sparkles
} from 'lucide-react';
import ModalSheet from '../ui/ModalSheet';
import ConfirmDialog from '../ui/ConfirmDialog';
import EmptyState from '../ui/EmptyState';
import {
  formatARS,
  formatNumberAR,
  formatUnitCost,
  getBaseUnitInfo
} from '../../utils/calculations';
import { generateId } from '../../utils/storage';

const UNITS = [
  { value: 'gr', label: 'gr (gramos)' },
  { value: 'kg', label: 'kg (kilogramos)' },
  { value: 'ml', label: 'ml (mililitros)' },
  { value: 'lt', label: 'lt (litros)' },
  { value: 'unidades', label: 'unidades' }
];

const EMPTY_FORM = {
  id: null,
  nombre: '',
  categoria: 'Ingrediente',
  cantidad: '1',
  unidad: 'kg',
  precio: ''
};

export default function InsumosTab({ insumos, recetas, onSaveInsumo, onDeleteInsumo, showToast }) {
  const [subTab, setSubTab] = useState('Ingrediente'); // 'Ingrediente' | 'Packaging'
  const [search, setSearch] = useState('');
  const [onlyMissingPrice, setOnlyMissingPrice] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const counts = useMemo(() => {
    let ing = 0;
    let pack = 0;
    let missingInCurrent = 0;
    let missingTotal = 0;

    for (const it of insumos) {
      const isMissing = (Number(it.precio) || 0) <= 0;
      if (it.categoria === 'Packaging') pack += 1;
      else ing += 1;
      if (isMissing) {
        missingTotal += 1;
        if (it.categoria === subTab) missingInCurrent += 1;
      }
    }
    return { ing, pack, missingInCurrent, missingTotal };
  }, [insumos, subTab]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return insumos
      .filter((it) => {
        if (it.categoria !== subTab) return false;
        if (onlyMissingPrice && (Number(it.precio) || 0) > 0) return false;
        if (q && !it.nombre.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }, [insumos, subTab, onlyMissingPrice, search]);

  const affectedRecipesCount = useMemo(() => {
    if (!form.id) return 0;
    return recetas.filter((r) => (r.items || []).some((it) => it.insumoId === form.id)).length;
  }, [form.id, recetas]);

  const openCreateModal = () => {
    setForm({
      ...EMPTY_FORM,
      categoria: subTab,
      unidad: subTab === 'Packaging' ? 'unidades' : 'kg'
    });
    setModalOpen(true);
  };

  const openEditModal = (insumo) => {
    setForm({
      id: insumo.id,
      nombre: insumo.nombre,
      categoria: insumo.categoria,
      cantidad: String(insumo.cantidad),
      unidad: insumo.unidad,
      precio: insumo.precio === 0 ? '' : String(insumo.precio)
    });
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const nombre = form.nombre.trim();
    const cantidad = Number(form.cantidad);
    const precio = form.precio === '' ? 0 : Number(form.precio);

    if (!nombre) {
      showToast('Ingresá el nombre del insumo', 'error');
      return;
    }
    if (!Number.isFinite(cantidad) || cantidad <= 0) {
      showToast('La cantidad del paquete debe ser mayor a 0', 'error');
      return;
    }
    if (!Number.isFinite(precio) || precio < 0) {
      showToast('El precio no puede ser negativo', 'error');
      return;
    }

    const isEdit = Boolean(form.id);
    const item = {
      id: form.id || generateId('ins'),
      nombre,
      categoria: form.categoria,
      cantidad,
      unidad: form.unidad,
      precio
    };

    onSaveInsumo(item);
    setModalOpen(false);
    if (isEdit && affectedRecipesCount > 0) {
      showToast(`Precio actualizado · ${affectedRecipesCount} ${affectedRecipesCount === 1 ? 'receta recalculada' : 'recetas recalculadas'}`);
    } else {
      showToast(isEdit ? 'Insumo actualizado' : 'Insumo agregado');
    }
  };

  const previewInsumo = {
    cantidad: Number(form.cantidad) || 0,
    unidad: form.unidad,
    precio: Number(form.precio) || 0
  };
  const previewBase = getBaseUnitInfo(previewInsumo.unidad, previewInsumo.cantidad);

  return (
    <div className="space-y-4">
      {/* Header + Add CTA */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold text-tinta">Insumos</h1>
          <p className="text-xs text-gray-500">
            {insumos.length} ítems cargados · {counts.missingTotal} sin precio
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 rounded-xl bg-rosa-400 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rosa-500 active:scale-95"
        >
          <Plus className="h-4 w-4" />
          Nuevo
        </button>
      </div>

      {/* Sub-tabs: Ingredientes vs Packaging */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-rose-100 bg-white p-1.5 shadow-card">
        <button
          type="button"
          onClick={() => setSubTab('Ingrediente')}
          className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
            subTab === 'Ingrediente'
              ? 'bg-rosa-100 text-rosa-600 shadow-sm'
              : 'text-gray-500 hover:text-tinta'
          }`}
        >
          <Wheat className="h-4 w-4" />
          <span>Ingredientes</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
              subTab === 'Ingrediente' ? 'bg-white text-rosa-600' : 'bg-gray-100 text-gray-500'
            }`}
          >
            {counts.ing}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('Packaging')}
          className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
            subTab === 'Packaging'
              ? 'bg-rosa-100 text-rosa-600 shadow-sm'
              : 'text-gray-500 hover:text-tinta'
          }`}
        >
          <Package className="h-4 w-4" />
          <span>Packaging</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
              subTab === 'Packaging' ? 'bg-white text-rosa-600' : 'bg-gray-100 text-gray-500'
            }`}
          >
            {counts.pack}
          </span>
        </button>
      </div>

      {/* Search + Falta precio ($0) filter */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              subTab === 'Ingrediente'
                ? 'Buscar harina, manteca, chocolate...'
                : 'Buscar cajas, bases, bolsas...'
            }
            className="w-full rounded-2xl border border-rose-100 bg-white py-2.5 pl-10 pr-9 text-sm text-tinta shadow-card outline-none transition placeholder:text-gray-400 focus:border-rosa-300 focus:ring-2 focus:ring-rosa-100"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-gray-400 hover:text-gray-600"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setOnlyMissingPrice((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
              onlyMissingPrice
                ? 'border-amber-400 bg-amber-100 text-amber-800 shadow-sm'
                : 'border-amber-200/80 bg-amber-50/70 text-amber-700 hover:bg-amber-100/70'
            }`}
          >
            <AlertCircle className="h-3.5 w-3.5" />
            <span>Falta precio ($0)</span>
            <span className="rounded-full bg-white/90 px-1.5 py-0.5 text-[11px] font-bold text-amber-700">
              {counts.missingInCurrent}
            </span>
          </button>

          <span className="text-xs text-gray-400">
            {filtered.length} {filtered.length === 1 ? 'resultado' : 'resultados'}
          </span>
        </div>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={subTab === 'Ingrediente' ? Wheat : Package}
          title={onlyMissingPrice ? '¡Todo tiene precio!' : 'Sin insumos encontrados'}
          description={
            onlyMissingPrice
              ? 'No quedan ítems en $0 en esta categoría.'
              : 'Probá con otro nombre o agregá un nuevo insumo.'
          }
          actionLabel={onlyMissingPrice ? 'Ver todos' : 'Agregar insumo'}
          onAction={() => (onlyMissingPrice ? setOnlyMissingPrice(false) : openCreateModal())}
        />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => {
            const isMissing = (Number(item.precio) || 0) <= 0;
            return (
              <div
                key={item.id}
                onClick={() => openEditModal(item)}
                className={`group cursor-pointer rounded-2xl border bg-white p-3.5 shadow-card transition hover:border-rosa-200 active:scale-[0.99] ${
                  isMissing ? 'border-amber-200/90 bg-amber-50/20' : 'border-rose-100/80'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="truncate text-[15px] font-bold text-tinta">{item.nombre}</h3>
                      {isMissing && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                          <AlertCircle className="h-3 w-3" />
                          Falta precio
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-gray-500">
                      Paquete:{' '}
                      <span className="font-semibold text-gray-700">
                        {formatNumberAR(item.cantidad)} {item.unidad}
                      </span>
                      <span className="mx-1.5 text-gray-300">·</span>
                      Unitario:{' '}
                      <span className="font-semibold text-rosa-600">{formatUnitCost(item)}</span>
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <div className="text-right">
                      <div
                        className={`text-base font-extrabold tabular-nums ${
                          isMissing ? 'text-amber-600' : 'text-tinta'
                        }`}
                      >
                        {formatARS(item.precio)}
                      </div>
                      <span className="text-[10px] font-medium text-gray-400">Tocar p/editar</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditModal(item);
                      }}
                      aria-label={`Editar ${item.nombre}`}
                      className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rosa-500 transition hover:bg-rosa-100"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(item);
                      }}
                      aria-label={`Eliminar ${item.nombre}`}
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

      {/* Modal Crear / Editar Insumo */}
      <ModalSheet
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Editar insumo' : 'Nuevo insumo'}
        subtitle="Cargá el paquete tal como lo comprás y calculamos el costo unitario"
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
              form="insumo-form"
              className="flex-[1.5] rounded-xl bg-rosa-400 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-rosa-500 active:scale-[0.98]"
            >
              {form.id ? 'Guardar cambios' : 'Agregar insumo'}
            </button>
          </div>
        }
      >
        <form id="insumo-form" onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-gray-500">
              Nombre
            </label>
            <input
              type="text"
              required
              value={form.nombre}
              onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
              placeholder="Ej: Harina 0000, Caja torta 20 cm"
              className="w-full rounded-xl border border-rose-100 bg-white px-3.5 py-2.5 text-sm font-medium text-tinta outline-none focus:border-rosa-400 focus:ring-2 focus:ring-rosa-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-gray-500">
              Categoría
            </label>
            <div className="grid grid-cols-2 gap-2">
              {['Ingrediente', 'Packaging'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, categoria: cat }))}
                  className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                    form.categoria === cat
                      ? 'border-rosa-400 bg-rosa-100 text-rosa-600'
                      : 'border-gray-200 bg-white text-gray-600'
                  }`}
                >
                  {cat === 'Ingrediente' ? 'Ingrediente' : 'Packaging / Descartable'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-gray-500">
                Cantidad del paquete
              </label>
              <input
                type="number"
                step="any"
                min="0.01"
                required
                value={form.cantidad}
                onChange={(e) => setForm((f) => ({ ...f, cantidad: e.target.value }))}
                placeholder="1"
                className="w-full rounded-xl border border-rose-100 bg-white px-3.5 py-2.5 text-sm font-semibold text-tinta outline-none focus:border-rosa-400 focus:ring-2 focus:ring-rosa-100"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-gray-500">
                Unidad
              </label>
              <select
                value={form.unidad}
                onChange={(e) => setForm((f) => ({ ...f, unidad: e.target.value }))}
                className="w-full rounded-xl border border-rose-100 bg-white px-3 py-2.5 text-sm font-semibold text-tinta outline-none focus:border-rosa-400 focus:ring-2 focus:ring-rosa-100"
              >
                {UNITS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-gray-500">
              Precio de compra ($)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-bold text-gray-400">
                $
              </span>
              <input
                type="number"
                step="any"
                min="0"
                autoFocus={Boolean(form.id)}
                value={form.precio}
                onChange={(e) => setForm((f) => ({ ...f, precio: e.target.value }))}
                placeholder="0"
                className="w-full rounded-xl border border-rose-200 bg-white py-3 pl-8 pr-4 text-lg font-extrabold text-tinta outline-none focus:border-rosa-400 focus:ring-2 focus:ring-rosa-100"
              />
            </div>
          </div>

          {/* Vista previa de costo unitario */}
          <div className="rounded-2xl border border-rosa-200/70 bg-rosa-50/70 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-rosa-700">Costo unitario calculado</span>
              <span className="text-base font-extrabold text-rosa-600">
                {formatUnitCost(previewInsumo)}
              </span>
            </div>
            {previewBase.baseQuantity > 0 && (form.unidad === 'kg' || form.unidad === 'lt') && (
              <p className="mt-1 text-[11px] text-gray-500">
                Equivale a {formatNumberAR(previewBase.baseQuantity)} {previewBase.baseUnit} en tus recetas.
              </p>
            )}
          </div>

          {form.id && affectedRecipesCount > 0 && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
              <span>
                Este insumo se usa en <strong>{affectedRecipesCount}</strong>{' '}
                {affectedRecipesCount === 1 ? 'receta' : 'recetas'}. Sus costos se actualizarán
                automáticamente sin alterar tus pedidos ya registrados.
              </span>
            </div>
          )}
        </form>
      </ModalSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Eliminar insumo"
        message={
          deleteTarget
            ? `¿Querés eliminar "${deleteTarget.nombre}" del inventario? Si alguna receta lo usa, dejará de sumar costo.`
            : ''
        }
        confirmLabel="Eliminar"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteInsumo(deleteTarget.id);
            showToast('Insumo eliminado');
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
