import {
  Linking,
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { useState } from 'react';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useOnboarding } from '@/context/onboarding';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Point = { title: string; description: string };

const STEUERBERATER_URL = 'https://steuerberaterverzeichnis.berufs-org.de/';

const onboardingPoints: Point[] = [
  {
    title: 'Quitt sammelt und sortiert',
    description: 'Belege fotografieren, Betrag und Kategorie eintragen.',
  },
  {
    title: 'Quitt erinnert',
    description: 'Push-Erinnerungen rechtzeitig vor einer Frist.',
  },
  {
    title: 'Quitt berät nicht',
    description: 'Quitt prüft nicht, ob etwas absetzbar ist, und berechnet keine Erstattung.',
  },
];

export default function Onboarding() {
  const [accepted, setAccepted] = useState(false);
  const { accept } = useOnboarding();
  const insets = useSafeAreaInsets();

  const { fontScale } = useWindowDimensions();
  const isLargeText = fontScale > 1.3;
  const numberSize = 32 * Math.max(fontScale, 1);

  const handleStart = async () => {
    await accept();
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[
        styles.container,
        { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 16 },
      ]}
    >
      <View style={styles.header}>
        <Image
          source={require('@/assets/images/quitt-icon-vw.svg')}
          style={styles.logo}
          contentFit="contain"
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
        <Text style={styles.title} accessibilityRole="header">
          Bevor es losgeht
        </Text>
      </View>

      <View style={styles.points}>
        {onboardingPoints.map((point, index) => (
          <View
            key={point.title}
            style={styles.pointRow}
            accessible
            accessibilityLabel={`${index + 1}. ${point.title}. ${point.description}`}
          >
            <View style={[styles.pointHeader, isLargeText && styles.pointHeaderLarge]}>
              <View
                style={[
                  styles.pointNumber,
                  { width: numberSize, height: numberSize, borderRadius: numberSize / 2 },
                ]}
              >
                <Text style={styles.pointNumberText}>{index + 1}</Text>
              </View>
              <Text style={styles.pointTitle}>{point.title}</Text>
            </View>
            <Text
              style={[styles.pointDescription, { marginLeft: isLargeText ? 0 : numberSize + 14 }]}
            >
              {point.description}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.helpRow}>
        <Text style={styles.help}>Fragen zur Steuer?</Text>
        <Pressable
          style={styles.helpLinkBox}
          onPress={() => Linking.openURL(STEUERBERATER_URL)}
          accessibilityRole="link"
          accessibilityLabel="Steuerberatung"
          accessibilityHint="Öffnet den Browser"
        >
          <Text style={styles.helpLink}>Steuerberatung</Text>
        </Pressable>
      </View>

      <View style={styles.spacer} />

      <Pressable
        style={styles.checkboxRow}
        onPress={() => setAccepted(!accepted)}
        accessibilityRole="checkbox"
        accessibilityLabel="Ich habe verstanden: Quitt ist keine Steuerberatung."
        accessibilityState={{ checked: accepted }}
      >
        <Ionicons name={accepted ? 'checkbox' : 'square-outline'} size={26} color="#18181B" />
        <Text style={styles.checkboxLabel}>
          Ich habe verstanden: Quitt ist keine Steuerberatung.
        </Text>
      </Pressable>

      <Pressable
        style={[styles.button, !accepted && styles.buttonDisabled]}
        onPress={handleStart}
        disabled={!accepted}
        accessibilityRole="button"
        accessibilityState={{ disabled: !accepted }}
        accessibilityHint={accepted ? undefined : 'Bitte zuerst das Kästchen bestätigen'}
      >
        <Text style={[styles.buttonText, !accepted && styles.buttonTextDisabled]}>Los geht’s</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: 24,
    backgroundColor: '#FFFFFF',
    gap: 28,
  },
  header: {
    gap: 20,
  },
  logo: {
    width: 120,
    height: 120,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
    color: '#18181B',
  },
  points: {
    gap: 20,
  },
  pointRow: {
    gap: 4,
  },
  pointHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  pointNumber: {
    borderWidth: 1.5,
    borderColor: '#18181B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pointNumberText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#18181B',
  },
  pointTitle: {
    flexShrink: 1,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
    color: '#18181B',
  },
  pointHeaderLarge: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 8,
  },
  pointDescription: {
    fontSize: 14,
    lineHeight: 20,
    color: '#52525B',
  },
  help: {
    fontSize: 14,
    lineHeight: 20,
    color: '#52525B',
  },
  helpRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 6,
  },
  helpLinkBox: {
    minHeight: 44,
    justifyContent: 'center',
  },
  helpLink: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    color: '#18181B',
    textDecorationLine: 'underline',
  },
  spacer: {
    flexGrow: 1,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    minHeight: 44,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#18181B',
    backgroundColor: '#F4F4F5',
  },
  checkboxLabel: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
    color: '#18181B',
  },
  button: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#18181B',
    backgroundColor: '#18181B',
  },
  buttonDisabled: {
    borderColor: '#71717A',
    backgroundColor: '#F4F4F5',
  },
  buttonTextDisabled: {
    color: '#52525B',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
