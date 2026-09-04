import { View, Text, TouchableOpacity, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function ProfileScreen({ navigation }) {
  async function logout() {
    await AsyncStorage.clear();
    navigation.replace('Login');
  }
  return (
    <View style={{ flex:1, justifyContent:'center', alignItems:'center', backgroundColor:'#0a0a0a', gap: 20 }}>
      <Text style={{ color:'#fff', fontSize: 18 }}>Profil</Text>
      <TouchableOpacity
        onPress={logout}
        style={{ backgroundColor:'#ff3b30', padding: 14, borderRadius: 12 }}
      >
        <Text style={{ color:'#fff', fontWeight:'600' }}>Se déconnecter</Text>
      </TouchableOpacity>
    </View>
  );
}