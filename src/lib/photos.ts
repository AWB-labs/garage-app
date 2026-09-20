import { Directory, File, Paths } from 'expo-file-system';

import { newId } from './id';

/**
 * Where a photo lives, and what a row stores to find it again.
 *
 * Photos are copied into `<document>/photos`, which is inside the tree iOS
 * puts in the phone's iCloud backup (see the note at the top of
 * src/db/database.ts). That is what makes them come back with everything else
 * when somebody restores a new phone.
 *
 * What a row stores is the file's **name**, not its path. The absolute path
 * contains the app container's directory, and iOS mints a new one on every
 * reinstall and every restore, so a stored `file:///var/mobile/.../photos/x.jpg`
 * is a dead link the moment the app is installed again. Nothing crashes: every
 * receipt and every damage photo simply renders blank, which is the kind of
 * failure nobody notices until the photos actually matter. The name survives,
 * and `photoSource` rebuilds the path against wherever the app lives today.
 */

const PHOTOS = 'photos';

/** `<document>/photos`, created on first use. */
function photosDirectory(): Directory {
  const dir = new Directory(Paths.document, PHOTOS);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

export { photosDirectory };

/**
 * Copies a picked image into the app's photo directory and returns the name to
 * store on the row.
 *
 * Image-picker results live in caches the OS may clear at any time, so an
 * attachment that is not copied is an attachment that eventually disappears.
 */
export function persistPhoto(tempUri: string): string {
  try {
    const source = new File(tempUri);
    const ext = tempUri.split('.').pop()?.toLowerCase() ?? 'jpg';
    const target = new File(photosDirectory(), `${newId()}.${ext.length <= 5 ? ext : 'jpg'}`);
    source.copy(target);
    return target.name;
  } catch {
    // Keep the original reference rather than losing the attachment outright.
    // photoSource passes it through untouched, so it still renders until the
    // OS reclaims the cache.
    return tempUri;
  }
}

/** Writes a photo carried in a backup, under the name its rows already use. */
export function writePhoto(name: string, base64: string): void {
  const file = new File(photosDirectory(), name);
  if (file.exists) file.delete();
  file.create();
  file.write(base64, { encoding: 'base64' });
}

/** Reads one of this app's photos back as base64, or null if it is gone. */
export async function readPhoto(name: string): Promise<string | null> {
  try {
    const file = new File(photosDirectory(), name);
    if (!file.exists) return null;
    return await file.base64();
  } catch {
    return null;
  }
}

/**
 * The stored value for a photo this app owns, or null for anything else.
 *
 * Remote studio renders are stored as their URL when the download that would
 * have made them local failed, and they are not ours to back up or delete.
 */
export function photoName(stored: string): string | null {
  if (/^https?:\/\//i.test(stored)) return null;
  const name = stored.split(/[\\/]/).pop() ?? '';
  return name === '' ? null : name;
}

/**
 * Turns a stored value into a uri an `<Image>` can load.
 *
 * Three shapes reach this, and all three have to keep working:
 *
 *   `abc.jpg`                       what rows hold now
 *   `file:///.../photos/abc.jpg`    what rows written before this held
 *   `https://cdn.imagin.studio/...` a studio render whose download failed
 *
 * The legacy absolute form is rebuilt from its name, which is also what heals
 * a phone whose container path changed under it. An absolute path that is not
 * in the photos directory is left alone: it is somebody's cache uri from a
 * copy that failed, and pointing it at a photo we do not have would be worse
 * than leaving it to fade.
 */
export function photoSource(stored: string): string {
  if (/^https?:\/\//i.test(stored)) return stored;
  const looksAbsolute = stored.includes('/');
  if (looksAbsolute && !stored.includes(`/${PHOTOS}/`)) return stored;
  const name = photoName(stored);
  if (!name) return stored;
  return new File(photosDirectory(), name).uri;
}
