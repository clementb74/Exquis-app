import { useEffect, useState, useCallback } from 'react';
import {
    View, Text, FlatList, TouchableOpacity,
    StyleSheet, ActivityIndicator, RefreshControl, Alert
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

const API_URL = 'http://192.168.1.24:3000';

// ── Helpers ───────────────────────────────────────────────────────
function timeAgo(dateStr) {
    const diff = Date.now() - new Date(dateStr).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'à l\'instant';
    if (m < 60) return `il y a ${m} min`;
    const h = Math.floor(m / 60);
    if (h < 24) return `il y a ${h}h`;
    return `il y a ${Math.floor(h / 24)}j`;
}

function statusLabel(chain) {
    if (chain.is_my_turn) return { label: 'À ton tour', style: 'waiting' };
    if (chain.status === 'in_progress') return { label: `${chain.current_segment}/${chain.nb_segments} segments`, style: 'inprogress' };
    return { label: 'Voir la séquence', style: 'done' };
}

// ── Composant carte chaîne ────────────────────────────────────────
function ChainCard({ chain, onPress }) {
    const { label, style } = statusLabel(chain);
    return (
        <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.7}>
            <View style={styles.cardTop}>
                <Text style={styles.cardTitle} numberOfLines={1}>{chain.audio_title}</Text>
                <Text style={styles.cardSource} numberOfLines={1}>{chain.audio_source}</Text>
            </View>

            {/* Participants */}
            <View style={styles.avatarRow}>
                {chain.participants?.slice(0, 5).map((p, i) => (
                    <View key={p.user_id} style={[styles.avatar, { marginLeft: i > 0 ? -8 : 0 }]}>
                        <Text style={styles.avatarText}>{p.username[0].toUpperCase()}</Text>
                    </View>
                ))}
                <Text style={styles.cardMeta}>  {timeAgo(chain.created_at)}</Text>
            </View>

            {/* Barre de progression */}
            <View style={styles.progressBar}>
                {Array.from({ length: chain.nb_segments }).map((_, i) => (
                    <View
                        key={i}
                        style={[
                            styles.progressSeg,
                            i < chain.current_segment - 1 && styles.progressDone,
                            i === chain.current_segment - 1 && chain.status === 'in_progress' && styles.progressCurrent,
                        ]}
                    />
                ))}
            </View>

            <View style={styles.badgeRow}>
                <View style={[styles.badge, styles[`badge_${style}`]]}>
                    <Text style={[styles.badgeText, styles[`badgeText_${style}`]]}>{label}</Text>
                </View>
            </View>
        </TouchableOpacity>
    );
}

// ── Écran principal ───────────────────────────────────────────────
export default function HomeScreen({ navigation }) {
    const [chains, setChains] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [username, setUsername] = useState('');

    async function fetchChains() {
        try {
            const token = await AsyncStorage.getItem('access_token');
            const user = JSON.parse(await AsyncStorage.getItem('user') || '{}');
            setUsername(user.username || '');

            const { data } = await axios.get(`${API_URL}/api/chains`, {
                headers: { Authorization: `Bearer ${token}` },
                timeout: 8000,
            });
            setChains(data.chains || []);
        } catch (err) {
            if (err.response?.status === 401) {
                await AsyncStorage.clear();
                navigation.replace('Login');
            } else {
                Alert.alert('Erreur', 'Impossible de charger les chaînes.');
            }
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }

    useEffect(() => { fetchChains(); }, []);

    const onRefresh = useCallback(() => {
        setRefreshing(true);
        fetchChains();
    }, []);

    // Séparer les chaînes par statut
    const myTurn = chains.filter(c => c.is_my_turn);
    const inProgress = chains.filter(c => !c.is_my_turn && c.status === 'in_progress');
    const completed = chains.filter(c => c.status === 'completed');

    const sections = [
        { key: 'myturn', title: 'À TON TOUR', data: myTurn, emoji: '👆' },
        { key: 'inprogress', title: 'EN COURS', data: inProgress, emoji: '⏳' },
        { key: 'completed', title: 'TERMINÉES', data: completed, emoji: '🎬' },
    ].filter(s => s.data.length > 0);

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color="#fff" />
            </View>
        );
    }

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <View>
                    <Text style={styles.greeting}>Bonjour {username} 👋</Text>
                    <Text style={styles.headerSub}>
                        {myTurn.length > 0
                            ? `${myTurn.length} chaîne${myTurn.length > 1 ? 's' : ''} t'attend${myTurn.length > 1 ? 'ent' : ''} !`
                            : 'Aucune action en attente'}
                    </Text>
                </View>
                <TouchableOpacity
                    style={styles.newBtn}
                    onPress={() => navigation.navigate('Catalogue')}
                >
                    <Text style={styles.newBtnText}>＋</Text>
                </TouchableOpacity>
            </View>

            {/* Liste */}
            {chains.length === 0 ? (
                <View style={styles.empty}>
                    <Text style={styles.emptyEmoji}>🎬</Text>
                    <Text style={styles.emptyTitle}>Aucune chaîne pour l'instant</Text>
                    <Text style={styles.emptySub}>Lance la première en appuyant sur ＋</Text>
                    <TouchableOpacity
                        style={styles.emptyBtn}
                        onPress={() => navigation.navigate('Catalogue')}
                    >
                        <Text style={styles.emptyBtnText}>Créer une chaîne</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <FlatList
                    data={sections}
                    keyExtractor={s => s.key}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#fff" />}
                    contentContainerStyle={{ paddingBottom: 32 }}
                    renderItem={({ item: section }) => (
                        <View>
                            <View style={styles.sectionHeader}>
                                <Text style={styles.sectionEmoji}>{section.emoji}</Text>
                                <Text style={styles.sectionTitle}>{section.title}</Text>
                                <Text style={styles.sectionCount}>{section.data.length}</Text>
                            </View>
                            {section.data.map(chain => (
                                <ChainCard
                                    key={chain.id}
                                    chain={chain}
                                    onPress={() => {
                                        if (chain.is_my_turn) {
                                            navigation.navigate('Record', {
                                                chainId: chain.id,
                                                audioTitle: chain.audio_title,
                                                segmentPosition: chain.current_segment,
                                                nbSegments: chain.nb_segments,
                                                segmentDuration: chain.segment_duration || 10,
                                                audioUrl: chain.audio_url,  // ← ajoute cette ligne
                                            });
                                        } else if (chain.status === 'completed') {
                                            navigation.navigate('Revelation', { chainId: chain.id });
                                        }
                                    }}
                                />
                            ))}
                        </View>
                    )}
                />
            )}
        </View>
    );
}

