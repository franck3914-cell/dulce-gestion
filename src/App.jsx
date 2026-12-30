import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ShoppingBag,
  BookOpen,
  Package,
  Receipt,
  Settings,
  WifiOff,
  ArrowUpCircle,
  X
} from 'lucide-react';
import sweetMemoriesLogo from './assets/sweet-memories-logo.png';
import PedidosTab from './components/tabs/PedidosTab';
import RecetasTab from './components/tabs/RecetasTab';
import InsumosTab from './components/tabs/InsumosTab';
import ComprasTab from './components/tabs/ComprasTab';
import AjustesTab from './components/tabs/AjustesTab';
import Toast from './components/ui/Toast';
import UpdateModal from './components/ui/UpdateModal';
import { APP_VERSION } from './config/appVersion';
import { INITIAL_INSUMOS } from './data/initialCatalog';
import { loadDatabase, saveDatabase } from './utils/storage';
import { checkForGitHubUpdate } from './utils/updater';

const TABS = [
  { id: 'pedidos', label: 'Pedidos', icon: ShoppingBag },
  { id: 'recetas', label: 'Recetas', icon: BookOpen },
  { id: 'insumos', label: 'Insumos', icon: Package },
  { id: 'compras', label: 'Compras', icon: Receipt },
  { id: 'ajustes', label: 'Ajustes', icon: Settings }
];

