import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { PlatformPressable } from 'expo-router/react-navigation';
import GermanLabelTabBar from '@/components/GermanLabelTabBar';

export default function TabLayout() {
  return (
    <Tabs
      tabBar={(props) => <GermanLabelTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#18181B',
        tabBarInactiveTintColor: '#52525B',
        tabBarItemStyle: { minHeight: 44 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Start',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home-outline" size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="receipts"
        options={{
          title: 'Belege',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="document-text-outline" size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="scan-button"
        options={{
          // The title is only used for the VoiceOver label; the tab shows no text.
          title: 'Beleg erfassen',
          tabBarLabel: '',
          tabBarButton: (props) => (
            <PlatformPressable
              {...props}
              accessibilityRole="button"
              accessibilityHint="Öffnet Beleg erfassen mit Foto und Formular"
            />
          ),
          tabBarIcon: () => (
            <View style={styles.scanButton}>
              <Ionicons name="camera-outline" size={28} color="#FFFFFF" />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="deadlines"
        options={{
          title: 'Fristen',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="calendar-outline" size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profil',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" size={size} color={color as string} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  scanButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#18181B',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
