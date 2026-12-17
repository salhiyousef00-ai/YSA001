import * as Location from 'expo-location';

/** Preuve prise avec la caméra de l'app : horodatée et géolocalisée. */
export interface CapturedProof {
  source?: 'camera';
  uri: string;
  kind: 'photo' | 'video';
  mimeType: string;
  capturedAt: string;     // ISO, horloge de l'appareil au moment de la prise
  latitude: number;
  longitude: number;
  accuracy: number | null;
}

/** Fichier importé depuis l'appareil (galerie, PDF…) : ni date de prise ni GPS garantis. */
export interface ImportedFile {
  source: 'import';
  uri: string;
  kind: 'photo' | 'video' | 'document';
  mimeType: string;
  name?: string;
}

export type ReportItem = CapturedProof | ImportedFile;

/** Type de média déduit du type MIME d'un fichier importé (null si non accepté). */
export function importKind(mimeType: string | null | undefined): ImportedFile['kind'] | null {
  if (!mimeType) return null;
  if (mimeType === 'application/pdf') return 'document';
  if (['image/jpeg', 'image/png', 'image/webp', 'image/heic'].includes(mimeType)) return 'photo';
  if (['video/mp4', 'video/quicktime'].includes(mimeType)) return 'video';
  return null;
}

export class ProofLocationError extends Error {}

/** Position actuelle haute précision. Refuse les positions simulées (Android « mock location »). */
export async function currentFix(): Promise<Location.LocationObject> {
  const fix = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  if (fix.mocked) throw new ProofLocationError('mocked_location');
  return fix;
}

/** Charge utile attendue par la RPC submit_report. */
export function toMediaPayload(p: ReportItem, storagePath: string) {
  if (p.source === 'import') return { storage_path: storagePath, kind: p.kind, source: 'import' as const };
  return {
    storage_path: storagePath, kind: p.kind, captured_at: p.capturedAt,
    latitude: p.latitude, longitude: p.longitude, accuracy_m: p.accuracy,
  };
}
