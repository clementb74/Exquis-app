import { useEffect, useState, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ActivityIndicator, Alert, ScrollView, Share
} from 'react-native';
import { Video, ResizeMode } from 'expo-av';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

const API_URL = 'http://192.168.1.24:3000';

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)  return 'à l\'instant';
  if (m < 60) return `il y a ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `il y a ${h}h`;
  return `il y a ${Math.floor(h / 24)}j`;
}

export default function RevelationScreen({ route, navigation }) {
  const { chainId } = route.params;
  const videoRef = useRef(null);

  const [chain, setChain]         = useState(null);
  const [loading, setLoading]     = useState(true);
  const [playing, setPlaying]     = useState(false);
  const [currentSeg, setCurrentSeg] = useState(null); // segment individuel en lecture

  useEffect(() => {
    fetchChain();
  }, []);

  async function fetchChain() {
    try {
      const token = await AsyncStorage.getItem('access_token');
      const { data } = await axios.get(`${API_URL}/api/chains/${chainId}`, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 8000,
      });
      setChain(data.chain);
    } catch (err) {
      Alert.alert('Erreur', 'Impossible de charger la séquence.');
    } finally {
      setLoading(false);
    }
  }

  async function shareChain() {
    try {
      await Share.share({
        message: `🎬 Regarde notre cadavre exquis "${chain.audio_title}" sur Exquis !`,
        url: chain.final_video_url || '',
      });
    } catch {}
  }

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#fff" /></View>;
  }

  if (!chain) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Séquence introuvable</Text>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backLink}>← Retour</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isAssembling = chain.status === 'completed' && !chain.final_video_url;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>← Retour</Text>
        </TouchableOpacity>
        <View style={styles.revealBadge}>
          <Text style={styles.revealBadgeText}>🎬 RÉVÉLATION</Text>
        </View>
      </View>

      {/* Titre */}
      <View style={styles.titleSection}>
        <Text style={styles.title}>{chain.audio_title}</Text>
        <Text style={styles.subtitle}>{chain.audio_source}</Text>
        <Text style={styles.meta}>
          {chain.participants?.length} participants · {timeAgo(chain.completed_at || chain.created_at)}
        </Text>
      </View>

      {/* Vidéo finale ou état assemblage */}
      {isAssembling ? (
        <View style={styles.assemblingBox}>
          <ActivityIndicator color="#7F77DD" size="large" />
          <Text style={styles.assemblingTitle}>Assemblage en cours...</Text>
          <Text style={styles.assemblingText}>
            La séquence finale est en cours de montage.{'\n'}
            Reviens dans quelques instants !
          </Text>
          <TouchableOpacity style={styles.refreshBtn} onPress={fetchChain}>
            <Text style={styles.refreshBtnText}>🔄 Actualiser</Text>
          </TouchableOpacity>
        </View>
      ) : chain.final_video_url ? (
        <View style={styles.videoSection}>
          <Video
            ref={videoRef}
            source={{ uri: chain.final_video_url }}
            style={styles.video}
            resizeMode={ResizeMode.CONTAIN}
            useNativeControls
            shouldPlay={false}
            onPlaybackStatusUpdate={status => setPlaying(status.isPlaying)}
          />
          <TouchableOpacity style={styles.shareBtn} onPress={shareChain}>
            <Text style={styles.shareBtnText}>Partager 📤</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Segments individuels */}
      <View style={styles.segmentsSection}>
        <Text style={styles.segmentsTitle}>Les segments</Text>
        <Text style={styles.segmentsSub}>Découvrez ce que chacun a enregistré</Text>

        {chain.segments?.map((seg, i) => {
          const participant = chain.participants?.find(p => p.id === seg.user_id);
          const isPlaying = currentSeg === seg.id;

          return (
            <View key={seg.id} style={styles.segCard}>
              <View style={styles.segHeader}>
                <View style={styles.segNum}>
                  <Text style={styles.segNumText}>{i + 1}</Text>
                </View>
                <View style={styles.segAvatar}>
                  <Text style={styles.segAvatarText}>
                    {participant?.username?.[0]?.toUpperCase() || '?'}
                  </Text>
                </View>
                <View style={styles.segInfo}>
                  <Text style={styles.segUsername}>{participant?.username || 'Inconnu'}</Text>
                  <Text style={styles.segDuration}>
                    {Math.round((seg.duration_ms || 0) / 1000)}s
                  </Text>
                </View>
                <TouchableOpacity
                  style={[styles.playBtn, isPlaying && styles.playBtnActive]}
                  onPress={() => setCurrentSeg(isPlaying ? null : seg.id)}
                >
                  <Text style={styles.playBtnText}>{isPlaying ? '⏸' : '▶'}</Text>
                </TouchableOpacity>
              </View>

              {isPlaying && seg.video_url && (
                <Video
                  source={{ uri: seg.video_url }}
                  style={styles.segVideo}
                  resizeMode={ResizeMode.CONTAIN}
                  useNativeControls
                  shouldPlay
                />
              )}
            </View>
          );
        })}
      </View>

      {/* Participants */}
      <View style={styles.participantsSection}>
        <Text style={styles.participantsTitle}>Participants</Text>
        <View style={styles.participantsRow}>
          {chain.participants?.map(p => (
            <View key={p.id} style={styles.participantChip}>
              <View style={styles.chipAvatar}>
                <Text style={styles.chipAvatarText}>{p.username[0].toUpperCase()}</Text>
              </View>
              <Text style={styles.chipName}>{p.username}</Text>
            </View>
          ))}
        </View>
      </View>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:  { flex: 1, backgroundColor: '#0a0a0a' },
  content:    { paddingBottom: 60 },
  center:     { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0a0a0a' },
  errorText:  { color: '#fff', fontSize: 16, marginBottom: 12 },
  backLink:   { color: '#555', fontSize: 14 },

  header:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
                paddingHorizontal: 20, paddingTop: 60, paddingBottom: 16 },
  backBtn:    { padding: 4 },
  backText:   { fontSize: 14, color: '#555' },
  revealBadge:{ backgroundColor: '#1a1a2e', borderRadius: 20,
                paddingHorizontal: 12, paddingVertical: 5 },
  revealBadgeText: { fontSize: 11, fontWeight: '700', color: '#7F77DD', letterSpacing: 1 },

  titleSection: { paddingHorizontal: 20, paddingBottom: 20 },
  title:      { fontSize: 26, fontWeight: '700', color: '#fff', marginBottom: 4 },
  subtitle:   { fontSize: 14, color: '#555', marginBottom: 6 },
  meta:       { fontSize: 12, color: '#333' },

  assemblingBox: { margin: 16, backgroundColor: '#1a1a2e', borderRadius: 16,
                   padding: 32, alignItems: 'center' },
  assemblingTitle: { fontSize: 18, fontWeight: '600', color: '#fff', marginTop: 16, marginBottom: 8 },
  assemblingText:  { fontSize: 13, color: '#555', textAlign: 'center', lineHeight: 20 },
  refreshBtn:  { marginTop: 20, backgroundColor: '#2a2a3e', borderRadius: 12,
                 paddingHorizontal: 20, paddingVertical: 10 },
  refreshBtnText: { color: '#7F77DD', fontSize: 14, fontWeight: '600' },

  videoSection: { marginHorizontal: 16, marginBottom: 24 },
  video:      { width: '100%', height: 280, borderRadius: 14, backgroundColor: '#111',
                overflow: 'hidden' },
  shareBtn:   { backgroundColor: '#fff', borderRadius: 12, padding: 14,
                alignItems: 'center', marginTop: 12 },
  shareBtnText: { fontSize: 15, fontWeight: '700', color: '#0a0a0a' },

  segmentsSection: { paddingHorizontal: 16, marginBottom: 24 },
  segmentsTitle: { fontSize: 17, fontWeight: '600', color: '#fff', marginBottom: 4 },
  segmentsSub:   { fontSize: 12, color: '#444', marginBottom: 12 },

  segCard:    { backgroundColor: '#1a1a1a', borderRadius: 12, marginBottom: 8, overflow: 'hidden' },
  segHeader:  { flexDirection: 'row', alignItems: 'center', padding: 12 },
  segNum:     { width: 24, height: 24, borderRadius: 12, backgroundColor: '#2a2a2a',
                justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  segNumText: { fontSize: 11, color: '#555', fontWeight: '700' },
  segAvatar:  { width: 32, height: 32, borderRadius: 16, backgroundColor: '#333',
                justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  segAvatarText: { fontSize: 13, fontWeight: '700', color: '#fff' },
  segInfo:    { flex: 1 },
  segUsername:{ fontSize: 13, fontWeight: '600', color: '#fff' },
  segDuration:{ fontSize: 11, color: '#444', marginTop: 1 },
  playBtn:    { width: 36, height: 36, borderRadius: 18, backgroundColor: '#2a2a2a',
                justifyContent: 'center', alignItems: 'center' },
  playBtnActive: { backgroundColor: '#7F77DD' },
  playBtnText:{ fontSize: 14 },
  segVideo:   { width: '100%', height: 200, backgroundColor: '#111' },

  participantsSection: { paddingHorizontal: 16 },
  participantsTitle: { fontSize: 17, fontWeight: '600', color: '#fff', marginBottom: 12 },
  participantsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  participantChip: { flexDirection: 'row', alignItems: 'center', gap: 8,
                     backgroundColor: '#1a1a1a', borderRadius: 20,
                     paddingHorizontal: 12, paddingVertical: 6 },
  chipAvatar: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#333',
                justifyContent: 'center', alignItems: 'center' },
  chipAvatarText: { fontSize: 10, fontWeight: '700', color: '#fff' },
  chipName:   { fontSize: 13, color: '#fff' },
});