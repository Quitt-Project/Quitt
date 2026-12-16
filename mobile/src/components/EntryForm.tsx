import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { type ComponentRef, useRef, useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  InputAccessoryView,
  Keyboard,
} from 'react-native';

export const MAX_FONT_SCALE = 2;
const KEYBOARD_ACCESSORY_ID = 'entry-form-keyboard-accessory';
const NOTE_ACCESSORY_ID = 'entry-form-note-accessory';

export type EntryFormData = {
  amount: number; // in Cent
  entry_date: string; // 'YYYY-MM-DD'
  category: string;
  note: string | null;
};

type Props = {
  onSubmit: (data: EntryFormData) => void;
  saving?: boolean;
  /** The entry is already saved; only failed attachments are retried. */
  locked?: boolean;
};

export const CATEGORIES = [
  { key: 'work_equipment', label: 'Arbeitsmittel' },
  { key: 'literature', label: 'Fachliteratur' },
  { key: 'training', label: 'Fortbildung' },
  { key: 'trips', label: 'Fahrten' },
  { key: 'other', label: 'Sonstiges' },
  { key: 'uncategorized', label: 'Ohne Kategorie' },
] as const;

type CategoryKey = (typeof CATEGORIES)[number]['key'];
type ViewElement = ComponentRef<typeof View>;

// Höchstbetrag: 9.999.999,99 €
export const MAX_AMOUNT_CENTS = 999_999_999;

// "19,99" -> 1999, "5" -> 500, "1.234,56" -> 123456. Gibt null zurück, wenn die Eingabe ungültig ist.
export function parseEuroToCents(input: string): number | null {
  let normalized = input.trim();
  // Tausenderpunkte entfernen: "1.234,56" -> "1234,56", "1.000" -> "1000"
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(normalized)) {
    normalized = normalized.replace(/\./g, '');
  }
  normalized = normalized.replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }
  return Math.round(Number(normalized) * 100);
}

