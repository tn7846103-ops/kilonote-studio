import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { StatusBar, Style } from '@capacitor/status-bar';

export function isNativeAndroid(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

function bufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

/**
 * Downloads a blob on web browsers, or writes it to cache and opens the
 * native Android Share / Save sheet when running inside the Capacitor APK.
 */
export async function downloadOrShareBlob(
  blob: Blob,
  filename: string,
  mimeType: string
): Promise<void> {
  if (isNativeAndroid()) {
    const buffer = await blob.arrayBuffer();
    const base64Data = bufferToBase64(buffer);
    const safeName = filename.replace(/[<>:"/\\|?*]+/g, '_').trim() || 'kilonote-export';

    await Filesystem.writeFile({
      path: safeName,
      data: base64Data,
      directory: Directory.Cache,
    });

    const { uri } = await Filesystem.getUri({
      directory: Directory.Cache,
      path: safeName,
    });

    await Share.share({
      title: safeName,
      url: uri,
      dialogTitle: `Lưu hoặc chia sẻ ${safeName}`,
    });
    return;
  }

  // Standard browser download fallback
  const typedBlob = blob.type ? blob : new Blob([blob], { type: mimeType });
  const url = URL.createObjectURL(typedBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function configureNativeStatusBar(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await StatusBar.setBackgroundColor({ color: '#0F766E' });
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setOverlaysWebView({ overlay: false });
  } catch {
    // ignore on unsupported environments
  }
}

export async function setNativeFullscreen(enabled: boolean): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    if (enabled) {
      await StatusBar.hide();
    } else {
      await StatusBar.show();
    }
  } catch {
    // ignore on unsupported environments
  }
}
