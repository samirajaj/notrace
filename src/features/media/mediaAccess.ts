import { PermissionsAndroid } from 'react-native';
import type { MediaState } from '../../native/NativeMedia';

function libraryFor(kind: string) {
  if (['gif', 'sticker'].includes(kind)) return 'photo';
  return kind === 'voice' ? 'audio' : kind;
}

export function permissionsFor(
  types: string[],
  sdk: number,
): Array<Parameters<typeof PermissionsAndroid.request>[0]> {
  const p = PermissionsAndroid.PERMISSIONS;
  if (sdk < 29) return [];
  const libraries = types.map(libraryFor);
  const image = libraries.includes('photo');
  const video = libraries.includes('video');
  const audio = libraries.includes('audio');
  if (!image && !video && !audio) return [];
  if (sdk < 33) return [p.READ_EXTERNAL_STORAGE];
  return [
    ...(image ? [p.READ_MEDIA_IMAGES] : []),
    ...(video ? [p.READ_MEDIA_VIDEO] : []),
    ...(audio ? [p.READ_MEDIA_AUDIO] : []),
    ...(sdk >= 34 && (image || video)
      ? [p.READ_MEDIA_VISUAL_USER_SELECTED]
      : []),
  ];
}

export function mediaAccess(state: MediaState) {
  const folders = new Set(
    state.folders.filter(folder => folder.available).map(folder => folder.pkg),
  );
  let missing = false;
  let partial = false;
  let available = false;
  for (const { pkg, kind } of state.rules) {
    const library = libraryFor(kind);
    if (folders.has(pkg) || state.access.includes(library)) available = true;
    else if (
      (library === 'photo' || library === 'video') &&
      state.access.includes('partial')
    ) {
      partial = true;
      available = true;
    } else missing = true;
  }
  return { available, missing, partial };
}
