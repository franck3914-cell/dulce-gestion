import { Capacitor, registerPlugin } from '@capacitor/core';
import { APP_VERSION, DEFAULT_GITHUB_REPO } from '../config/appVersion';

const AppUpdaterNative = registerPlugin('AppUpdater');

export function isNativeAndroid() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function normalizeVersion(v = '') {
  return String(v).trim().replace(/^v/i, '');
}

/**
 * Compara dos versiones semánticas (ej. "1.2.0" vs "1.1.9").
 * Retorna > 0 si a > b, 0 si son iguales, < 0 si a < b.
 */
export function compareVersions(a, b) {
  const pa = normalizeVersion(a)
    .split('-')[0]
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const pb = normalizeVersion(b)
    .split('-')[0]
    .split('.')
    .map((n) => parseInt(n, 10) || 0);

  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i += 1) {
    const va = pa[i] || 0;
    const vb = pb[i] || 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export function isNewerVersion(latest, current = APP_VERSION) {
  return compareVersions(latest, current) > 0;
}

/**
 * Consulta la última release publicada en GitHub Releases.
 */
export async function checkForGitHubUpdate(repo = DEFAULT_GITHUB_REPO, currentVersion = APP_VERSION) {
  const cleanRepo = String(repo || DEFAULT_GITHUB_REPO).trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '');
  if (!cleanRepo || !cleanRepo.includes('/')) {
    throw new Error('El repositorio de GitHub debe tener el formato usuario/repositorio.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(`https://api.github.com/repos/${cleanRepo}/releases/latest`, {
      headers: {
        Accept: 'application/vnd.github+json'
      },
      cache: 'no-store',
      signal: controller.signal
    });

    if (response.status === 404) {
      return {
        hasUpdate: false,
        noReleasesYet: true,
        currentVersion: normalizeVersion(currentVersion),
        latestVersion: normalizeVersion(currentVersion),
        repo: cleanRepo
      };
    }

    if (!response.ok) {
      throw new Error(`No se pudo consultar GitHub (HTTP ${response.status}).`);
    }

    const release = await response.json();
    const latestVersion = normalizeVersion(release.tag_name || release.name || '');
    const apkAsset = (release.assets || []).find(
      (a) => typeof a.name === 'string' && a.name.toLowerCase().endsWith('.apk')
    );

    return {
      hasUpdate: Boolean(latestVersion) && isNewerVersion(latestVersion, currentVersion),
      noReleasesYet: false,
      currentVersion: normalizeVersion(currentVersion),
      latestVersion: latestVersion || normalizeVersion(currentVersion),
      title: release.name || `Versión ${latestVersion}`,
      notes: (release.body || '').trim(),
      publishedAt: release.published_at || null,
      releaseUrl: release.html_url || `https://github.com/${cleanRepo}/releases/latest`,
      apkUrl: apkAsset ? apkAsset.browser_download_url : null,
      apkName: apkAsset ? apkAsset.name : `DulceGestion-v${latestVersion}.apk`,
      apkSizeMB: apkAsset && apkAsset.size ? (apkAsset.size / (1024 * 1024)).toFixed(1) : null,
      repo: cleanRepo
    };
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Tiempo de espera agotado al conectar con GitHub.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Descarga e instala el APK nativamente en Android (con barra de progreso),
 * o abre el enlace de descarga en navegador web.
 */
export async function downloadAndInstallApk({ apkUrl, releaseUrl, apkName, onProgress }) {
  const targetUrl = apkUrl || releaseUrl;
  if (!targetUrl) {
    throw new Error('No se encontró un enlace de descarga para esta actualización.');
  }

  if (isNativeAndroid() && apkUrl) {
    let listener = null;
    try {
      if (typeof onProgress === 'function') {
        listener = await AppUpdaterNative.addListener('downloadProgress', (info) => {
          onProgress(info);
        });
      }
      await AppUpdaterNative.downloadAndInstall({
        url: apkUrl,
        fileName: apkName || 'DulceGestion-update.apk'
      });
      return { mode: 'native' };
    } finally {
      if (listener && typeof listener.remove === 'function') {
        await listener.remove();
      }
    }
  }

  // Fallback web o release sin APK directo
  if (isNativeAndroid()) {
    await AppUpdaterNative.openExternalUrl({ url: targetUrl });
  } else {
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
  }
  return { mode: 'external' };
}

/**
 * Exporta o comparte el respaldo JSON tanto en navegador como en Android APK.
 */
export async function exportJsonBackupFile(fileName, jsonString) {
  if (isNativeAndroid()) {
    await AppUpdaterNative.shareJsonBackup({ fileName, content: jsonString });
    return { mode: 'native-share' };
  }

  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return { mode: 'web-download' };
}

/**
 * Abre enlaces externos (como WhatsApp) de forma nativa en Android o en pestaña nueva en web.
 */
export async function openExternalUrl(url) {
  if (isNativeAndroid()) {
    try {
      await AppUpdaterNative.openExternalUrl({ url });
      return;
    } catch {
      // fallback
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
