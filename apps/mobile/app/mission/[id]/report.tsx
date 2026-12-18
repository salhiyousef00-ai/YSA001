import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, useMicrophonePermissions, type CameraMode } from 'expo-camera';
import * as DocumentPicker from 'expo-document-picker';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Banner, Body, Button, Chip, Field, H2, Row, Screen } from '@/components/ui';
import { currentFix, importKind, ProofLocationError, toMediaPayload, type CapturedProof, type ImportedFile, type ReportItem } from '@/lib/proof';
import { uploadFile } from '@/lib/storage';
import { errorDetail, errorKey, supabase } from '@/lib/supabase';
import { colors, radius, space } from '@/theme';

/**
 * Rapport d'étape. Les preuves prises avec la caméra intégrée sont horodatées et géolocalisées au moment
 * de la prise, et vérifiées côté serveur (fraîcheur). Le prestataire peut aussi importer des photos, vidéos
 * ou PDF depuis son appareil : ils sont marqués « importés » (ni date de prise ni GPS garantis).
 */
export default function ReportCapture() {
  const { t } = useTranslation();
  const { id: missionId, milestone } = useLocalSearchParams<{ id: string; milestone: string }>();
  const [camPerm, requestCam] = useCameraPermissions();
  const [micPerm, requestMic] = useMicrophonePermissions();
  const [locPerm, requestLoc] = Location.useForegroundPermissions();
  const camera = useRef<CameraView>(null);
  const [mode, setMode] = useState<CameraMode>('picture');
  const [recording, setRecording] = useState(false);
  const [fix, setFix] = useState<Location.LocationObject | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [proofs, setProofs] = useState<ReportItem[]>([]);
  const [body, setBody] = useState('');
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Position rafraîchie en continu pendant la prise de vue
  useEffect(() => {
    if (!locPerm?.granted) return;
    let sub: Location.LocationSubscription | null = null;
    void (async () => {
      try { setFix(await currentFix()); } catch (e) { setGpsError(e instanceof ProofLocationError ? e.message : 'gps'); }
      sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, distanceInterval: 5 }, (l) => {
        if (!l.mocked) { setFix(l); setGpsError(null); }
      });
    })();
    return () => sub?.remove();
  }, [locPerm?.granted]);

  if (!camPerm || !locPerm) return <Screen><Body>{t('common.loading')}</Body></Screen>;
  const cameraReady = camPerm.granted && locPerm.granted;

  const stamp = (uri: string, kind: CapturedProof['kind'], mimeType: string): CapturedProof | null => {
    if (!fix) { setGpsError('gps'); return null; }
    return { uri, kind, mimeType, capturedAt: new Date().toISOString(),
      latitude: fix.coords.latitude, longitude: fix.coords.longitude, accuracy: fix.coords.accuracy ?? null };
  };

  const takePhoto = async () => {
    const pic = await camera.current?.takePictureAsync({ quality: 0.6, exif: false });
    if (!pic) return;
    const p = stamp(pic.uri, 'photo', 'image/jpeg');
    if (p) setProofs((xs) => [...xs, p]);
  };

  const toggleVideo = async () => {
    if (recording) { camera.current?.stopRecording(); return; }
    if (!micPerm?.granted) { const r = await requestMic(); if (!r.granted) return; }
    setRecording(true);
    const startFix = fix;
    try {
      const vid = await camera.current?.recordAsync({ maxDuration: 60 });
      if (vid && startFix) {
        setProofs((xs) => [...xs, { uri: vid.uri, kind: 'video', mimeType: 'video/mp4', capturedAt: new Date().toISOString(),
          latitude: startFix.coords.latitude, longitude: startFix.coords.longitude, accuracy: startFix.coords.accuracy ?? null }]);
      }
    } finally { setRecording(false); }
  };

  const addImports = (files: ImportedFile[], rejected: number) => {
    setError(rejected > 0 ? t('report.importUnsupported') : null);
    if (files.length) setProofs((xs) => [...xs, ...files]);
  };

  const importMedia = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], allowsMultipleSelection: true, quality: 0.7, exif: false });
    if (res.canceled) return;
    const files: ImportedFile[] = [];
    for (const a of res.assets) {
      const mimeType = a.mimeType ?? (a.type === 'video' ? 'video/mp4' : 'image/jpeg');
      const kind = importKind(mimeType);
      if (kind) files.push({ source: 'import', uri: a.uri, kind, mimeType, name: a.fileName ?? undefined });
    }
    addImports(files, res.assets.length - files.length);
  };

  const importDocument = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*', 'video/*'], multiple: true, copyToCacheDirectory: true });
    if (res.canceled) return;
    const files: ImportedFile[] = [];
    for (const a of res.assets) {
      const kind = importKind(a.mimeType);
      if (kind && a.mimeType && (a.size ?? 0) <= 100 * 1024 * 1024) files.push({ source: 'import', uri: a.uri, kind, mimeType: a.mimeType, name: a.name });
    }
    addImports(files, res.assets.length - files.length);
  };

  const submit = async () => {
    if (proofs.length === 0) { setError(t('report.needMedia')); return; }
    setError(null); setProgress({ done: 0, total: proofs.length });
    let step = 'upload';
    try {
      const media = [];
      for (const [i, p] of proofs.entries()) {
        step = `upload ${i + 1}/${proofs.length} (${p.kind})`;
        const path = await uploadFile('reports', `${missionId}/${milestone}`, p.uri, p.mimeType);
        media.push(toMediaPayload(p, path));
        setProgress({ done: i + 1, total: proofs.length });
      }
      step = 'submit_report';
      const { error: e } = await supabase.rpc('submit_report', { p_milestone: milestone, p_body: body.trim(), p_media: media });
      if (e) throw e;
      router.back();
    } catch (e) {
      const key = errorKey(e);
      const text = t(`errors.${key}` as never, { defaultValue: t('errors.unknown') });
      // Détail technique affiché pour les erreurs non reconnues (aide au diagnostic)
      setError(key === 'unknown' || text === t('errors.unknown') ? `${text}\n[${step}] ${errorDetail(e)}` : text);
    } finally { setProgress(null); }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: t('report.title') }} />
      <Banner tone="primary" icon="shield-checkmark">{t('report.cameraOnly')}</Banner>
      {!cameraReady ? (
        <>
          <Banner tone="warning" icon="camera">{!camPerm.granted ? t('report.permissionCamera') : t('report.permissionLocation')}</Banner>
          <Button title={t('report.grant')} onPress={async () => { await requestCam(); await requestLoc(); }} />
        </>
      ) : (<>
      <View style={styles.cameraWrap}>
        <CameraView ref={camera} style={StyleSheet.absoluteFill} mode={mode} facing="back" videoQuality="720p" />
        <View style={styles.gps}>
          <Ionicons name="location" size={14} color="#fff" />
          <Text style={styles.gpsText}>
            {fix ? t('report.gpsOk', { accuracy: Math.round(fix.coords.accuracy ?? 0) }) : gpsError ? t('report.gpsMissing') : t('report.gpsPending')}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button" accessibilityLabel={mode === 'picture' ? t('report.photo') : recording ? t('report.stop') : t('report.record')}
          onPress={() => void (mode === 'picture' ? takePhoto() : toggleVideo())} disabled={!fix}
          style={[styles.shutter, !fix && { opacity: 0.4 }, mode === 'video' && { backgroundColor: recording ? colors.danger : '#fff' }]}>
          {mode === 'video' && recording ? <View style={styles.stopSquare} /> : null}
        </Pressable>
      </View>
      <Row>
        <Chip label={t('report.photo')} selected={mode === 'picture'} onPress={() => !recording && setMode('picture')} />
        <Chip label={t('report.video')} selected={mode === 'video'} onPress={() => !recording && setMode('video')} />
      </Row>
      </>)}
      <H2>{t('report.importTitle')}</H2>
      <Body muted small>{t('report.importHint')}</Body>
      <Row>
        <Button variant="secondary" icon="images-outline" title={t('report.importMedia')} onPress={() => void importMedia()} disabled={recording} />
        <Button variant="secondary" icon="document-attach-outline" title={t('report.importFile')} onPress={() => void importDocument()} disabled={recording} />
      </Row>
      <H2>{t('report.media', { count: proofs.length })}</H2>
      <Row>
        {proofs.map((p, i) => (
          <Pressable key={p.uri} accessibilityLabel={t('common.delete')} onPress={() => setProofs((xs) => xs.filter((_, j) => j !== i))}>
            {p.kind === 'photo'
              ? <Image source={{ uri: p.uri }} style={styles.thumb} />
              : <View style={[styles.thumb, styles.videoThumb]}>
                  <Ionicons name={p.kind === 'video' ? 'videocam' : 'document-text'} size={28} color={colors.primary} />
                </View>}
            {p.source === 'import' ? <Text style={styles.importBadge}>{t('report.imported')}</Text> : null}
          </Pressable>
        ))}
      </Row>
      <Field label={t('report.body')} value={body} onChangeText={setBody} multiline placeholder={t('report.bodyPlaceholder')} maxLength={10000} />
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Button title={progress ? t('report.uploading', progress) : t('report.submit')} onPress={submit}
        loading={!!progress} disabled={proofs.length === 0 || body.trim().length === 0 || recording} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  cameraWrap: { height: 380, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#000', justifyContent: 'flex-end', alignItems: 'center' },
  gps: { position: 'absolute', top: space.sm, start: space.sm, flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: space.sm, paddingVertical: 4, borderRadius: radius.pill },
  gpsText: { color: '#fff', fontSize: 12 },
  shutter: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#fff', borderWidth: 4, borderColor: 'rgba(255,255,255,0.5)',
    marginBottom: space.lg, alignItems: 'center', justifyContent: 'center' },
  stopSquare: { width: 24, height: 24, backgroundColor: '#fff', borderRadius: 4 },
  thumb: { width: 80, height: 80, borderRadius: radius.sm },
  importBadge: { position: 'absolute', bottom: 4, start: 4, backgroundColor: 'rgba(0,0,0,0.6)', color: '#fff', fontSize: 10,
    paddingHorizontal: 4, borderRadius: 4, overflow: 'hidden' },
  videoThumb: { backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});
