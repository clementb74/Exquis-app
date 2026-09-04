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
      <View style={styles.sendBtn}>
        <Text style={styles.sendBtnText}>Envoyer →</Text>
      </View>
    </TouchableOpacity>
  );
}

export default function SelectFriendScreen({ route, navigation }) {
  const { audio } = route.params;
  const [search, setSearch]   = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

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
    } catch (err) {
      Alert.alert('Erreur', 'Impossible de rechercher des utilisateurs.');
    } finally {
      setLoading(false);
    }
  }

  async function createChain(friend) {
    setCreating(true);
    try {
      const token = await AsyncStorage.getItem('access_token');
      const { data } = await axios.post(
        `${API_URL}/api/chains`,
        { audio_id: audio.id, friend_id: friend.id },
        { headers: { Authorization: `Bearer ${token}` }, timeout: 8000 }
      );

      Alert.alert(
        'Chaîne créée ! 🎬',
        `La chaîne "${audio.title}" a été envoyée à ${friend.username}.`,
        [{ text: 'OK', onPress: () => navigation.navigate('Main') }]
      );
    } catch (err) {
      const msg = err.response?.data?.error || 'Impossible de créer la chaîne.';
      Alert.alert('Erreur', msg);
    } finally {
      setCreating(false);
    }
  }

  function confirmAndCreate(friend) {
    Alert.alert(
      'Envoyer à ' + friend.username + ' ?',
      `Audio : "${audio.title}"\n${audio.nb_segments} segments de ${audio.segment_duration}s`,
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Envoyer 🎬', onPress: () => createChain(friend) },
      ]
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>← Retour</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Choisir un ami</Text>
        <Text style={styles.subtitle}>À qui envoyer cette chaîne ?</Text>
      </View>

      {/* Récap audio sélectionné */}
      <View style={styles.audioRecap}>
        <Text style={styles.audioRecapEmoji}>
          {audio.category === 'cinema' ? '🎬' : audio.category === 'tv' ? '📺' : '🎵'}
        </Text>
        <View style={styles.audioRecapInfo}>
          <Text style={styles.audioRecapTitle} numberOfLines={1}>{audio.title}</Text>
          <Text style={styles.audioRecapSource} numberOfLines={1}>
            {audio.source} · {audio.nb_segments} segments
          </Text>
        </View>
      </View>

      {/* Recherche */}
      <View style={styles.searchContainer}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher par nom d'utilisateur..."
          placeholderTextColor="#444"
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => { setSearch(''); setResults([]); }}>
            <Text style={styles.clearBtn}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Hint */}
      {search.length < 2 && (
        <View style={styles.hint}>
          <Text style={styles.hintText}>Tape au moins 2 caractères pour chercher un ami</Text>
        </View>
      )}

      {/* Loader */}
      {loading && (
        <ActivityIndicator size="small" color="#fff" style={{ marginTop: 20 }} />
      )}

      {/* Résultats */}
      {!loading && results.length === 0 && search.length >= 2 && (
        <View style={styles.empty}>
          <Text style={styles.emptyEmoji}>👤</Text>
          <Text style={styles.emptyText}>Aucun utilisateur trouvé pour "{search}"</Text>
        </View>
      )}

      <FlatList
        data={results}
        keyExtractor={u => u.id}
        contentContainerStyle={{ paddingBottom: 32 }}
        renderItem={({ item }) => (
          <FriendCard
            user={item}
            onPress={() => !creating && confirmAndCreate(item)}
          />
        )}
      />

      {creating && (
        <View style={styles.creatingOverlay}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.creatingText}>Création de la chaîne...</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container:  { flex: 1, backgroundColor: '#0a0a0a' },

  header:     { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 16 },
  backBtn:    { marginBottom: 12 },
  backText:   { fontSize: 14, color: '#555' },
  title:      { fontSize: 24, fontWeight: '700', color: '#fff' },
  subtitle:   { fontSize: 13, color: '#555', marginTop: 4 },

  audioRecap: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1a1a1a',
                borderRadius: 12, marginHorizontal: 16, marginBottom: 16, padding: 12 },
  audioRecapEmoji: { fontSize: 24, marginRight: 12 },
  audioRecapInfo:  { flex: 1 },
  audioRecapTitle: { fontSize: 14, fontWeight: '600', color: '#fff' },
  audioRecapSource:{ fontSize: 12, color: '#555', marginTop: 2 },

  searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1a1a1a',
                     borderRadius: 12, marginHorizontal: 16, marginBottom: 12,
                     paddingHorizontal: 12, paddingVertical: 10 },
  searchIcon:  { fontSize: 14, marginRight: 8 },
  searchInput: { flex: 1, fontSize: 14, color: '#fff' },
  clearBtn:    { fontSize: 14, color: '#555', paddingLeft: 8 },

  hint:       { alignItems: 'center', paddingTop: 40 },
  hintText:   { fontSize: 13, color: '#333' },

  card:       { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1a1a1a',
                borderRadius: 14, marginHorizontal: 16, marginBottom: 8, padding: 14 },
  avatar:     { width: 40, height: 40, borderRadius: 20, backgroundColor: '#2a2a2a',
                justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  avatarText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  username:   { flex: 1, fontSize: 15, fontWeight: '500', color: '#fff' },
  sendBtn:    { backgroundColor: '#fff', borderRadius: 20,
                paddingHorizontal: 14, paddingVertical: 6 },
  sendBtnText:{ fontSize: 12, fontWeight: '600', color: '#0a0a0a' },

  empty:      { alignItems: 'center', paddingTop: 40 },
  emptyEmoji: { fontSize: 32, marginBottom: 8 },
  emptyText:  { fontSize: 13, color: '#444' },

  creatingOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.8)',
                     justifyContent: 'center', alignItems: 'center' },
  creatingText:    { color: '#fff', fontSize: 14, marginTop: 12 },
});