// Gibt eine passende Fehlermeldung zurück, oder null, wenn der Betrag gültig ist.
export function getAmountError(input: string): string | null {
  const text = input.trim();
  if (text === '') {
    return 'Bitte einen Betrag eingeben, z. B. 19,99';
  }
  const cents = parseEuroToCents(text);
  if (cents === null) {
    return 'Betrag als Zahl eingeben, z. B. 19,99';
  }
  if (cents === 0) {
    return 'Der Betrag muss größer als 0 sein';
  }
  if (cents > MAX_AMOUNT_CENTS) {
    return 'Betrag zu hoch. Bitte Eingabe prüfen.';
  }
  return null;
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function toISODate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

// InputAccessoryView is deprecated in React Native 0.88, but still works
// and there is no replacement yet. Replace it when React Native removes it.
function KeyboardDoneBar({ id, onDone }: { id: string; onDone: () => void }) {
  if (Platform.OS !== 'ios') return null;
  return (
    <InputAccessoryView nativeID={id}>
      <View style={styles.accessory}>
        <Pressable
          style={styles.accessoryButton}
          onPress={onDone}
          accessibilityRole="button"
          accessibilityHint="Schließt die Tastatur"
        >
          <Text style={styles.accessoryText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            Fertig
          </Text>
        </Pressable>
      </View>
    </InputAccessoryView>
  );
}

export default function EntryForm({ onSubmit, saving = false, locked = false }: Props) {
  const readOnly = saving || locked;
  const [amountText, setAmountText] = useState('');
  const [amountError, setAmountError] = useState<string | null>(null);
  const [date, setDate] = useState(new Date());
  const [showIosPicker, setShowIosPicker] = useState(false);
  const [category, setCategory] = useState<CategoryKey>('uncategorized');
  const [note, setNote] = useState('');
  const { fontScale } = useWindowDimensions();
  const stackFields = fontScale > 1.3;

  useEffect(() => {
    if (saving) AccessibilityInfo.announceForAccessibility('Wird gespeichert');
  }, [saving]);

  const dateRef = useRef<ViewElement>(null);
  const saveRef = useRef<ViewElement>(null);
  const errorRef = useRef<ComponentRef<typeof Text>>(null);

  // Only one delayed focus move at a time; cancelled when the form unmounts.
  const focusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusLater = (fn: () => void, ms: number) => {
    if (focusTimer.current) clearTimeout(focusTimer.current);
    focusTimer.current = setTimeout(fn, ms);
  };
  useEffect(
    () => () => {
      if (focusTimer.current) clearTimeout(focusTimer.current);
    },
    [],
  );

  // After the keyboard closes, VoiceOver focus would jump to the top of the screen.
  // Move it to the next field instead.
  const closeKeyboardAndFocus = (getTarget: () => ViewElement | null) => {
    const focusTarget = () => {
      const target = getTarget();
      if (target) AccessibilityInfo.sendAccessibilityEvent(target, 'focus');
    };
    focusTarget(); // move focus first, while the keyboard is still open
    Keyboard.dismiss();
    focusLater(focusTarget, 500); // and once more after iOS has finished its layout
  };

  const openDatePicker = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: date,
        mode: 'date',
        maximumDate: new Date(),
        onChange: (event, selectedDate) => {
          if (event.type === 'set' && selectedDate) setDate(selectedDate);
        },
      });
    } else {
      setShowIosPicker(true);
    }
  };

  const handleSubmit = () => {
    const message = getAmountError(amountText);
    const cents = parseEuroToCents(amountText);
    if (message !== null || cents === null) {
      const text = message ?? 'Betrag als Zahl eingeben, z. B. 19,99';
      setAmountError(text);
      if (Platform.OS === 'ios') {
        focusLater(() => {
          if (errorRef.current) AccessibilityInfo.sendAccessibilityEvent(errorRef.current, 'focus');
        }, 300);
      }
      return;
    }
    setAmountError(null);
    onSubmit({
      amount: cents,
      entry_date: toISODate(date),
      category,
      note: note.trim() === '' ? null : note.trim(),
    });
  };

  return (
    <View style={styles.container}>
      <View style={[styles.row, stackFields && styles.rowStacked]}>
        <View style={styles.col}>
          <Text style={styles.label}>Betrag (€)</Text>
          <TextInput
            style={[styles.input, amountError ? styles.inputError : null]}
            placeholder="0,00"
            placeholderTextColor="#71717A"
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            value={amountText}
            onChangeText={(text) => {
              setAmountText(text);
              if (amountError) setAmountError(null);
            }}
            keyboardType="decimal-pad"
            inputAccessoryViewID={KEYBOARD_ACCESSORY_ID}
            editable={!readOnly}
            accessibilityState={{ disabled: readOnly }}
            accessibilityLabel="Betrag in Euro"
            accessibilityHint={amountError ?? undefined}
          />
        </View>
        <View style={styles.col}>
          <Text style={styles.label}>Datum</Text>
          <Pressable
            ref={dateRef}
            style={styles.input}
            onPress={openDatePicker}
            disabled={readOnly}
            accessibilityRole="button"
            accessibilityLabel={`Datum, ${formatDate(date)}. Zum Ändern tippen`}
          >
            <Text style={styles.inputText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {formatDate(date)}
            </Text>
          </Pressable>
        </View>
      </View>
      {amountError && (
        <Text ref={errorRef} style={styles.error} accessibilityLiveRegion="polite">
          {amountError}
        </Text>
      )}
      <Modal
        visible={showIosPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowIosPicker(false)}
      >
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheet}>
            <DateTimePicker
              value={date}
              mode="date"
              display="inline"
              themeVariant="light"
              accentColor="#18181B"
              locale="de-DE"
              maximumDate={new Date()}
              onChange={(_, selectedDate) => {
                if (selectedDate) setDate(selectedDate);
              }}
            />
            <Pressable
              style={styles.button}
              onPress={() => setShowIosPicker(false)}
              accessibilityRole="button"
            >
              <Text style={styles.buttonText}>Fertig</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Text style={styles.label} accessible={Platform.OS === 'ios'}>
        Kategorie
      </Text>
      <View
        style={styles.grid}
        accessibilityRole={Platform.OS === 'ios' ? undefined : 'radiogroup'}
        accessibilityLabel="Kategorie"
      >
        {CATEGORIES.map((item) => {
          const selected = category === item.key;
          const isNone = item.key === 'uncategorized';
          return (
            <Pressable
              key={item.key}
              onPress={() => setCategory(item.key)}
              disabled={readOnly}
              style={[
                styles.chip,
                isNone && !selected && styles.chipNone,
                selected && styles.chipSelected,
              ]}
              accessibilityRole={Platform.OS === 'ios' ? 'button' : 'radio'}
              accessibilityState={Platform.OS === 'ios' ? undefined : { checked: selected }}
              accessibilityValue={
                Platform.OS === 'ios'
                  ? { text: selected ? 'ausgewählt' : 'nicht ausgewählt' }
                  : undefined
              }
              accessibilityLabel={item.label}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.label}>Beschreibung (optional)</Text>
      <TextInput
        style={[styles.input, styles.noteInput]}
        value={note}
        onChangeText={setNote}
        placeholder="z. B. Wirtschaftskunde Buch"
        placeholderTextColor="#71717A"
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        maxLength={200}
        multiline
        inputAccessoryViewID={NOTE_ACCESSORY_ID}
        scrollEnabled={false}
        accessibilityLabel="Beschreibung, optional"
        editable={!readOnly}
        accessibilityState={{ disabled: readOnly }}
      />

      <Pressable
        ref={saveRef}
        style={[styles.button, saving && styles.buttonDisabled]}
        onPress={handleSubmit}
        disabled={saving}
        accessibilityRole="button"
        accessibilityState={
          Platform.OS === 'ios' ? { disabled: saving } : { busy: saving, disabled: saving }
        }
      >
        <Text style={styles.buttonText}>
          {saving ? 'Wird gespeichert...' : locked ? 'Anhänge erneut hochladen' : 'Beleg speichern'}
        </Text>
      </Pressable>
      <KeyboardDoneBar
        onDone={() => closeKeyboardAndFocus(() => dateRef.current)}
        id={KEYBOARD_ACCESSORY_ID}
      />
      <KeyboardDoneBar
        onDone={() => closeKeyboardAndFocus(() => saveRef.current)}
        id={NOTE_ACCESSORY_ID}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  row: { flexDirection: 'row', gap: 12 },
  rowStacked: { flexDirection: 'column' },
  col: { flex: 1, gap: 6 },
  label: { fontSize: 14, fontWeight: '600' },
  input: {
    minHeight: 48,
    borderWidth: 2,
    borderColor: '#18181B',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#18181B',
    justifyContent: 'center',
  },
  inputText: { fontSize: 16, color: '#18181B' },
  sheetBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backgroundColor: '#FFFFFF', padding: 16, paddingBottom: 32, gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    width: '48.5%',
    minHeight: 48,
    borderWidth: 2,
    borderColor: '#18181B',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  chipNone: { borderStyle: 'dashed' },
  chipSelected: { backgroundColor: '#18181B' },
  chipText: { fontSize: 16, fontWeight: '600', color: '#18181B', textAlign: 'center' },
  chipTextSelected: { color: '#FFFFFF' },
  inputError: { borderColor: '#DC2626' },
  error: { color: '#DC2626', fontSize: 14 },
  button: {
    minHeight: 56,
    marginTop: 16,
    backgroundColor: '#18181B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteInput: { minHeight: 80, textAlignVertical: 'top' },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  buttonDisabled: { opacity: 0.6 },
  accessory: {
    backgroundColor: '#F4F4F5',
    borderTopWidth: 1,
    borderColor: '#D4D4D8',
    alignItems: 'flex-end',
    paddingHorizontal: 8,
  },
  accessoryButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  accessoryText: { fontSize: 17, fontWeight: '600', color: '#18181B' },
});
