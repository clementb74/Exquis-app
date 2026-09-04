import { useEffect, useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, ActivityIndicator, TextInput, Alert
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

const API_URL = 'http://192.168.1.24:3000';

const CATEGORY_LABELS = {
  cinema: { label: 'Cinéma', emoji: '🎬' },
  tv:     { label: 'TV / Médias', emoji: '📺' },
  music:  { label: 'Musique', emoji: '🎵' },
};

const TAG_COLORS = {
  humour:  { bg: '#2a1f3d', text: '#b39ddb' },
  emotion: { bg: '#1a2e1a', text: '#81c784' },
  action:  { bg: '#2e1a1a', text: '#ef9a9a' },
  culture: { bg: '#1a2535', text: '#64b5f6' },
  music:   { bg: '#2e1a2e', text: '#f48fb1' },
};

function AudioCard({ audio, onPress }) {
  const cat = CATEGORY_LABELS[audio.category] || { label: audio.category, emoji: '🎵' };
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.cardIcon}>
        <Text style={styles.cardEmoji}>{cat.emoji}</Text>
      </View>
      <View style={styles.cardInfo}>
        <Text style={styles.cardTitle} numberOfLines={1}>{audio.title}</Text>
        <Text style={styles.cardSource} numberOfLines={1}>{audio.source}</Text>
        <View style={styles.tagRow}>
          {audio.tags?.slice(0, 3).map(tag => {
            const colors = TAG_COLORS[tag] || { bg: '#222', text: '#888' };
            return (
              <View key={tag} style={[styles.tag, { backgroundColor: colors.bg }]}>
                <Text style={[styles.tagText, { color: colors.text }]}>{tag}</Text>
              </View>
            );
          })}
        </View>
      </View>
      <View style={styles.cardRight}>
        <View style={styles.segBadge}>
          <Text style={styles.segNum}>{audio.nb_segments}</Text>
          <Text style={styles.segLabel}>seg.</Text>
        </View>
        <Text style={styles.segDuration}>{audio.segment_duration}s</Text>
      </View>
    </TouchableOpacity>
  );
}

export default function CatalogueScreen({ navigation }) {
  const [audios, setAudios]     = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState('');
  const [activeCategory, setActiveCategory] = useState('all');

  useEffect(() => { fetchAudios(); }, []);
  useEffect(() => { applyFilters(); }, [search, activeCategory, audios]);

  async function fetchAudios() {
    try {
      const token = await AsyncStorage.getItem('access_token');
      const { data } = await axios.get(`${API_URL}/api/audios`, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 8000,
      });
      setAudios(data.audios || []);
    } catch (err) {
      Alert.alert('Erreur', 'Impossible de charger le catalogue.');
    } finally {
      setLoading(false);
    }
  }

  function applyFilters() {
    let result = [...audios];
    if (activeCategory !== 'all') result = result.filter(a => a.category === activeCategory);
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(a =>
        a.title.toLowerCase().includes(q) || a.source.toLowerCase().includes(q)
      );
    }
    setFiltered(result);
  }

  const categories = [
    { key: 'all',    label: 'Tous',    emoji: '✨' },
    { key: 'cinema', label: 'Cinéma',  emoji: '🎬' },
    { key: 'tv',     label: 'TV',      emoji: '📺' },
    { key: 'music',  label: 'Musique', emoji: '🎵' },
  ];

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#fff" /></View>;
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Choisir un audio</Text>
        <Text style={styles.subtitle}>Sélectionne l'extrait que tu veux jouer</Text>
      </View>

      <View style={styles.searchContainer}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher un titre, un film..."
          placeholderTextColor="#444"
          value={search}
          onChangeText={setSearch}
          autoCorrect={false}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Text style={styles.clearBtn}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.filterRow}>
        {categories.map(cat => (
          <TouchableOpacity
            key={cat.key}
            style={[styles.filterBtn, activeCategory === cat.key && styles.filterBtnActive]}
            onPress={() => setActiveCategory(cat.key)}
          >
            <Text style={styles.filterEmoji}>{cat.emoji}</Text>
            <Text style={[styles.filterLabel, activeCategory === cat.key && styles.filterLabelActive]}>
              {cat.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.counter}>{filtered.length} extrait{filtered.length > 1 ? 's' : ''}</Text>

      {filtered.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyEmoji}>🎵</Text>
          <Text style={styles.emptyText}>Aucun résultat pour "{search}"</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={a => a.id}
          contentContainerStyle={{ paddingBottom: 32 }}
          renderItem={({ item }) => (
            <AudioCard audio={item} onPress={() => navigation.navigate('SelectFriend', { audio: item })} />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container:  { flex: 1, backgroundColor: '#0a0a0a' },
  center:     { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0a0a0a' },
  header:     { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 16 },
  title:      { fontSize: 24, fontWeight: '700', color: '#fff' },
  subtitle:   { fontSize: 13, color: '#555', marginTop: 4 },
  searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1a1a1a',
                     borderRadius: 12, marginHorizontal: 16, marginBottom: 12,
                     paddingHorizontal: 12, paddingVertical: 10 },
  searchIcon:  { fontSize: 14, marginRight: 8 },
  searchInput: { flex: 1, fontSize: 14, color: '#fff' },
  clearBtn:    { fontSize: 14, color: '#555', paddingLeft: 8 },
  filterRow:   { flexDirection: 'row', paddingHorizontal: 16, gap: 8, marginBottom: 12 },
  filterBtn:   { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#1a1a1a',
                 borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  filterBtnActive: { backgroundColor: '#fff' },
  filterEmoji: { fontSize: 12 },
  filterLabel: { fontSize: 12, color: '#666' },
  filterLabelActive: { color: '#0a0a0a', fontWeight: '600' },
  counter:    { fontSize: 11, color: '#444', paddingHorizontal: 20, marginBottom: 8, letterSpacing: 0.5 },
  card:       { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1a1a1a',
                borderRadius: 14, marginHorizontal: 16, marginBottom: 8, padding: 14 },
  cardIcon:   { width: 44, height: 44, borderRadius: 10, backgroundColor: '#2a2a2a',
                justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  cardEmoji:  { fontSize: 20 },
  cardInfo:   { flex: 1 },
  cardTitle:  { fontSize: 14, fontWeight: '600', color: '#fff', marginBottom: 2 },
  cardSource: { fontSize: 12, color: '#555', marginBottom: 6 },
  tagRow:     { flexDirection: 'row', gap: 4 },
  tag:        { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 20 },
  tagText:    { fontSize: 10, fontWeight: '500' },
  cardRight:  { alignItems: 'center', marginLeft: 8 },
  segBadge:   { alignItems: 'center', backgroundColor: '#2a2a2a', borderRadius: 8,
                paddingHorizontal: 8, paddingVertical: 4 },
  segNum:     { fontSize: 16, fontWeight: '700', color: '#fff' },
  segLabel:   { fontSize: 9, color: '#555' },
  segDuration:{ fontSize: 10, color: '#444', marginTop: 4 },
  empty:      { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyEmoji: { fontSize: 40, marginBottom: 12 },
  emptyText:  { fontSize: 14, color: '#555' },
});