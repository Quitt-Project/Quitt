import { Link } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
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

// Same limits as backend/app/schemas/user.py
const NAME_MIN = 2;
const NAME_MAX = 50;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 409) {
      return 'Diese E-Mail ist bereits registriert.';
    }
    if (error.status === 422) {
      return 'Bitte überprüfe die Eingaben.';
    }
    if (error.status === 0) {
      return 'Server nicht erreichbar. Bitte Verbindung prüfen.';
    }
  }
  return 'Etwas ist schiefgelaufen. Bitte versuche es erneut.';
}

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const insets = useSafeAreaInsets();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const handleRegister = async () => {
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    setNameError(null);
    setEmailError(null);
    setPasswordError(null);
    setError(null);

    if (trimmedName.length < NAME_MIN || trimmedName.length > NAME_MAX) {
      const message = `Der Name muss ${NAME_MIN} bis ${NAME_MAX} Zeichen lang sein.`;
      setNameError(message);
      announce(message);
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      const message = 'Bitte gib eine gültige E-Mail-Adresse ein.';
      setEmailError(message);
      announce(message);
      return;
    }
    if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
      const message = `Das Passwort muss ${PASSWORD_MIN} bis ${PASSWORD_MAX} Zeichen lang sein.`;
      setPasswordError(message);
      announce(message);
      return;
    }

    setIsSubmitting(true);

    try {
      await signUp(trimmedName, trimmedEmail, password);
      // No navigation here: _layout.tsx switches to the tabs when user is set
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
          Konto erstellen
        </Text>

        <View style={styles.form}>
          <View style={styles.field}>
            <Text style={styles.label} accessibilityElementsHidden importantForAccessibility="no">
              Name
            </Text>
            <TextInput
              style={styles.input}
              accessibilityLabel="Name"
              accessibilityHint={nameError ?? undefined}
              value={name}
              onChangeText={(value) => {
                setName(value);
                if (nameError) setNameError(null);
              }}
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => emailRef.current?.focus()}
            />
            {nameError && (
              <Text style={styles.error} accessibilityRole="alert">
                {nameError}
              </Text>
            )}
          </View>

          <View style={styles.field}>
            <Text style={styles.label} accessibilityElementsHidden importantForAccessibility="no">
              E-Mail
            </Text>
            <TextInput
              ref={emailRef}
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
            <View style={styles.labelRow}>
              <Text style={styles.label} accessibilityElementsHidden importantForAccessibility="no">
                Passwort
              </Text>
              <Text style={styles.hint} accessibilityElementsHidden importantForAccessibility="no">
                {PASSWORD_MIN} bis {PASSWORD_MAX} Zeichen
              </Text>
            </View>
            <TextInput
              ref={passwordRef}
              style={styles.input}
              accessibilityLabel="Passwort"
              accessibilityHint={passwordError ?? `${PASSWORD_MIN} bis ${PASSWORD_MAX} Zeichen`}
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                if (passwordError) setPasswordError(null);
              }}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="done"
              onSubmitEditing={handleRegister}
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
          onPress={handleRegister}
          disabled={isSubmitting}
          accessibilityRole="button"
          accessibilityLabel={isSubmitting ? 'Registrierung läuft' : 'Registrieren'}
          accessibilityState={{ disabled: isSubmitting, busy: isSubmitting }}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>Registrieren</Text>
          )}
        </Pressable>

        <View style={styles.switchRow}>
          <Text style={styles.switchText}>Schon ein Konto?</Text>
          <Link href="/login" asChild>
            <Pressable accessibilityRole="link" style={styles.switchLinkButton}>
              <Text style={styles.switchLink}>Anmelden</Text>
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
  labelRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: 8,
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
  hint: {
    fontSize: 13,
    color: '#52525B',
  },
  error: {
    fontSize: 14,
    lineHeight: 20,
    color: '#B91C1C',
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
