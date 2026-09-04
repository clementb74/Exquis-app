import { useEffect, useRef, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator
} from 'react-native';
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import { Audio } from 'expo-av';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

const API_URL = 'http://192.168.1.24:3000';

export default function RecordScreen({ route, navigation }) {
  const {
    chainId, audioTitle, segmentPosition,
    nbSegments, segmentDuration, audioUrl,
  } = route.params;

  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [micPermission,    requestMicPermission]    = useMicrophonePermissions();
  const [facing, setFacing]         = useState('front');
  const [recording, setRecording]   = useState(false);
  const [countdown, setCountdown]   = useState(null);
  const [elapsed, setElapsed]       = useState(0);
  const [videoUri, setVideoUri]     = useState(null);
  const [uploading, setUploading]   = useState(false);
  const [audioReady, setAudioReady] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);

  const cameraRef   = useRef(null);
  const timerRef    = useRef(null);
  const elapsedRef  = useRef(null);
  const soundRef    = useRef(null);

  // ── Charger le segment audio ───────────────────────────────────
  useEffect(() => {
    (async () => {
      if (!cameraPermission?.granted)  await requestCameraPermission();
      if (!micPermission?.granted)     await requestMicPermission();
      await loadAudio();
    })();
    return () => {
      clearInterval(timerRef.current);
      clearInterval(elapsedRef.current);
      if (soundRef.current) soundRef.current.unloadAsync();
    };
  }, []);

  async function loadAudio() {
    if (!audioUrl) return;
    try {
      // Construire l'URL du segment correspondant à la position
      // audioUrl = URL de l'audio complet, on remplace par le segment
      const segUrl = audioUrl.replace(
        /[^/]+\.mp3$/,
        `seg_${segmentPosition}.mp3`
      );
      // Adapter le chemin pour les segments (dossier juste-leblanc)
      const segmentUrl = audioUrl.includes('juste-leblanc')
        ? audioUrl.replace('diner-de-cons-juste-leblanc.mp3', `juste-leblanc/seg_${segmentPosition}.mp3`)
        : segUrl;

      const { sound } = await Audio.Sound.createAsync(
        { uri: segmentUrl },
        { shouldPlay: false, volume: 1.0 }
      );
      soundRef.current = sound;
      setAudioReady(true);
      console.log('Audio segment chargé:', segmentUrl);
    } catch (err) {
      console.warn('Audio non disponible:', err.message);
      setAudioReady(false);
    }
  }

  async function playAudioSegment() {
    if (!soundRef.current) return;
    try {
      await soundRef.current.setPositionAsync(0);
      await soundRef.current.playAsync();
      setAudioPlaying(true);
      soundRef.current.setOnPlaybackStatusUpdate(status => {
        if (status.didJustFinish) setAudioPlaying(false);
      });
    } catch (err) {
      console.warn('Erreur lecture audio:', err.message);
    }
  }

  async function stopAudio() {
    if (!soundRef.current) return;
    try {
      await soundRef.current.stopAsync();
      setAudioPlaying(false);
    } catch {}
  }

  // ── Enregistrement ─────────────────────────────────────────────
  async function startRecording() {
    if (!cameraRef.current) return;
    setVideoUri(null);

    // Compte à rebours 3..2..1
    for (let i = 3; i >= 1; i--) {
      setCountdown(i);
      await new Promise(r => setTimeout(r, 1000));
    }
    setCountdown(null);
    setRecording(true);
    setElapsed(0);

    // Jouer l'audio du segment au début de l'enregistrement
    await playAudioSegment();

    elapsedRef.current = setInterval(() => {
      setElapsed(e => {
        if (e + 1 >= segmentDuration) stopRecording();
        return e + 1;
      });
    }, 1000);

    timerRef.current = setTimeout(() => stopRecording(), segmentDuration * 1000);

    try {
      const video = await cameraRef.current.recordAsync({
        maxDuration: segmentDuration,
        quality: '720p',
        mute: true,
      });
      setVideoUri(video.uri);
    } catch (err) {
      console.error('Erreur enregistrement:', err);
      Alert.alert('Erreur', 'Impossible d\'enregistrer la vidéo.');
      setRecording(false);
    }
  }

  function stopRecording() {
    clearTimeout(timerRef.current);
    clearInterval(elapsedRef.current);
    stopAudio();
    if (cameraRef.current && recording) {
      cameraRef.current.stopRecording();
    }
    setRecording(false);
  }

  // ── Upload ─────────────────────────────────────────────────────
  async function uploadSegment() {
    if (!videoUri) return;
    setUploading(true);
    try {
      const token = await AsyncStorage.getItem('access_token');
      const formData = new FormData();
      formData.append('video', {
        uri: videoUri,
        type: 'video/mp4',
        name: 'segment.mp4',
      });
      formData.append('duration_ms', String(elapsed * 1000));

      const response = await fetch(
        `${API_URL}/api/chains/${chainId}/segments`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        }
      );

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Upload échoué');
      }

      navigation.replace('PassOrComplete', {
        chainId, audioTitle, segmentPosition, nbSegments,
      });
    } catch (err) {
      console.error('Erreur upload:', err.message);
      Alert.alert('Erreur', 'Impossible d\'envoyer la vidéo. Réessaie.');
    } finally {
      setUploading(false);
    }
  }

  // ── Permissions ────────────────────────────────────────────────
  if (!cameraPermission || !micPermission) {
    return <View style={styles.center}><ActivityIndicator color="#fff" /></View>;
  }

  if (!cameraPermission.granted || !micPermission.granted) {
    return (
      <View style={styles.center}>
        <Text style={styles.permText}>📷 Autorise l'accès à la caméra et au micro</Text>
        <TouchableOpacity style={styles.permBtn} onPress={async () => {
          await requestCameraPermission();
          await requestMicPermission();
        }}>
          <Text style={styles.permBtnText}>Autoriser</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const progress = elapsed / segmentDuration;

  return (
    <View style={styles.container}>
      <CameraView ref={cameraRef} style={styles.camera} facing={facing} mode="video">

        {/* Barre de progression */}
        <View style={styles.progressContainer}>
          <View style={[styles.progressBar, { width: `${progress * 100}%` }]} />
        </View>

        {/* Info segment */}
        <View style={styles.topOverlay}>
          <Text style={styles.segInfo}>Segment {segmentPosition}/{nbSegments}</Text>
          <Text style={styles.audioTitle} numberOfLines={1}>{audioTitle}</Text>

          {/* Badge audio */}
          {audioReady && !recording && !videoUri && countdown === null && (
            <TouchableOpacity style={styles.audioBadge} onPress={playAudioSegment}>
              <Text style={styles.audioBadgeText}>
                {audioPlaying ? '🔊 En écoute...' : '▶ Écouter ma réplique'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Compte à rebours */}
        {countdown !== null && (
          <View style={styles.countdownOverlay}>
            <Text style={styles.countdownText}>{countdown}</Text>
          </View>
        )}

        {/* Hint aveugle */}
        {!recording && !videoUri && countdown === null && (
          <View style={styles.blindHint}>
            <Text style={styles.blindIcon}>🔒</Text>
            <Text style={styles.blindText}>
              Tu ne vois pas ce qu'ont fait les autres.{'\n'}
              Écoute ta réplique puis joue-la !
            </Text>
          </View>
        )}

        {/* Timer */}
        {recording && (
          <View style={styles.timerBadge}>
            <View style={styles.recDot} />
            <Text style={styles.timerText}>{elapsed}s / {segmentDuration}s</Text>
          </View>
        )}

        {/* Audio en cours pendant enregistrement */}
        {recording && audioPlaying && (
          <View style={styles.playingBadge}>
            <Text style={styles.playingText}>🔊 Réplique en cours...</Text>
          </View>
        )}

        {/* Boutons bas */}
        <View style={styles.bottomControls}>
          {!recording && !videoUri && (
            <TouchableOpacity
              style={styles.flipBtn}
              onPress={() => setFacing(f => f === 'front' ? 'back' : 'front')}
            >
              <Text style={styles.flipText}>🔄</Text>
            </TouchableOpacity>
          )}

          {!videoUri ? (
            <TouchableOpacity
              style={[styles.recordBtn, recording && styles.recordBtnActive]}
              onPress={recording ? stopRecording : startRecording}
              disabled={countdown !== null}
            >
              <View style={[styles.recordInner, recording && styles.recordInnerActive]} />
            </TouchableOpacity>
          ) : (
            <View style={styles.postRecordRow}>
              <TouchableOpacity
                style={styles.retakeBtn}
                onPress={() => setVideoUri(null)}
                disabled={uploading}
              >
                <Text style={styles.retakeText}>↩ Recommencer</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.validateBtn, uploading && styles.validateBtnDisabled]}
                onPress={uploadSegment}
                disabled={uploading}
              >
                {uploading
                  ? <ActivityIndicator color="#0a0a0a" size="small" />
                  : <Text style={styles.validateText}>Envoyer ✓</Text>
                }
              </TouchableOpacity>
            </View>
          )}
        </View>
      </CameraView>
    </View>
  );
}

const styles = StyleSheet.create({
  container:  { flex: 1, backgroundColor: '#000' },
  camera:     { flex: 1 },
  center:     { flex: 1, backgroundColor: '#0a0a0a', justifyContent: 'center',
                alignItems: 'center', padding: 32 },
  permText:   { color: '#fff', fontSize: 16, textAlign: 'center', marginBottom: 20 },
  permBtn:    { backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12 },
  permBtnText:{ fontSize: 15, fontWeight: '600', color: '#0a0a0a' },

  progressContainer: { position: 'absolute', top: 0, left: 0, right: 0,
                        height: 3, backgroundColor: 'rgba(255,255,255,0.2)' },
  progressBar: { height: 3, backgroundColor: '#7F77DD' },

  topOverlay: { position: 'absolute', top: 60, left: 0, right: 0, alignItems: 'center', gap: 8 },
  segInfo:    { fontSize: 12, color: 'rgba(255,255,255,0.6)', letterSpacing: 1 },
  audioTitle: { fontSize: 16, fontWeight: '600', color: '#fff',
                paddingHorizontal: 32, textAlign: 'center' },
  audioBadge: { backgroundColor: 'rgba(127,119,221,0.8)', borderRadius: 20,
                paddingHorizontal: 16, paddingVertical: 7, marginTop: 4 },
  audioBadgeText: { color: '#fff', fontSize: 13, fontWeight: '600' },

  countdownOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'center',
                       alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.5)' },
  countdownText:    { fontSize: 96, fontWeight: '700', color: '#fff' },

  blindHint:  { position: 'absolute', bottom: 160, left: 24, right: 24,
                backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 12, padding: 14,
                flexDirection: 'row', alignItems: 'center', gap: 10 },
  blindIcon:  { fontSize: 18 },
  blindText:  { color: 'rgba(255,255,255,0.7)', fontSize: 13, flex: 1, lineHeight: 18 },

  timerBadge: { position: 'absolute', top: 120, alignSelf: 'center',
                flexDirection: 'row', alignItems: 'center', gap: 6,
                backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 20,
                paddingHorizontal: 12, paddingVertical: 5 },
  recDot:     { width: 8, height: 8, borderRadius: 4, backgroundColor: '#ff3b30' },
  timerText:  { color: '#fff', fontSize: 13, fontWeight: '600' },

  playingBadge: { position: 'absolute', top: 155, alignSelf: 'center',
                  backgroundColor: 'rgba(127,119,221,0.8)', borderRadius: 20,
                  paddingHorizontal: 14, paddingVertical: 5 },
  playingText:  { color: '#fff', fontSize: 12, fontWeight: '500' },

  bottomControls: { position: 'absolute', bottom: 50, left: 0, right: 0,
                    alignItems: 'center', justifyContent: 'center' },
  flipBtn:    { position: 'absolute', right: 40, bottom: 10, width: 44, height: 44,
                borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.2)',
                justifyContent: 'center', alignItems: 'center' },
  flipText:   { fontSize: 20 },
  recordBtn:  { width: 72, height: 72, borderRadius: 36, borderWidth: 3,
                borderColor: '#fff', justifyContent: 'center', alignItems: 'center' },
  recordBtnActive:  { borderColor: '#ff3b30' },
  recordInner:      { width: 54, height: 54, borderRadius: 27, backgroundColor: '#fff' },
  recordInnerActive:{ width: 28, height: 28, borderRadius: 6, backgroundColor: '#ff3b30' },
  postRecordRow:    { flexDirection: 'row', gap: 12, alignItems: 'center' },
  retakeBtn:  { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 24,
                paddingHorizontal: 20, paddingVertical: 12 },
  retakeText: { color: '#fff', fontSize: 14, fontWeight: '500' },
  validateBtn:{ backgroundColor: '#fff', borderRadius: 24, paddingHorizontal: 24,
                paddingVertical: 12, minWidth: 120, alignItems: 'center' },
  validateBtnDisabled: { opacity: 0.5 },
  validateText: { color: '#0a0a0a', fontSize: 14, fontWeight: '700' },
});