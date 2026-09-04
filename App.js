import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { Text } from 'react-native';

// Écrans
import HomeScreen from './screens/HomeScreen';
import CatalogueScreen from './screens/CatalogueScreen';
import RecordScreen from './screens/RecordScreen';
import NotificationsScreen from './screens/NotificationsScreen';
import ProfileScreen from './screens/ProfileScreen';
import LoginScreen from './screens/LoginScreen';
import SelectFriendScreen from './screens/SelectFriendScreen';
import PassOrCompleteScreen from './screens/PassOrCompleteScreen';
import RevelationScreen from './screens/RevelationScreen';


const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();

function MainTabs() {
  return (
    <Tab.Navigator screenOptions={{ headerShown: false }}>
      <Tab.Screen name="Home" component={HomeScreen}
        options={{ tabBarLabel: 'Mes chaînes', tabBarIcon: () => <Text>🏠</Text> }} />
      <Tab.Screen name="Catalogue" component={CatalogueScreen}
        options={{ tabBarLabel: 'Créer', tabBarIcon: () => <Text>➕</Text> }} />
      <Tab.Screen name="Notifications" component={NotificationsScreen}
        options={{ tabBarLabel: 'Notifs', tabBarIcon: () => <Text>🔔</Text> }} />
      <Tab.Screen name="Profile" component={ProfileScreen}
        options={{ tabBarLabel: 'Profil', tabBarIcon: () => <Text>👤</Text> }} />
    </Tab.Navigator>
  );
}

export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Main" component={MainTabs} />
        <Stack.Screen name="Record" component={RecordScreen} />
        <Stack.Screen name="SelectFriend" component={SelectFriendScreen} />
        <Stack.Screen name="PassOrComplete" component={PassOrCompleteScreen} />
        <Stack.Screen name="Revelation" component={RevelationScreen} />

      </Stack.Navigator>
    </NavigationContainer>
  );
}