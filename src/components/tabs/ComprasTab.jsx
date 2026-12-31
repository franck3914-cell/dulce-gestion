import React, { useMemo, useState } from 'react';
import {
  Plus,
  Receipt,
  Camera,
  Trash2,
  Pencil,
  Calendar,
  Store,
  Image as ImageIcon,
  X,
  ZoomIn
} from 'lucide-react';
import ModalSheet from '../ui/ModalSheet';
import ConfirmDialog from '../ui/ConfirmDialog';
import EmptyState from '../ui/EmptyState';
import {
  compressTicketImage,
  formatARS,
  formatDateAR,
  getTodayISO,
  isDateInPeriod
} from '../../utils/calculations';
import { generateId } from '../../utils/storage';

const EMPTY_PURCHASE = {
  id: null,
  fecha: getTodayISO(),
  comercio: '',
  monto: '',
  detalle: '',
  ticketFoto: null,
  ticketKB: 0
};

export default function ComprasTab({ compras, onSaveCompra, onDeleteCompra, showToast }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_PURCHASE);
  const [compressing, setCompressing] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const sortedCompras = useMemo(() => {
    return [...compras].sort(
      (a, b) => (b.fecha || '').localeCompare(a.fecha || '') || (b.createdAt || 0) - (a.createdAt || 0)
    );
  }, [compras]);

  const stats = useMemo(() => {
    let totalMes = 0;
    let totalGeneral = 0;
    let conTicket = 0;
    for (const c of compras) {
      const m = Number(c.monto) || 0;
      totalGeneral += m;
      if (isDateInPeriod(c.fecha, 'mes')) totalMes += m;
      if (c.ticketFoto) conTicket += 1;
    }
    return { totalMes, totalGeneral, conTicket };
  }, [compras]);

  const openCreateModal = () => {
    setForm({ ...EMPTY_PURCHASE, fecha: getTodayISO() });
    setModalOpen(true);
  };

  const openEditModal = (compra) => {
    setForm({
      id: compra.id,
      fecha: compra.fecha || getTodayISO(),
      comercio: compra.comercio || '',
      monto: String(compra.monto ?? ''),
      detalle: compra.detalle || '',
      ticketFoto: compra.ticketFoto || null,
      ticketKB: compra.ticketKB || 0,
      createdAt: compra.createdAt
    });
    setModalOpen(true);
  };

  const handleImageSelect = async (e) => {
    const file = e.target.files?.[0];
    // Limpiar el input para permitir volver a seleccionar el mismo archivo
    e.target.value = '';
    if (!file) return;

    setCompressing(true);
    try {
      const { dataUrl, sizeKB } = await compressTicketImage(file, 600, 0.55);
      setForm((f) => ({ ...f, ticketFoto: dataUrl, ticketKB: sizeKB }));
      showToast(`Foto de ticket guardada (${sizeKB} KB)`);
    } catch {
      showToast('No se pudo procesar la imagen del ticket', 'error');
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const comercio = form.comercio.trim();
    const monto = Number(form.monto);
    if (!comercio) {
      showToast('Ingresá el comercio o proveedor', 'error');
      return;
    }
    if (!Number.isFinite(monto) || monto <= 0) {
      showToast('Ingresá un monto válido mayor a 0', 'error');
      return;
    }

    onSaveCompra({
      id: form.id || generateId('cmp'),
      fecha: form.fecha || getTodayISO(),
      comercio,
      monto,
      detalle: form.detalle.trim(),
      ticketFoto: form.ticketFoto || null,
      ticketKB: form.ticketKB || 0,
      createdAt: form.createdAt || Date.now()
    });
    setModalOpen(false);
    showToast(form.id ? 'Compra actualizada' : 'Compra registrada');
  };

  const handleRemovePhotoFromCard = (compra) => {
    onSaveCompra({ ...compra, ticketFoto: null, ticketKB: 0 });
    showToast('Foto de ticket eliminada');
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold text-tinta">Compras y Tickets</h1>
          <p className="text-xs text-gray-500">Guardá tus compras y comprobantes livianos</p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 rounded-xl bg-rosa-400 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rosa-500 active:scale-95"
        >
          <Plus className="h-4 w-4" />
          Compra
        </button>
      </div>

      {/* Resumen de compras */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-rose-100 bg-white p-3.5 shadow-card">
          <p className="text-[11px] font-bold uppercase tracking-wide text-rosa-500">Este mes</p>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-tinta">
            {formatARS(stats.totalMes)}
          </p>
        </div>
        <div className="rounded-2xl border border-rose-100 bg-white p-3.5 shadow-card">
          <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400">
            Total ({compras.length})
          </p>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-tinta">
            {formatARS(stats.totalGeneral)}
          </p>
          <p className="text-[11px] text-gray-400">{stats.conTicket} con foto</p>
        </div>
      </div>

      {/* Lista de compras */}
      {sortedCompras.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="Registrá tus compras de insumos"
          description="Anotá mayoristas, cotillón o supermercado y adjuntá la foto comprimida del ticket para no perder ningún precio."
          actionLabel="Registrar compra"
          onAction={openCreateModal}
        />
      ) : (
        <div className="space-y-3">
          {sortedCompras.map((compra) => (
            <div
              key={compra.id}
              className="rounded-2xl border border-rose-100/90 bg-white p-4 shadow-card"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <Store className="h-4 w-4 shrink-0 text-rosa-400" />
                    <h3 className="truncate text-base font-extrabold text-tinta">
                      {compra.comercio}
                    </h3>
                  </div>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-gray-500">
                    <Calendar className="h-3.5 w-3.5 text-gray-400" />
                    {formatDateAR(compra.fecha)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-lg font-extrabold tabular-nums text-tinta">
                    {formatARS(compra.monto)}
                  </div>
                </div>
              </div>

              {compra.detalle && (
                <p className="mt-2.5 rounded-xl bg-crema-soft px-3 py-2 text-xs leading-relaxed text-gray-600">
                  {compra.detalle}
                </p>
              )}

              {/* Miniatura del ticket */}
              {compra.ticketFoto && (
                <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-rose-100 bg-rose-50/40 p-2">
                  <button
                    type="button"
                    onClick={() => setLightboxImage({ src: compra.ticketFoto, title: compra.comercio })}
                    className="flex items-center gap-2.5 text-left"
                  >
                    <img
                      src={compra.ticketFoto}
                      alt={`Ticket ${compra.comercio}`}
                      className="h-14 w-14 rounded-lg border border-rose-100 object-cover"
                    />
                    <div>
                      <p className="inline-flex items-center gap-1 text-xs font-bold text-rosa-600">
                        <ZoomIn className="h-3.5 w-3.5" />
                        Ver ticket ampliado
                      </p>
                      <p className="text-[11px] text-gray-500">
                        Foto optimizada {compra.ticketKB ? `(${compra.ticketKB} KB)` : ''}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemovePhotoFromCard(compra)}
                    title="Eliminar solo la foto"
                    className="rounded-lg px-2 py-1 text-[11px] font-semibold text-gray-500 hover:bg-white hover:text-rose-500"
                  >
                    Quitar foto
                  </button>
                </div>
              )}

              <div className="mt-3 flex justify-end gap-1.5 border-t border-rose-50 pt-2.5">
                <button
                  type="button"
                  onClick={() => openEditModal(compra)}
                  className="inline-flex items-center gap-1 rounded-xl bg-rosa-50 px-3 py-1.5 text-xs font-bold text-rosa-600 transition hover:bg-rosa-100"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(compra)}
                  aria-label="Eliminar compra"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-gray-50 text-gray-400 transition hover:bg-rose-50 hover:text-rose-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Registrar / Editar Compra */}
      <ModalSheet
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Editar compra' : 'Registrar compra'}
        subtitle="Anotá tus gastos de insumos y adjuntá el ticket si querés"
        footer={
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="flex-1 rounded-xl border border-gray-200 bg-white py-3 text-sm font-semibold text-gray-600"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="compra-form"
              disabled={compressing}
              className="flex-[1.6] rounded-xl bg-rosa-400 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-rosa-500 disabled:opacity-50"
            >
              {form.id ? 'Guardar cambios' : 'Guardar compra'}
            </button>
          </div>
        }
      >
        <form id="compra-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-gray-500">
                Fecha
              </label>
              <input
                type="date"
                required
                value={form.fecha}
                onChange={(e) => setForm((f) => ({ ...f, fecha: e.target.value }))}
                className="w-full rounded-xl border border-rose-100 bg-white px-3 py-2.5 text-sm font-semibold text-tinta outline-none focus:border-rosa-400"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-gray-500">
                Monto total ($)
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-gray-400">
                  $
                </span>
                <input
                  type="number"
                  step="any"
                  min="1"
                  required
                  value={form.monto}
                  onChange={(e) => setForm((f) => ({ ...f, monto: e.target.value }))}
                  placeholder="0"
                  className="w-full rounded-xl border border-rose-100 bg-white py-2.5 pl-7 pr-3 text-sm font-extrabold text-tinta outline-none focus:border-rosa-400"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-gray-500">
              Comercio / Proveedor
            </label>
            <input
              type="text"
              required
              value={form.comercio}
              onChange={(e) => setForm((f) => ({ ...f, comercio: e.target.value }))}
              placeholder="Ej: Cotillón del Centro, Mayorista Vital"
              className="w-full rounded-xl border border-rose-100 bg-white px-3.5 py-2.5 text-sm font-semibold text-tinta outline-none focus:border-rosa-400"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-gray-500">
              Detalle / Productos comprados
            </label>
            <textarea
              rows={3}
              value={form.detalle}
              onChange={(e) => setForm((f) => ({ ...f, detalle: e.target.value }))}
              placeholder="Ej: 5 kg harina 0000, 1 balde dulce de leche, 20 bases 20 cm..."
              className="w-full rounded-xl border border-rose-100 bg-white px-3.5 py-2.5 text-sm text-tinta outline-none focus:border-rosa-400"
            />
          </div>

          {/* Foto opcional del ticket (cámara + galería con labels nativos compatibles con Android/iOS) */}
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-gray-500">
              Foto del ticket (opcional)
            </label>

            {form.ticketFoto ? (
              <div className="space-y-2.5 rounded-2xl border border-rosa-200 bg-white p-3">
                <img
                  src={form.ticketFoto}
                  alt="Vista previa del ticket"
                  onClick={() =>
                    setLightboxImage({
                      src: form.ticketFoto,
                      title: form.comercio || 'Vista previa del ticket'
                    })
                  }
                  className="max-h-56 w-full cursor-pointer rounded-xl bg-gray-50 object-contain"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-gray-500">
                    Comprimida (máx. 600px) · <strong>{form.ticketKB} KB</strong>
                  </span>
                  <div className="flex items-center gap-3">
                    <label className="cursor-pointer font-bold text-rosa-600">
                      Cambiar foto
                      <input
                        type="file"
                        accept="image/*"
                        disabled={compressing}
                        onChange={handleImageSelect}
                        className="sr-only"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, ticketFoto: null, ticketKB: 0 }))}
                      className="font-bold text-rose-500"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2.5">
                  <label
                    className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-rosa-300 bg-rosa-50/40 px-3 py-4 text-center transition hover:bg-rosa-50 active:scale-[0.98] ${
                      compressing ? 'pointer-events-none opacity-60' : ''
                    }`}
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rosa-100 text-rosa-500">
                      <Camera className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-bold text-tinta">
                      {compressing ? 'Procesando...' : 'Sacar foto'}
                    </span>
                    <span className="text-[10px] text-gray-500">Cámara del celular</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      disabled={compressing}
                      onChange={handleImageSelect}
                      className="sr-only"
                    />
                  </label>

                  <label
                    className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-rosa-300 bg-rosa-50/40 px-3 py-4 text-center transition hover:bg-rosa-50 active:scale-[0.98] ${
                      compressing ? 'pointer-events-none opacity-60' : ''
                    }`}
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rosa-100 text-rosa-500">
                      <ImageIcon className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-bold text-tinta">
                      {compressing ? 'Procesando...' : 'Galería'}
                    </span>
                    <span className="text-[10px] text-gray-500">Elegir imagen</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={compressing}
                      onChange={handleImageSelect}
                      className="sr-only"
                    />
                  </label>
                </div>
                <p className="text-center text-[11px] text-gray-400">
                  Se comprime automáticamente en tu celular (máx. 600px, JPEG) sin usar nube externa.
                </p>
              </div>
            )}
          </div>
        </form>
      </ModalSheet>

      {/* Lightbox para ver foto ampliada */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setLightboxImage(null)}
        >
          <div className="mb-3 flex w-full max-w-[460px] items-center justify-between text-white">
            <span className="truncate text-sm font-bold">{lightboxImage.title}</span>
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <img
            src={lightboxImage.src}
            alt={lightboxImage.title}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[80dvh] max-w-full rounded-2xl bg-white object-contain shadow-2xl"
          />
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Eliminar compra"
        message={
          deleteTarget
            ? `¿Querés eliminar la compra en "${deleteTarget.comercio}" por ${formatARS(deleteTarget.monto)}?`
            : ''
        }
        confirmLabel="Eliminar"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteCompra(deleteTarget.id);
            showToast('Compra eliminada');
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
