import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform,
  ActivityIndicator, Alert
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

// ⚠️ Remplace par l'IP locale de ton PC (visible dans le terminal expo : exp://192.168.1.24:8081)
const API_URL = 'http://192.168.1.24:3000'; // ← déjà correcte si c'est bien ton IP

export default function LoginScreen({ navigation }) {
  const [mode, setMode]         = useState('login');    // 'login' | 'register'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading]   = useState(false);

  async function handleSubmit() {
    if (!username.trim() || !password.trim()) {
      return Alert.alert('Champs manquants', 'Remplis le nom d\'utilisateur et le mot de passe.');
    }
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const { data } = await axios.post(`${API_URL}${endpoint}`, { username, password }, {
        timeout: 10000,
});

      // Sauvegarder le token
      await AsyncStorage.setItem('access_token', data.access);
      await AsyncStorage.setItem('refresh_token', data.refresh);
      await AsyncStorage.setItem('user', JSON.stringify(data.user));

      navigation.replace('Main');
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Erreur inconnue';
        Alert.alert('Erreur', `${msg}\n\nCode: ${err.code || 'none'}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Logo / Titre */}
      <View style={styles.header}>
        <Text style={styles.emoji}>🎬</Text>
        <Text style={styles.title}>Exquis</Text>
        <Text style={styles.subtitle}>Le cadavre exquis en vidéo</Text>
      </View>

      {/* Formulaire */}
      <View style={styles.form}>
        <Text style={styles.formTitle}>
          {mode === 'login' ? 'Connexion' : 'Créer un compte'}
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Nom d'utilisateur"
          placeholderTextColor="#999"
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          autoCorrect={false}
        />

        <TextInput
          style={styles.input}
          placeholder="Mot de passe"
          placeholderTextColor="#999"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        <TouchableOpacity
          style={[styles.btn, loading && styles.btnDisabled]}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.btnText}>
                {mode === 'login' ? 'Se connecter' : 'Créer le compte'}
              </Text>
          }
        </TouchableOpacity>

        {/* Basculer login / register */}
        <TouchableOpacity
          style={styles.switchBtn}
          onPress={() => setMode(mode === 'login' ? 'register' : 'login')}
        >
          <Text style={styles.switchText}>
            {mode === 'login'
              ? 'Pas encore de compte ? Inscription'
              : 'Déjà un compte ? Connexion'}
          </Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 48,
  },
  emoji: {
    fontSize: 56,
    marginBottom: 12,
  },
  title: {
    fontSize: 36,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: -1,
  },
  subtitle: {
    fontSize: 15,
    color: '#666',
    marginTop: 6,
  },
  form: {
    backgroundColor: '#1a1a1a',
    borderRadius: 20,
    padding: 24,
  },
  formTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 20,
  },
  input: {
    backgroundColor: '#2a2a2a',
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    color: '#fff',
    marginBottom: 12,
  },
  btn: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 4,
  },
  btnDisabled: {
    opacity: 0.5,
  },
  btnText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0a0a0a',
  },
  switchBtn: {
    alignItems: 'center',
    marginTop: 16,
  },
  switchText: {
    color: '#666',
    fontSize: 14,
  },
});