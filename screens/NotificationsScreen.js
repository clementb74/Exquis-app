import { useEffect, useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, ActivityIndicator, RefreshControl, Alert
} from 'react-native';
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

const NOTIF_CONFIG = {
  your_turn: {
    emoji: '👆',
    label: 'C\'est ton tour !',
    color: '#f0a030',
    bg: '#2a1f0a',
    action: 'Enregistrer',
  },
  chain_completed: {
    emoji: '🎬',
    label: 'Séquence prête !',
    color: '#1D9E75',
    bg: '#0a2a1a',
    action: 'Voir la séquence',
  },
  new_participant: {
    emoji: '👋',
    label: 'Nouvelle chaîne',
    color: '#7F77DD',
    bg: '#1a1a2e',
    action: 'Voir',
  },
};

function NotifCard({ notif, onPress, onMarkRead }) {
  const config = NOTIF_CONFIG[notif.type] || {
    emoji: '🔔', label: notif.type, color: '#fff', bg: '#1a1a1a', action: 'Voir',
  };

  return (
    <TouchableOpacity
      style={[styles.card, notif.read && styles.cardRead]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      {/* Point non lu */}
      {!notif.read && <View style={[styles.unreadDot, { backgroundColor: config.color }]} />}

      {/* Icône */}
      <View style={[styles.notifIcon, { backgroundColor: config.bg }]}>
        <Text style={styles.notifEmoji}>{config.emoji}</Text>
      </View>

      {/* Contenu */}
      <View style={styles.notifContent}>
        <Text style={[styles.notifLabel, { color: config.color }]}>{config.label}</Text>
        <Text style={styles.notifAudio} numberOfLines={1}>{notif.audio_title}</Text>
        <Text style={styles.notifTime}>{timeAgo(notif.sent_at)}</Text>
      </View>

      {/* Action */}
      <TouchableOpacity
        style={[styles.actionBtn, { borderColor: config.color }]}
        onPress={onPress}
      >
        <Text style={[styles.actionText, { color: config.color }]}>{config.action}</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

export default function NotificationsScreen({ navigation }) {
  const [notifs, setNotifs]       = useState([]);
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function fetchNotifs() {
    try {
      const token = await AsyncStorage.getItem('access_token');
      const { data } = await axios.get(`${API_URL}/api/notifications`, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 8000,
      });
      setNotifs(data.notifications || []);
    } catch (err) {
      Alert.alert('Erreur', 'Impossible de charger les notifications.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => { fetchNotifs(); }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchNotifs();
  }, []);

  async function markRead(notifId) {
    try {
      const token = await AsyncStorage.getItem('access_token');
      await axios.patch(
        `${API_URL}/api/notifications/${notifId}/read`,
        {},
        { headers: { Authorization: `Bearer ${token}` }, timeout: 5000 }
      );
      setNotifs(prev => prev.map(n => n.id === notifId ? { ...n, read: true } : n));
    } catch {}
  }

  async function markAllRead() {
    try {
      const token = await AsyncStorage.getItem('access_token');
      await axios.patch(
        `${API_URL}/api/notifications/read-all`,
        {},
        { headers: { Authorization: `Bearer ${token}` }, timeout: 5000 }
      );
      setNotifs(prev => prev.map(n => ({ ...n, read: true })));
    } catch {
      Alert.alert('Erreur', 'Impossible de marquer comme lues.');
    }
  }

  async function handleNotifPress(notif) {
    if (!notif.read) await markRead(notif.id);

    if (notif.type === 'your_turn') {
      // Charger les détails de la chaîne pour naviguer vers Record
      try {
        const token = await AsyncStorage.getItem('access_token');
        const { data } = await axios.get(`${API_URL}/api/chains/${notif.chain_id}`, {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 8000,
        });
        const chain = data.chain;
        navigation.navigate('Record', {
          chainId: chain.id,
          audioTitle: chain.audio_title,
          segmentPosition: chain.current_segment,
          nbSegments: chain.nb_segments,
          segmentDuration: chain.segment_duration || 10,
        });
      } catch {
        Alert.alert('Erreur', 'Impossible de charger la chaîne.');
      }
    } else if (notif.type === 'chain_completed') {
      navigation.navigate('Revelation', { chainId: notif.chain_id });
    }
  }

  const unreadCount = notifs.filter(n => !n.read).length;

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#fff" /></View>;
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Notifications</Text>
          {unreadCount > 0 && (
            <Text style={styles.unreadLabel}>{unreadCount} non lue{unreadCount > 1 ? 's' : ''}</Text>
          )}
        </View>
        {unreadCount > 0 && (
          <TouchableOpacity style={styles.readAllBtn} onPress={markAllRead}>
            <Text style={styles.readAllText}>Tout lire</Text>
          </TouchableOpacity>
        )}
      </View>

      {notifs.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyEmoji}>🔔</Text>
          <Text style={styles.emptyTitle}>Aucune notification</Text>
          <Text style={styles.emptySub}>Tu seras notifié quand c'est ton tour de jouer !</Text>
        </View>
      ) : (
        <FlatList
          data={notifs}
          keyExtractor={n => n.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#fff" />}
          contentContainerStyle={{ paddingBottom: 32 }}
          renderItem={({ item }) => (
            <NotifCard
              notif={item}
              onPress={() => handleNotifPress(item)}
              onMarkRead={() => markRead(item.id)}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container:  { flex: 1, backgroundColor: '#0a0a0a' },
  center:     { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0a0a0a' },

  header:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end',
                paddingHorizontal: 20, paddingTop: 60, paddingBottom: 20 },
  title:      { fontSize: 24, fontWeight: '700', color: '#fff' },
  unreadLabel:{ fontSize: 12, color: '#f0a030', marginTop: 2 },
  readAllBtn: { backgroundColor: '#1a1a1a', borderRadius: 20,
                paddingHorizontal: 14, paddingVertical: 6 },
  readAllText:{ fontSize: 12, color: '#666' },

  card:       { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1a1a1a',
                borderRadius: 14, marginHorizontal: 16, marginBottom: 8, padding: 14,
                position: 'relative' },
  cardRead:   { opacity: 0.5 },
  unreadDot:  { position: 'absolute', top: 14, left: 6,
                width: 6, height: 6, borderRadius: 3 },
  notifIcon:  { width: 44, height: 44, borderRadius: 10,
                justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  notifEmoji: { fontSize: 20 },
  notifContent:{ flex: 1 },
  notifLabel: { fontSize: 13, fontWeight: '600', marginBottom: 2 },
  notifAudio: { fontSize: 12, color: '#666', marginBottom: 2 },
  notifTime:  { fontSize: 11, color: '#333' },
  actionBtn:  { borderWidth: 0.5, borderRadius: 20,
                paddingHorizontal: 10, paddingVertical: 5, marginLeft: 8 },
  actionText: { fontSize: 11, fontWeight: '600' },

  empty:      { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 40 },
  emptyEmoji: { fontSize: 48, marginBottom: 16 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#fff', textAlign: 'center' },
  emptySub:   { fontSize: 14, color: '#555', textAlign: 'center', marginTop: 8, lineHeight: 20 },
});