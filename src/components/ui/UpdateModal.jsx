import React, { useState } from 'react';
import { Download, Sparkles, ExternalLink, ShieldCheck, Loader2, AlertCircle } from 'lucide-react';
import ModalSheet from './ModalSheet';
import { downloadAndInstallApk, isNativeAndroid, openExternalUrl } from '../../utils/updater';

export default function UpdateModal({ open, updateInfo, onClose, onSkipVersion, showToast }) {
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  if (!updateInfo) return null;

  const handleInstall = async () => {
    setDownloading(true);
    setProgress(0);
    setErrorMsg('');

    try {
      const res = await downloadAndInstallApk({
        apkUrl: updateInfo.apkUrl,
        releaseUrl: updateInfo.releaseUrl,
        apkName: updateInfo.apkName,
        onProgress: (info) => {
          if (typeof info?.percent === 'number') {
            setProgress(Math.min(100, Math.max(0, info.percent)));
          }
        }
      });

      if (res.mode === 'native') {
        showToast('Abriendo instalador de Android...');
      } else {
        showToast('Descarga abierta en el navegador');
      }
    } catch (err) {
      const msg = err?.message || 'No se pudo descargar la actualización.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <ModalSheet
      open={open}
      onClose={downloading ? undefined : onClose}
      title="¡Nueva actualización disponible!"
      subtitle={`Sweet Memories v${updateInfo.currentVersion} → v${updateInfo.latestVersion}`}
      footer={
        <div className="space-y-2">
          <button
            type="button"
            disabled={downloading}
            onClick={handleInstall}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-rosa-400 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-rosa-500 active:scale-[0.98] disabled:opacity-70"
          >
            {downloading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {progress > 0 ? `Descargando actualización... ${progress}%` : 'Descargando...'}
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                {isNativeAndroid() && updateInfo.apkUrl
                  ? 'Descargar e instalar actualización'
                  : 'Descargar actualización'}
              </>
            )}
          </button>

          {!downloading && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-xl border border-gray-200 bg-white py-2.5 text-xs font-semibold text-gray-600 hover:bg-gray-50 dark:border-noche-border dark:bg-noche-soft dark:text-gray-300 dark:hover:bg-noche-border"
              >
                Más tarde
              </button>
              <button
                type="button"
                onClick={() => onSkipVersion?.(updateInfo.latestVersion)}
                className="flex-1 rounded-xl border border-rose-100 bg-rose-50/60 py-2.5 text-xs font-semibold text-rosa-600 hover:bg-rose-100/70 dark:border-rosa-500/30 dark:bg-rosa-500/15 dark:text-rosa-300"
              >
                Omitir v{updateInfo.latestVersion}
              </button>
            </div>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        {/* Version badge card */}
        <div className="flex items-center justify-between rounded-2xl border border-rosa-200 bg-gradient-to-br from-rosa-50 via-white to-amber-50/50 p-4 dark:border-noche-border dark:from-noche-card dark:via-noche-soft dark:to-noche-card">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rosa-400 text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-tinta dark:text-gray-100">
                {updateInfo.title || `Versión v${updateInfo.latestVersion}`}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {updateInfo.apkSizeMB ? `Paquete Android · ${updateInfo.apkSizeMB} MB` : 'Nueva versión lista'}
              </p>
            </div>
          </div>
          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-extrabold text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
            v{updateInfo.latestVersion}
          </span>
        </div>

        {/* Barra de progreso en vivo */}
        {downloading && (
          <div className="rounded-2xl border border-rosa-200 bg-white p-3.5 dark:border-noche-border dark:bg-noche-card">
            <div className="flex items-center justify-between text-xs font-bold text-tinta dark:text-gray-100">
              <span>Descargando nueva versión...</span>
              <span className="tabular-nums text-rosa-600 dark:text-rosa-300">{progress}%</span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-rosa-100 dark:bg-noche-soft">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rosa-400 to-rosa-500 transition-all duration-200"
                style={{ width: `${Math.max(6, progress)}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-gray-500 dark:text-gray-400">
              Al finalizar se abrirá el instalador de Android automáticamente.
            </p>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/50 dark:text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-bold">{errorMsg}</p>
              <button
                type="button"
                onClick={() => openExternalUrl(updateInfo.apkUrl || updateInfo.releaseUrl)}
                className="mt-1 inline-flex items-center gap-1 font-bold underline"
              >
                Abrir descarga directa en el navegador
                <ExternalLink className="h-3 w-3" />
              </button>
            </div>
          </div>
        )}

        {/* Novedades */}
        <div className="rounded-2xl border border-rose-100 bg-white p-3.5 dark:border-noche-border dark:bg-noche-card">
          <p className="text-xs font-bold uppercase tracking-wide text-gray-400 dark:text-gray-400">
            Novedades de esta versión
          </p>
          <div className="mt-2 whitespace-pre-line text-sm leading-relaxed text-gray-700 dark:text-gray-200">
            {updateInfo.notes || 'Mejoras generales, correcciones y optimizaciones para Sweet Memories.'}
          </div>
        </div>

        {/* Tranquilidad sobre los datos */}
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-100 bg-emerald-50/70 p-3 text-xs text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>
            <strong>Tus datos están seguros:</strong> al instalar la actualización encima de la app
            actual, conservás todos tus insumos, recetas, pedidos y compras.
          </span>
        </div>
      </div>
    </ModalSheet>
  );
}