export default function App() {
  const [db, setDb] = useState(() => loadDatabase());
  const [activeTab, setActiveTab] = useState('pedidos');
  const [toast, setToast] = useState(null);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [installPromptEvent, setInstallPromptEvent] = useState(null);
  const [updateInfo, setUpdateInfo] = useState(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2800);
  }, []);

  // Aplicar tema Claro / Oscuro en <html>
  const isDark = db.ajustes.tema === 'dark';
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#17131B' : '#5B2E7A');
    }
  }, [isDark]);

  // Persistencia automática en localStorage
  useEffect(() => {
    const res = saveDatabase(db);
    if (!res.ok && res.error) {
      showToast(res.error, 'error');
    }
  }, [db, showToast]);

  // Verificación de actualizaciones (repositorio fijo internamente)
  const handleCheckUpdates = useCallback(
    async (manual = false) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (manual) showToast('Sin conexión a internet para buscar actualizaciones', 'error');
        return;
      }

      setCheckingUpdate(true);
      try {
        const result = await checkForGitHubUpdate(APP_VERSION);
        setUpdateInfo(result);

        if (result.hasUpdate) {
          setBannerDismissed(false);
          if (manual) {
            setUpdateModalOpen(true);
          } else if (db.ajustes.skippedUpdateVersion !== result.latestVersion) {
            showToast(`Nueva actualización v${result.latestVersion} disponible`);
          }
        } else if (manual) {
          showToast(`¡Ya tenés la última versión (v${APP_VERSION})!`);
        }
      } catch (err) {
        if (manual) {
          showToast(err?.message || 'No se pudo comprobar si hay actualizaciones', 'error');
        }
      } finally {
        setCheckingUpdate(false);
      }
    },
    [db.ajustes.skippedUpdateVersion, showToast]
  );

  // Comprobación automática al abrir la app
  const autoCheckedRef = useRef(false);
  useEffect(() => {
    if (autoCheckedRef.current) return;
    autoCheckedRef.current = true;
    const timer = setTimeout(() => {
      handleCheckUpdates(false);
    }, 1500);
    return () => clearTimeout(timer);
  }, [handleCheckUpdates]);

  // Estado online/offline + evento de instalación PWA
  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPromptEvent(e);
    };
    const onInstalled = () => {
      setInstallPromptEvent(null);
      showToast('¡Sweet Memories instalada en tu pantalla de inicio!');
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [showToast]);

  const handleInstallPWA = async () => {
    if (!installPromptEvent) return;
    installPromptEvent.prompt();
    const { outcome } = await installPromptEvent.userChoice;
    if (outcome === 'accepted') {
      setInstallPromptEvent(null);
    }
  };

  // Contadores para badges sutiles
  const missingPricesCount = useMemo(
    () => db.insumos.filter((i) => (Number(i.precio) || 0) <= 0).length,
    [db.insumos]
  );

  const pendingOrdersCount = useMemo(
    () => db.pedidos.filter((p) => p.estado === 'Pendiente' || p.estado === 'En preparación').length,
    [db.pedidos]
  );

  const showUpdateBanner =
    Boolean(updateInfo?.hasUpdate) &&
    !bannerDismissed &&
    db.ajustes.skippedUpdateVersion !== updateInfo?.latestVersion;

  // Handlers CRUD Insumos
  const handleSaveInsumo = useCallback((item) => {
    setDb((prev) => {
      const exists = prev.insumos.some((i) => i.id === item.id);
      const nextInsumos = exists
        ? prev.insumos.map((i) => (i.id === item.id ? item : i))
        : [...prev.insumos, item];
      return { ...prev, insumos: nextInsumos };
    });
  }, []);

  const handleDeleteInsumo = useCallback((id) => {
    setDb((prev) => ({
      ...prev,
      insumos: prev.insumos.filter((i) => i.id !== id)
    }));
  }, []);

  // Handlers CRUD Recetas
  const handleSaveReceta = useCallback((receta) => {
    setDb((prev) => {
      const exists = prev.recetas.some((r) => r.id === receta.id);
      const nextRecetas = exists
        ? prev.recetas.map((r) => (r.id === receta.id ? receta : r))
        : [...prev.recetas, receta];
      return { ...prev, recetas: nextRecetas };
    });
  }, []);

  const handleDeleteReceta = useCallback((id) => {
    setDb((prev) => ({
      ...prev,
      recetas: prev.recetas.filter((r) => r.id !== id)
    }));
  }, []);

  // Handlers CRUD Pedidos
  const handleSavePedido = useCallback((pedido) => {
    setDb((prev) => {
      const exists = prev.pedidos.some((p) => p.id === pedido.id);
      const nextPedidos = exists
        ? prev.pedidos.map((p) => (p.id === pedido.id ? pedido : p))
        : [pedido, ...prev.pedidos];
      return { ...prev, pedidos: nextPedidos };
    });
  }, []);

  const handleUpdateOrderStatus = useCallback((id, estado) => {
    setDb((prev) => ({
      ...prev,
      pedidos: prev.pedidos.map((p) => (p.id === id ? { ...p, estado } : p))
    }));
  }, []);

  const handleDeletePedido = useCallback((id) => {
    setDb((prev) => ({
      ...prev,
      pedidos: prev.pedidos.filter((p) => p.id !== id)
    }));
  }, []);

  // Handlers CRUD Compras
  const handleSaveCompra = useCallback((compra) => {
    setDb((prev) => {
      const exists = prev.compras.some((c) => c.id === compra.id);
      const nextCompras = exists
        ? prev.compras.map((c) => (c.id === compra.id ? compra : c))
        : [compra, ...prev.compras];
      return { ...prev, compras: nextCompras };
    });
  }, []);

  const handleDeleteCompra = useCallback((id) => {
    setDb((prev) => ({
      ...prev,
      compras: prev.compras.filter((c) => c.id !== id)
    }));
  }, []);

  // Ajustes y Respaldo
  const handleUpdateAjustes = useCallback((patch) => {
    setDb((prev) => ({
      ...prev,
      ajustes: { ...prev.ajustes, ...patch }
    }));
  }, []);

  const handleImportDatabase = useCallback((normalizedDb) => {
    setDb(normalizedDb);
  }, []);

  const handleRestoreInitialCatalog = useCallback(() => {
    setDb((prev) => ({
      ...prev,
      insumos: INITIAL_INSUMOS.map((item) => ({ ...item }))
    }));
  }, []);

  const handleSkipUpdateVersion = useCallback(
    (version) => {
      handleUpdateAjustes({ skippedUpdateVersion: version });
      setUpdateModalOpen(false);
      setBannerDismissed(true);
      showToast(`Recordatorio omitido para v${version}`);
    },
    [handleUpdateAjustes, showToast]
  );

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-[480px] flex-col bg-crema shadow-[0_0_40px_rgba(31,41,55,0.08)] transition-colors duration-200 dark:bg-noche-bg dark:shadow-[0_0_50px_rgba(0,0,0,0.5)]">
      {/* Top Brand Header */}
      <header className="sticky top-0 z-30 border-b border-rose-100/80 bg-crema/95 px-4 py-3 backdrop-blur-md dark:border-noche-border dark:bg-noche-bg/95">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src={sweetMemoriesLogo}
              alt="Sweet Memories"
              className="h-10 w-10 shrink-0 rounded-full border border-rose-200/80 object-cover shadow-sm dark:border-noche-border"
            />
            <div className="min-w-0">
              <p className="truncate font-display text-base font-bold leading-tight text-tinta dark:text-gray-100">
                {db.ajustes.nombreEmprendimiento || 'Sweet Memories'}
              </p>
              <p className="text-[11px] font-medium text-rosa-500 dark:text-rosa-300">
                Pastelería · Pesos AR ($) · v{APP_VERSION}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {isOffline && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                <WifiOff className="h-3 w-3" />
                Offline
              </span>
            )}
            {missingPricesCount > 0 && activeTab !== 'insumos' && (
              <button
                type="button"
                onClick={() => setActiveTab('insumos')}
                className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 transition hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-900/30 dark:text-amber-300"
              >
                {missingPricesCount} sin precio
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Banner de actualización disponible */}
      {showUpdateBanner && (
        <div className="mx-4 mt-3 flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-rosa-50/70 px-3.5 py-2.5 shadow-card dark:border-emerald-500/30 dark:from-emerald-950/60 dark:to-noche-card">
          <button
            type="button"
            onClick={() => setUpdateModalOpen(true)}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white">
              <ArrowUpCircle className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-extrabold text-tinta dark:text-gray-100">
                Nueva versión v{updateInfo.latestVersion} disponible
              </p>
              <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                Tocá aquí para actualizar la app
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Cerrar aviso de actualización"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-gray-400 hover:bg-white hover:text-gray-600 dark:hover:bg-noche-soft dark:hover:text-gray-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 px-4 pb-24 pt-4">
        {activeTab === 'pedidos' && (
          <PedidosTab
            pedidos={db.pedidos}
            recetas={db.recetas}
            insumos={db.insumos}
            ajustes={db.ajustes}
            onSavePedido={handleSavePedido}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onDeletePedido={handleDeletePedido}
            onGoToRecetas={() => setActiveTab('recetas')}
            showToast={showToast}
          />
        )}

        {activeTab === 'recetas' && (
          <RecetasTab
            recetas={db.recetas}
            insumos={db.insumos}
            ajustes={db.ajustes}
            onSaveReceta={handleSaveReceta}
            onDeleteReceta={handleDeleteReceta}
            showToast={showToast}
          />
        )}

        {activeTab === 'insumos' && (
          <InsumosTab
            insumos={db.insumos}
            recetas={db.recetas}
            onSaveInsumo={handleSaveInsumo}
            onDeleteInsumo={handleDeleteInsumo}
            showToast={showToast}
          />
        )}

        {activeTab === 'compras' && (
          <ComprasTab
            compras={db.compras}
            onSaveCompra={handleSaveCompra}
            onDeleteCompra={handleDeleteCompra}
            showToast={showToast}
          />
        )}

        {activeTab === 'ajustes' && (
          <AjustesTab
            db={db}
            onUpdateAjustes={handleUpdateAjustes}
            onImportDatabase={handleImportDatabase}
            onRestoreInitialCatalog={handleRestoreInitialCatalog}
            installPromptEvent={installPromptEvent}
            onInstallPWA={handleInstallPWA}
            updateInfo={updateInfo}
            checkingUpdate={checkingUpdate}
            onCheckUpdates={handleCheckUpdates}
            onOpenUpdateModal={() => setUpdateModalOpen(true)}
            showToast={showToast}
          />
        )}
      </main>

      {/* Fixed Bottom Tab Bar */}
      <nav
        aria-label="Navegación principal"
        className="safe-bottom fixed bottom-0 left-1/2 z-40 w-full max-w-[480px] -translate-x-1/2 border-t border-rose-100 bg-white/95 px-2 pt-1.5 backdrop-blur-md shadow-[0_-4px_20px_rgba(31,41,55,0.05)] dark:border-noche-border dark:bg-noche-card/95"
      >
        <div className="grid grid-cols-5 gap-1">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const showDot =
              (tab.id === 'insumos' && missingPricesCount > 0) ||
              (tab.id === 'pedidos' && pendingOrdersCount > 0) ||
              (tab.id === 'ajustes' && Boolean(updateInfo?.hasUpdate));

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex flex-col items-center justify-center rounded-2xl py-1.5 transition active:scale-95 ${
                  active
                    ? 'bg-rosa-100/80 text-rosa-600 dark:bg-rosa-500/20 dark:text-rosa-300'
                    : 'text-gray-400 hover:text-gray-600 dark:text-gray-400 dark:hover:text-gray-200'
                }`}
              >
                <div className="relative">
                  <Icon className={`h-5 w-5 ${active ? 'stroke-[2.4]' : 'stroke-[2]'}`} />
                  {showDot && (
                    <span
                      className={`absolute -right-1 -top-0.5 h-2 w-2 rounded-full ring-2 ring-white dark:ring-noche-card ${
                        tab.id === 'ajustes'
                          ? 'bg-emerald-500'
                          : tab.id === 'insumos'
                          ? 'bg-amber-400'
                          : 'bg-rosa-500'
                      }`}
                    />
                  )}
                </div>
                <span className={`mt-1 text-[10px] ${active ? 'font-extrabold' : 'font-semibold'}`}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <UpdateModal
        open={updateModalOpen}
        updateInfo={updateInfo}
        onClose={() => setUpdateModalOpen(false)}
        onSkipVersion={handleSkipUpdateVersion}
        showToast={showToast}
      />

      <Toast toast={toast} />
    </div>
  );
}
