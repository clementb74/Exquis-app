import { useEffect, useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, ActivityIndicator, TextInput, Alert
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

const API_URL = 'http://192.168.1.24:3000';

function FriendCard({ user, onPress }) {
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{user.username[0].toUpperCase()}</Text>
      </View>
      <Text style={styles.username}>{user.username}</Text>
      <View style={styles.passBtn}>
        <Text style={styles.passBtnText}>Passer →</Text>
      </View>
    </TouchableOpacity>
  );
}

export default function PassOrCompleteScreen({ route, navigation }) {
  const { chainId, audioTitle, segmentPosition, nbSegments } = route.params;

  const [search, setSearch]     = useState('');
  const [results, setResults]   = useState([]);
  const [loading, setLoading]   = useState(false);
  const [sending, setSending]   = useState(false);
  const isLastSegment = segmentPosition >= nbSegments;

  useEffect(() => {
    const timer = setTimeout(() => {
      if (search.trim().length >= 2) searchUsers();
      else setResults([]);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  async function searchUsers() {
    setLoading(true);
    try {
      const token = await AsyncStorage.getItem('access_token');
      const { data } = await axios.get(`${API_URL}/api/users/search?q=${search}`, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 8000,
      });
      setResults(data.users || []);
    } catch {
      Alert.alert('Erreur', 'Impossible de rechercher des utilisateurs.');
    } finally {
      setLoading(false);
    }
  }

  async function passToFriend(friend) {
    setSending(true);
    try {
      const token = await AsyncStorage.getItem('access_token');
      await axios.post(
        `${API_URL}/api/chains/${chainId}/pass`,
        { next_user_id: friend.id },
        { headers: { Authorization: `Bearer ${token}` }, timeout: 8000 }
      );
      Alert.alert(
        'Main passée ! 👋',
        `${friend.username} va recevoir la notification pour jouer son segment.`,
        [{ text: 'OK', onPress: () => navigation.navigate('Main') }]
      );
    } catch (err) {
      Alert.alert('Erreur', err.response?.data?.error || 'Impossible de passer la main.');
    } finally {
      setSending(false);
    }
  }

  async function completeChain() {
    console.log('COMPLETE chainId:', chainId);
    setSending(true);
    try {
      const token = await AsyncStorage.getItem('access_token');
      await axios.post(
        `${API_URL}/api/chains/${chainId}/complete`,
        {},
        { headers: { Authorization: `Bearer ${token}` }, timeout: 15000 }
      );
      Alert.alert(
        '🎬 Séquence en cours d\'assemblage !',
        'Tous les participants vont recevoir la séquence finale une fois prête.',
        [{ text: 'Super !', onPress: () => navigation.navigate('Main') }]
      );
    } catch (err) {
      Alert.alert('Erreur', err.response?.data?.error || 'Impossible de terminer la chaîne.');
    } finally {
      setSending(false);
    }
  }

  function confirmPass(friend) {
    Alert.alert(
      `Passer à ${friend.username} ?`,
      `Segment ${segmentPosition + 1}/${nbSegments} pour "${audioTitle}"`,
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Passer 👋', onPress: () => passToFriend(friend) },
      ]
    );
  }

  function confirmComplete() {
    Alert.alert(
      'Terminer la chaîne ?',
      'La séquence finale sera assemblée et envoyée à tous les participants.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Terminer 🎬', onPress: completeChain },
      ]
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Segment enregistré ✓</Text>
        <Text style={styles.subtitle}>"{audioTitle}"</Text>
        <View style={styles.progressRow}>
          {Array.from({ length: nbSegments }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.progressSeg,
                i < segmentPosition && styles.progressDone,
              ]}
            />
          ))}
        </View>
        <Text style={styles.progressLabel}>
          {segmentPosition}/{nbSegments} segments enregistrés
        </Text>
      </View>

      {isLastSegment ? (
        <View style={styles.completeSection}>
          <Text style={styles.completeEmoji}>🎬</Text>
          <Text style={styles.completeTitle}>C'est le dernier segment !</Text>
          <Text style={styles.completeSub}>
            Tu peux terminer la chaîne pour assembler la séquence finale.
          </Text>
          <TouchableOpacity
            style={[styles.completeBtn, sending && styles.btnDisabled]}
            onPress={confirmComplete}
            disabled={sending}
          >
            {sending
              ? <ActivityIndicator color="#0a0a0a" />
              : <Text style={styles.completeBtnText}>Terminer et assembler 🎬</Text>
            }
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <View style={styles.passSection}>
            <Text style={styles.sectionTitle}>👇 Passer la main à...</Text>
            <Text style={styles.sectionSub}>
              L'ami recevra une notification et enregistrera le segment suivant à l'aveugle.
            </Text>
          </View>

          <View style={styles.searchContainer}>
            <Text style={styles.searchIcon}>🔍</Text>
            <TextInput
              style={styles.searchInput}
              placeholder="Rechercher un ami..."
              placeholderTextColor="#444"
              value={search}
              onChangeText={setSearch}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => { setSearch(''); setResults([]); }}>
                <Text style={styles.clearBtn}>✕</Text>
              </TouchableOpacity>
            )}
          </View>

          {search.length < 2 && (
            <Text style={styles.hint}>Tape au moins 2 caractères</Text>
          )}

          {loading && <ActivityIndicator color="#fff" style={{ marginTop: 16 }} />}

          <FlatList
            data={results}
            keyExtractor={u => u.id}
            contentContainerStyle={{ paddingBottom: 16 }}
            renderItem={({ item }) => (
              <FriendCard
                user={item}
                onPress={() => !sending && confirmPass(item)}
              />
            )}
          />

          <TouchableOpacity
            style={[styles.stopBtn, sending && styles.btnDisabled]}
            onPress={confirmComplete}
            disabled={sending}
          >
            <Text style={styles.stopBtnText}>Terminer la chaîne ici</Text>
            <Text style={styles.stopBtnSub}>Tous les participants recevront la séquence</Text>
          </TouchableOpacity>
        </>
      )}

      {sending && (
        <View style={styles.overlay}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.overlayText}>En cours...</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: '#0a0a0a' },
  header:      { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 20,
                 borderBottomWidth: 0.5, borderBottomColor: '#1a1a1a' },
  title:       { fontSize: 22, fontWeight: '700', color: '#fff', marginBottom: 4 },
  subtitle:    { fontSize: 14, color: '#555', marginBottom: 16 },
  progressRow: { flexDirection: 'row', gap: 6, marginBottom: 6 },
  progressSeg: { flex: 1, height: 6, borderRadius: 3, backgroundColor: '#2a2a2a' },
  progressDone:{ backgroundColor: '#1D9E75' },
  progressLabel:{ fontSize: 12, color: '#555' },
  completeSection: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  completeEmoji:   { fontSize: 56, marginBottom: 16 },
  completeTitle:   { fontSize: 20, fontWeight: '700', color: '#fff', textAlign: 'center', marginBottom: 8 },
  completeSub:     { fontSize: 14, color: '#555', textAlign: 'center', marginBottom: 32, lineHeight: 20 },
  completeBtn:     { backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 28, paddingVertical: 14 },
  completeBtnText: { fontSize: 16, fontWeight: '700', color: '#0a0a0a' },
  passSection: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8 },
  sectionTitle:{ fontSize: 16, fontWeight: '600', color: '#fff', marginBottom: 4 },
  sectionSub:  { fontSize: 13, color: '#444', lineHeight: 18 },
  searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1a1a1a',
                     borderRadius: 12, marginHorizontal: 16, marginTop: 12, marginBottom: 8,
                     paddingHorizontal: 12, paddingVertical: 10 },
  searchIcon:  { fontSize: 14, marginRight: 8 },
  searchInput: { flex: 1, fontSize: 14, color: '#fff' },
  clearBtn:    { fontSize: 14, color: '#555', paddingLeft: 8 },
  hint:        { fontSize: 12, color: '#333', textAlign: 'center', marginTop: 8 },
  card:        { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1a1a1a',
                 borderRadius: 14, marginHorizontal: 16, marginBottom: 8, padding: 14 },
  avatar:      { width: 40, height: 40, borderRadius: 20, backgroundColor: '#2a2a2a',
                 justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  avatarText:  { fontSize: 16, fontWeight: '700', color: '#fff' },
  username:    { flex: 1, fontSize: 15, fontWeight: '500', color: '#fff' },
  passBtn:     { backgroundColor: '#1D9E75', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6 },
  passBtnText: { fontSize: 12, fontWeight: '600', color: '#fff' },
  stopBtn:     { marginHorizontal: 16, marginBottom: 32, padding: 16,
                 borderRadius: 14, borderWidth: 0.5, borderColor: '#2a2a2a', alignItems: 'center' },
  stopBtnText: { fontSize: 14, color: '#555', fontWeight: '500' },
  stopBtnSub:  { fontSize: 11, color: '#333', marginTop: 3 },
  btnDisabled: { opacity: 0.5 },
  overlay:     { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.8)',
                 justifyContent: 'center', alignItems: 'center' },
  overlayText: { color: '#fff', fontSize: 14, marginTop: 12 },
});