// ── Styles ────────────────────────────────────────────────────────
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0a0a0a' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0a0a0a' },

    header: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        paddingHorizontal: 20, paddingTop: 60, paddingBottom: 20
    },
    greeting: { fontSize: 22, fontWeight: '700', color: '#fff' },
    headerSub: { fontSize: 13, color: '#666', marginTop: 2 },
    newBtn: {
        width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff',
        justifyContent: 'center', alignItems: 'center'
    },
    newBtnText: { fontSize: 22, color: '#0a0a0a', lineHeight: 26 },

    sectionHeader: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
        paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8
    },
    sectionEmoji: { fontSize: 14 },
    sectionTitle: { fontSize: 11, fontWeight: '600', color: '#555', letterSpacing: 1, flex: 1 },
    sectionCount: {
        fontSize: 11, color: '#444', backgroundColor: '#1a1a1a',
        paddingHorizontal: 8, paddingVertical: 2, borderRadius: 20
    },

    card: {
        backgroundColor: '#1a1a1a', borderRadius: 16, marginHorizontal: 16,
        marginBottom: 10, padding: 16
    },
    cardTop: { marginBottom: 10 },
    cardTitle: { fontSize: 15, fontWeight: '600', color: '#fff' },
    cardSource: { fontSize: 12, color: '#555', marginTop: 2 },

    avatarRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
    avatar: {
        width: 24, height: 24, borderRadius: 12, backgroundColor: '#333',
        justifyContent: 'center', alignItems: 'center',
        borderWidth: 1.5, borderColor: '#0a0a0a'
    },
    avatarText: { fontSize: 10, fontWeight: '700', color: '#fff' },
    cardMeta: { fontSize: 11, color: '#444', marginLeft: 6 },

    progressBar: { flexDirection: 'row', gap: 4, marginBottom: 10 },
    progressSeg: { flex: 1, height: 4, borderRadius: 2, backgroundColor: '#2a2a2a' },
    progressDone: { backgroundColor: '#1D9E75' },
    progressCurrent: { backgroundColor: '#7F77DD' },

    badgeRow: { flexDirection: 'row' },
    badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
    badge_waiting: { backgroundColor: '#3a2a0a' },
    badge_inprogress: { backgroundColor: '#1a2a3a' },
    badge_done: { backgroundColor: '#1a1a1a', borderWidth: 0.5, borderColor: '#333' },
    badgeText: { fontSize: 11, fontWeight: '500' },
    badgeText_waiting: { color: '#f0a030' },
    badgeText_inprogress: { color: '#4a9fd4' },
    badgeText_done: { color: '#555' },

    empty: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 40 },
    emptyEmoji: { fontSize: 56, marginBottom: 16 },
    emptyTitle: { fontSize: 18, fontWeight: '600', color: '#fff', textAlign: 'center' },
    emptySub: { fontSize: 14, color: '#555', textAlign: 'center', marginTop: 8, marginBottom: 24 },
    emptyBtn: { backgroundColor: '#fff', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 },
    emptyBtnText: { fontSize: 15, fontWeight: '600', color: '#0a0a0a' },
});