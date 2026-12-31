import React, { useRef, useState } from 'react';
import {
  Download,
  Upload,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  HardDrive,
  Sparkles,
  CheckCircle2,
  RefreshCw,
  ArrowUpCircle,
  Sun,
  Moon,
  Calculator
} from 'lucide-react';
import ConfirmDialog from '../ui/ConfirmDialog';
import { APP_VERSION } from '../../config/appVersion';
import { ROUNDING_OPTIONS } from '../../data/initialCatalog';
import { estimateStorageUsageKB, validateBackupData } from '../../utils/storage';
import { getTodayISO } from '../../utils/calculations';
import { exportJsonBackupFile, isNativeAndroid } from '../../utils/updater';

export default function AjustesTab({
  db,
  onUpdateAjustes,
  onImportDatabase,
  onRestoreInitialCatalog,
  installPromptEvent,
  onInstallPWA,
  updateInfo,
  checkingUpdate,
  onCheckUpdates,
  onOpenUpdateModal,
  showToast
}) {
  const fileInputRef = useRef(null);
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);
  const [pendingImport, setPendingImport] = useState(null);

  const storageKB = estimateStorageUsageKB();
  const { ajustes } = db;
  const nativeAndroid = isNativeAndroid();
  const isDark = ajustes.tema === 'dark';

  const handleExport = async () => {
    try {
      const payload = {
        ...db,
        exportedAt: new Date().toISOString(),
        app: 'Sweet Memories',
        appVersion: APP_VERSION
      };
      const fileName = `sweet-memories-respaldo-${getTodayISO()}.json`;
      const res = await exportJsonBackupFile(fileName, JSON.stringify(payload, null, 2));
      showToast(
        res.mode === 'native-share'
          ? 'Elegí dónde guardar o enviar tu respaldo (.json)'
          : 'Copia de seguridad descargada (.json)'
      );
    } catch {
      showToast('No se pudo exportar la copia de seguridad', 'error');
    }
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        const check = validateBackupData(parsed);
        if (!check.valid) {
          showToast(check.message, 'error');
          return;
        }
        setPendingImport(check.normalized);
      } catch {
        showToast('No se pudo leer el archivo JSON', 'error');
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-bold text-tinta dark:text-gray-100">
          Ajustes y Respaldos
        </h1>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          Apariencia, actualizaciones, porcentajes sugeridos y respaldos
        </p>
      </div>

      {/* Apariencia: Modo Claro / Modo Oscuro */}
      <section className="rounded-2xl border border-rose-100 bg-white p-4 shadow-card dark:border-noche-border dark:bg-noche-card">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rosa-100 text-rosa-500 dark:bg-rosa-500/20 dark:text-rosa-300">
            {isDark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </div>
          <div>
            <h2 className="text-sm font-bold text-tinta dark:text-gray-100">Apariencia</h2>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              Elegí cómo querés ver la aplicación
            </p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 rounded-2xl border border-rose-100 bg-crema-soft p-1.5 dark:border-noche-border dark:bg-noche-bg">
          <button
            type="button"
            onClick={() => onUpdateAjustes({ tema: 'light' })}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition active:scale-[0.98] ${
              !isDark
                ? 'bg-white text-rosa-600 shadow-sm ring-1 ring-rosa-200'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Sun className="h-4 w-4" />
            Modo claro
          </button>
          <button
            type="button"
            onClick={() => onUpdateAjustes({ tema: 'dark' })}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition active:scale-[0.98] ${
              isDark
                ? 'bg-noche-card text-rosa-300 shadow-sm ring-1 ring-rosa-400/40'
                : 'text-gray-500 hover:text-tinta'
            }`}
          >
            <Moon className="h-4 w-4" />
            Modo oscuro
          </button>
        </div>
      </section>

      {/* Actualizaciones (repositorio oculto y fijo internamente) */}
      <section className="rounded-2xl border border-rosa-200/90 bg-gradient-to-br from-white via-rosa-50/40 to-amber-50/30 p-4 shadow-card dark:border-noche-border dark:from-noche-card dark:via-noche-soft/60 dark:to-noche-card">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#5B2E7A] text-white dark:bg-rosa-500/25 dark:text-rosa-300">
              <RefreshCw className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-tinta dark:text-gray-100">Actualizaciones</h2>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                Versión instalada: <strong className="text-rosa-600 dark:text-rosa-300">v{APP_VERSION}</strong> ·{' '}
                {nativeAndroid ? 'Android APK' : 'Web / PWA'}
              </p>
            </div>
          </div>

          {updateInfo?.hasUpdate && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
              <ArrowUpCircle className="h-3.5 w-3.5" />
              v{updateInfo.latestVersion}
            </span>
          )}
        </div>

        <div className="mt-3">
          {updateInfo?.hasUpdate ? (
            <button
              type="button"
              onClick={onOpenUpdateModal}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-600 active:scale-[0.98]"
            >
              <ArrowUpCircle className="h-4 w-4" />
              Actualizar a v{updateInfo.latestVersion}
            </button>
          ) : (
            <button
              type="button"
              disabled={checkingUpdate}
              onClick={() => onCheckUpdates(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-tinta px-4 py-3 text-xs font-bold text-white shadow-sm transition hover:bg-gray-800 active:scale-[0.98] disabled:opacity-60 dark:bg-rosa-500 dark:hover:bg-rosa-600"
            >
              <RefreshCw className={`h-4 w-4 ${checkingUpdate ? 'animate-spin' : ''}`} />
              {checkingUpdate ? 'Buscando actualizaciones...' : 'Buscar actualizaciones'}
            </button>
          )}
        </div>
      </section>

      {/* Redondeo automático de precios */}
      <section className="rounded-2xl border border-rose-100 bg-white p-4 shadow-card dark:border-noche-border dark:bg-noche-card">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-300">
            <Calculator className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-tinta dark:text-gray-100">Redondeo de precios</h2>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              Se aplica automáticamente al Precio de Venta Total de tus recetas
            </p>
          </div>
        </div>

        <div className="mt-3 space-y-2">
          {ROUNDING_OPTIONS.map((opt) => {
            const active = (ajustes.redondeoPrecios || 'nearest_100') === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onUpdateAjustes({ redondeoPrecios: opt.id });
                  showToast(`Redondeo: ${opt.label}`);
                }}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition active:scale-[0.99] ${
                  active
                    ? 'border-rosa-400 bg-rosa-50/80 dark:border-rosa-400/70 dark:bg-rosa-500/20'
                    : 'border-rose-100 bg-crema hover:border-rosa-200 dark:border-noche-border dark:bg-noche-bg'
                }`}
              >
                <div className="min-w-0">
                  <p
                    className={`text-xs font-bold ${
                      active ? 'text-rosa-600 dark:text-rosa-300' : 'text-tinta dark:text-gray-100'
                    }`}
                  >
                    {opt.label}
                  </p>
                  <p className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
                    {opt.description}
                  </p>
                </div>
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                    active
                      ? 'border-rosa-500 bg-rosa-500 text-white'
                      : 'border-gray-300 dark:border-gray-600'
                  }`}
                >
                  {active && <span className="h-2 w-2 rounded-full bg-white" />}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Emprendimiento y porcentajes sugeridos */}
      <section className="rounded-2xl border border-rose-100 bg-white p-4 shadow-card dark:border-noche-border dark:bg-noche-card">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rosa-100 text-rosa-500 dark:bg-rosa-500/20 dark:text-rosa-300">
            <SlidersHorizontal className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-tinta dark:text-gray-100">
              Valores sugeridos para nuevas recetas
            </h2>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              Siempre podrás modificarlos libremente en cada receta
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Nombre de tu pastelería (sale en WhatsApp)
            </label>
            <input
              type="text"
              value={ajustes.nombreEmprendimiento || ''}
              onChange={(e) => onUpdateAjustes({ nombreEmprendimiento: e.target.value })}
              placeholder="Sweet Memories"
              className="w-full rounded-xl border border-rose-100 bg-crema px-3.5 py-2.5 text-sm font-semibold text-tinta outline-none focus:border-rosa-400 dark:border-noche-border dark:bg-noche-bg dark:text-gray-100"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                % Servicios
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={ajustes.pctServiciosDefault}
                  onChange={(e) =>
                    onUpdateAjustes({ pctServiciosDefault: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="w-full rounded-xl border border-amber-200 bg-amber-50/40 py-2 pl-2.5 pr-6 text-sm font-bold text-tinta outline-none focus:border-amber-400 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-gray-100"
                />
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-amber-600 dark:text-amber-400">
                  %
                </span>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                % Mano obra
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={ajustes.pctManoDeObraDefault}
                  onChange={(e) =>
                    onUpdateAjustes({
                      pctManoDeObraDefault: Math.max(0, Number(e.target.value) || 0)
                    })
                  }
                  className="w-full rounded-xl border border-sky-200 bg-sky-50/40 py-2 pl-2.5 pr-6 text-sm font-bold text-tinta outline-none focus:border-sky-400 dark:border-sky-500/30 dark:bg-sky-950/30 dark:text-gray-100"
                />
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-sky-600 dark:text-sky-400">
                  %
                </span>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                % Ganancia
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={ajustes.pctGananciaDefault}
                  onChange={(e) =>
                    onUpdateAjustes({ pctGananciaDefault: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="w-full rounded-xl border border-emerald-200 bg-emerald-50/40 py-2 pl-2.5 pr-6 text-sm font-bold text-tinta outline-none focus:border-emerald-400 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-gray-100"
                />
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  %
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Copias de seguridad */}
      <section className="rounded-2xl border border-rose-100 bg-white p-4 shadow-card dark:border-noche-border dark:bg-noche-card">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-900/40 dark:text-amber-300">
            <HardDrive className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-tinta dark:text-gray-100">Copia de seguridad y datos</h2>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              Guardado automático en tu celular · Uso actual: <strong>{storageKB} KB</strong>
            </p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-4 gap-1.5 rounded-xl bg-crema-soft p-2.5 text-center text-[11px] dark:bg-noche-bg">
          <div>
            <p className="font-extrabold text-tinta dark:text-gray-100">{db.insumos.length}</p>
            <p className="text-gray-500 dark:text-gray-400">Insumos</p>
          </div>
          <div>
            <p className="font-extrabold text-tinta dark:text-gray-100">{db.recetas.length}</p>
            <p className="text-gray-500 dark:text-gray-400">Recetas</p>
          </div>
          <div>
            <p className="font-extrabold text-tinta dark:text-gray-100">{db.pedidos.length}</p>
            <p className="text-gray-500 dark:text-gray-400">Pedidos</p>
          </div>
          <div>
            <p className="font-extrabold text-tinta dark:text-gray-100">{db.compras.length}</p>
            <p className="text-gray-500 dark:text-gray-400">Compras</p>
          </div>
        </div>

        <div className="mt-3.5 space-y-2">
          <button
            type="button"
            onClick={handleExport}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-rosa-400 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-rosa-500 active:scale-[0.98]"
          >
            <Download className="h-4 w-4" />
            Exportar copia de seguridad (.json)
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-rosa-200 bg-rosa-50/70 px-4 py-3 text-sm font-bold text-rosa-600 transition hover:bg-rosa-100 active:scale-[0.98] dark:border-rosa-500/30 dark:bg-rosa-500/15 dark:text-rosa-300 dark:hover:bg-rosa-500/25"
          >
            <Upload className="h-4 w-4" />
            Importar respaldo (.json)
          </button>

          <button
            type="button"
            onClick={() => setRestoreConfirmOpen(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs font-bold text-amber-800 transition hover:bg-amber-100 active:scale-[0.98] dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/60"
          >
            <RotateCcw className="h-4 w-4" />
            Restaurar catálogo inicial (73 insumos)
          </button>
        </div>
      </section>

      {/* Instalación PWA (solo si está en navegador web) */}
      {!nativeAndroid && (
        <section className="rounded-2xl border border-rose-100 bg-white p-4 shadow-card dark:border-noche-border dark:bg-noche-card">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-300">
              <Smartphone className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-tinta dark:text-gray-100">Instalar en tu celular</h2>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                También podés instalarla como app Android APK o PWA
              </p>
            </div>
          </div>

          {installPromptEvent && (
            <button
              type="button"
              onClick={onInstallPWA}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-tinta px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-gray-800 active:scale-[0.98] dark:bg-rosa-500"
            >
              <Sparkles className="h-4 w-4 text-rosa-300 dark:text-white" />
              Instalar Sweet Memories ahora
            </button>
          )}

          <div className="mt-3 space-y-2 rounded-xl bg-crema-soft p-3 text-xs text-gray-600 dark:bg-noche-bg dark:text-gray-300">
            <p className="flex items-start gap-1.5">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rosa-500 dark:text-rosa-300" />
              <span>
                <strong>Android (Chrome):</strong> tocá el menú ⋮ arriba a la derecha y elegí{' '}
                <em>&quot;Agregar a la pantalla principal&quot;</em>.
              </span>
            </p>
            <p className="flex items-start gap-1.5">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rosa-500 dark:text-rosa-300" />
              <span>
                <strong>iPhone (Safari):</strong> tocá el botón <em>Compartir</em> abajo y luego{' '}
                <em>&quot;Agregar a inicio&quot;</em>.
              </span>
            </p>
          </div>
        </section>
      )}

      {/* Confirmación restaurar catálogo inicial */}
      <ConfirmDialog
        open={restoreConfirmOpen}
        title="Restaurar catálogo inicial"
        message="Se volverán a cargar los 73 insumos iniciales con sus cantidades y precios de fábrica. Tus pedidos, recetas y compras se mantendrán guardados."
        confirmLabel="Restaurar catálogo"
        variant="primary"
        onCancel={() => setRestoreConfirmOpen(false)}
        onConfirm={() => {
          onRestoreInitialCatalog();
          setRestoreConfirmOpen(false);
          showToast('Catálogo inicial de 73 insumos restaurado');
        }}
      />

      {/* Confirmación importar respaldo */}
      <ConfirmDialog
        open={Boolean(pendingImport)}
        title="Importar copia de seguridad"
        message={
          pendingImport
            ? `Se reemplazarán tus datos actuales por el respaldo (${pendingImport.insumos.length} insumos, ${pendingImport.recetas.length} recetas, ${pendingImport.pedidos.length} pedidos y ${pendingImport.compras.length} compras).`
            : ''
        }
        confirmLabel="Importar ahora"
        variant="primary"
        onCancel={() => setPendingImport(null)}
        onConfirm={() => {
          if (pendingImport) {
            onImportDatabase(pendingImport);
            showToast('Respaldo importado correctamente');
          }
          setPendingImport(null);
        }}
      />
    </div>
  );
}
