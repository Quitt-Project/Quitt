import { Link } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { announce } from '@/utils/accessibility';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SESSION_EXPIRED_MESSAGE = 'Deine Sitzung ist abgelaufen. Bitte melde dich erneut an.';

// Backend messages are in English, the UI is in German
function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return 'E-Mail oder Passwort ist falsch.';
    }
    if (error.status === 0) {
      return 'Server nicht erreichbar. Bitte Verbindung prüfen.';
    }
  }
  return 'Etwas ist schiefgelaufen. Bitte versuche es erneut.';
}

export default function LoginScreen() {
  const { signIn, sessionExpired, clearSessionExpired } = useAuth();
  const insets = useSafeAreaInsets();
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (sessionExpired) {
      announce(SESSION_EXPIRED_MESSAGE);
    }
  }, [sessionExpired]);

  useEffect(() => clearSessionExpired, [clearSessionExpired]);

  const handleLogin = async () => {
    const trimmedEmail = email.trim();
    setEmailError(null);
    setPasswordError(null);
    setError(null);

    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      const message = 'Bitte gib eine gültige E-Mail-Adresse ein.';
      setEmailError(message);
      announce(message);
      return;
    }
    if (password.length === 0) {
      const message = 'Bitte gib dein Passwort ein.';
      setPasswordError(message);
      announce(message);
      return;
    }

    setIsSubmitting(true);
    try {
      await signIn(trimmedEmail, password);
    } catch (err) {
      const message = getErrorMessage(err);
      setError(message);
      announce(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 16 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title} accessibilityRole="header">
          Anmelden
        </Text>
        {sessionExpired && (
          <Text style={styles.notice} accessibilityRole="alert">
            {SESSION_EXPIRED_MESSAGE}
          </Text>
        )}

        <View style={styles.form}>
          <View style={styles.field}>
            <Text style={styles.label} accessibilityElementsHidden importantForAccessibility="no">
              E-Mail
            </Text>
            <TextInput
              style={styles.input}
              accessibilityLabel="E-Mail"
              accessibilityHint={emailError ?? undefined}
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                if (emailError) setEmailError(null);
              }}
              placeholder="name@beispiel.de"
              placeholderTextColor="#71717A"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
            {emailError && (
              <Text style={styles.error} accessibilityRole="alert">
                {emailError}
              </Text>
            )}
          </View>

          <View style={styles.field}>
            <Text style={styles.label} accessibilityElementsHidden importantForAccessibility="no">
              Passwort
            </Text>
            <TextInput
              ref={passwordRef}
              style={styles.input}
              accessibilityLabel="Passwort"
              accessibilityHint={passwordError ?? undefined}
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                if (passwordError) setPasswordError(null);
              }}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="password"
              textContentType="password"
              returnKeyType="done"
              onSubmitEditing={handleLogin}
            />
            {passwordError && (
              <Text style={styles.error} accessibilityRole="alert">
                {passwordError}
              </Text>
            )}
          </View>

          {error && (
            <Text style={styles.error} accessibilityRole="alert">
              {error}
            </Text>
          )}
        </View>

        <View style={styles.spacer} />

        <Pressable
          style={[styles.button, isSubmitting && styles.buttonDisabled]}
          onPress={handleLogin}
          disabled={isSubmitting}
          accessibilityRole="button"
          accessibilityLabel={isSubmitting ? 'Anmeldung läuft' : 'Anmelden'}
          accessibilityState={{ busy: isSubmitting }}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>Anmelden</Text>
          )}
        </Pressable>

        <View style={styles.switchRow}>
          <Text style={styles.switchText}>Noch kein Konto?</Text>
          <Link href="/register" asChild>
            <Pressable accessibilityRole="link" style={styles.switchLinkButton}>
              <Text style={styles.switchLink}>Registrieren</Text>
            </Pressable>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: 24,
    gap: 28,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
    color: '#18181B',
  },
  form: {
    gap: 16,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#18181B',
  },
  input: {
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1.5,
    borderColor: '#18181B',
    fontSize: 16,
    color: '#18181B',
  },
  error: {
    fontSize: 14,
    lineHeight: 20,
    color: '#B91C1C',
  },
  notice: {
    fontSize: 14,
    lineHeight: 20,
    color: '#18181B',
  },
  spacer: {
    flexGrow: 1,
  },
  button: {
    minHeight: 52,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#18181B',
  },
  buttonDisabled: {
    backgroundColor: '#A1A1AA',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  switchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  switchText: {
    textAlign: 'center',
    fontSize: 14,
    color: '#52525B',
  },
  switchLinkButton: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
  },
  switchLink: {
    fontSize: 14,
    fontWeight: '600',
    color: '#18181B',
  },
});
