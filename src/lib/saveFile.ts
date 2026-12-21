/**
 * Saving a file the app made (your data, a Word file, a calendar file).
 *
 * In a browser this is an ordinary download. Inside the iPhone and Android apps a browser download does nothing,
 * so the file is written to the app's cache and handed to the phone's share sheet, which offers "Save to Files",
 * Mail, Drive and so on. Older app builds without the file plugin fall back to the browser download.
 */
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/** True in the iPhone and Android apps (where printing and downloads work differently). */
export const inApp = () => Capacitor.isNativePlatform();

const toBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ''));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

export async function saveFile(blob: Blob, name: string): Promise<void> {
  if (inApp() && Capacitor.isPluginAvailable('Filesystem') && Capacitor.isPluginAvailable('Share')) {
    const path = name.replace(/[\\/:*?"<>|]+/g, '-');
    const { uri } = await Filesystem.writeFile({ path, data: await toBase64(blob), directory: Directory.Cache });
    try {
      await Share.share({ title: name, files: [uri], dialogTitle: 'Save or send' });
    } catch (e) {
      // closing the share sheet isn't an error
      if (!(e instanceof Error && /cancel|abort/i.test(`${e.name} ${e.message}`))) throw e;
    }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}
