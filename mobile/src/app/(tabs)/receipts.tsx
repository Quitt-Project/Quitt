import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError } from '@/api/client';
import { type Entry, listEntries } from '@/api/entries';
import { CATEGORIES, MAX_FONT_SCALE } from '@/components/EntryForm';
import { useAuth } from '@/context/AuthContext';
import { announce } from '@/utils/accessibility';
import {
  formatEntryValue,
  formatEuro,
  groupedByMonth,
  isPhotoMissing,
  parseDate,
  CATEGORY_LABELS,
} from '@/utils/receipts';

function resultsMessage(count: number, hasFilter: boolean, year: number): string {
  if (count === 0) {
    return hasFilter ? 'Keine passenden Belege' : `Noch keine Belege in ${year}`;
  }
  return count === 1 ? '1 Beleg gefunden' : `${count} Belege gefunden`;
}

export default function Belege() {
  const { token } = useAuth();
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale > 1.3;
  const [result, setResult] = useState<{ key: string; entries: Entry[] }>({
    key: '',
    entries: [],
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [year, setYear] = useState(new Date().getFullYear());
  const [showYearPicker, setShowYearPicker] = useState(false);
  const yearSheetTitleRef = useRef<ComponentRef<typeof Text>>(null);
  const [collapsed, setCollapsed] = useState<string[]>([]);

  const filtersKey = `${year}|${filter}|${debouncedSearch}`;
  const isCurrent = result.key === filtersKey;
  const entries = result.entries;

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 400);
    return () => clearTimeout(timer);
  }, [search]);

  // Each load gets a number. Only the newest one may update the screen, so a slow
  // earlier request can't overwrite entries from a later refresh.
  const requestId = useRef(0);
  const loadedKey = useRef('');

  const load = useCallback(async () => {
    const id = ++requestId.current;
    if (!token) {
      setResult({ key: filtersKey, entries: [] });
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      setError(null);
      const data = await listEntries(token, {
        year,
        category: filter === 'all' ? undefined : filter,
        q: debouncedSearch,
      });
      if (id !== requestId.current) return;
      const filtersChanged = loadedKey.current !== '' && loadedKey.current !== filtersKey;
      loadedKey.current = filtersKey;
      setResult({ key: filtersKey, entries: data });
      if (filtersChanged) {
        announce(resultsMessage(data.length, filter !== 'all' || debouncedSearch !== '', year));
      }
    } catch (err) {
      if (id !== requestId.current) return;
      setResult((current) =>
        current.key === filtersKey ? current : { key: filtersKey, entries: [] },
      );
      const message =
        err instanceof ApiError && err.status === 0
          ? 'Der Server ist nicht erreichbar. Prüf deine Verbindung.'
          : 'Die Belege konnten nicht geladen werden.';
      setError(message);
      announce(message);
    } finally {
      if (id === requestId.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [token, year, filter, debouncedSearch, filtersKey]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const years = useMemo(() => {
    const current = new Date().getFullYear();
    return Array.from({ length: 5 }, (_, i) => current - i);
  }, []);

  const searching = debouncedSearch !== '';

  const sections = useMemo(
    () =>
      groupedByMonth(entries).map((section) =>
        !searching && collapsed.includes(section.key) ? { ...section, data: [] } : section,
      ),
    [entries, collapsed, searching],
  );

  const toggleSection = (key: string) => {
    setCollapsed((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );
  };

  const filters = [{ key: 'all', label: 'Alle' }, ...CATEGORIES];
  const hasFilter = filter !== 'all' || searching;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.content}>
        <View style={[styles.header, largeText && styles.stacked]}>
          <Text
            style={styles.title}
            accessibilityRole="header"
            maxFontSizeMultiplier={MAX_FONT_SCALE}
          >
            Belege
          </Text>
          <Pressable
            style={styles.yearButton}
            onPress={() => setShowYearPicker(true)}
            accessibilityRole="button"
            accessibilityLabel={`Jahr ${year}`}
            accessibilityHint="Öffnet die Auswahl des Jahres"
          >
            <Text style={styles.yearText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {year}
            </Text>
          </Pressable>
        </View>

        <View style={styles.searchBox}>
          <Ionicons
            name="search"
            size={20}
            color="#52525B"
            accessibilityElementsHidden
            importantForAccessibility="no"
          />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Belege durchsuchen"
            placeholderTextColor="#71717A"
            returnKeyType="search"
            clearButtonMode="while-editing"
            accessibilityLabel="Belege durchsuchen"
            maxFontSizeMultiplier={MAX_FONT_SCALE}
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={styles.filterRow}
        >
          {filters.map((item) => {
            const selected = filter === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setFilter(item.key)}
                style={[styles.chip, selected && styles.chipSelected]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Text
                  style={[styles.chipText, selected && styles.chipTextSelected]}
                  maxFontSizeMultiplier={MAX_FONT_SCALE}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        {error && (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <Ionicons
              name="alert-circle"
              size={20}
              color="#B91C1C"
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
            <Text style={styles.errorText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {error}
            </Text>
          </View>
        )}

        {!loading && !isCurrent && (
          <ActivityIndicator
            size="small"
            color="#18181B"
            style={styles.inlineLoader}
            accessibilityLabel="Belege werden geladen"
          />
        )}

        {loading ? (
          <ActivityIndicator
            style={styles.center}
            color="#18181B"
            accessibilityLabel="Belege werden geladen"
          />
        ) : (
          <SectionList
            accessibilityState={{ busy: !isCurrent }}
            sections={sections}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={styles.listContent}
            stickySectionHeadersEnabled={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  load();
                }}
              />
            }
            renderSectionHeader={({ section }) => {
              const isCollapsed = !searching && collapsed.includes(section.key);
              return (
                <Pressable
                  style={[styles.sectionHeader, largeText && styles.stacked]}
                  onPress={() => toggleSection(section.key)}
                  accessibilityRole="button"
                  accessibilityLabel={`${section.title}, ${section.count} ${section.count === 1 ? 'Beleg' : 'Belege'}, ${formatEuro(section.total)}`}
                  accessibilityState={{ expanded: !isCollapsed }}
                  accessibilityHint={isCollapsed ? 'Klappt den Monat auf' : 'Klappt den Monat zu'}
                >
                  <View style={styles.sectionTitleRow}>
                    <Ionicons
                      name={isCollapsed ? 'chevron-forward' : 'chevron-down'}
                      size={18}
                      color="#3F3F46"
                    />
                    <Text style={styles.sectionTitle} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                      {section.title}
                    </Text>
                  </View>
                  <Text style={styles.sectionTotal} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                    {formatEuro(section.total)}
                  </Text>
                </Pressable>
              );
            }}
            renderItem={({ item }) => {
              const category = CATEGORY_LABELS[item.category] ?? item.category;
              const date = parseDate(item.entry_date).toLocaleDateString('de-DE');
              const title = item.note ?? category;
              const meta = item.note ? `${category} · ${date}` : date;
              const value = formatEntryValue(item);
              const missingPhoto = isPhotoMissing(item);
              return (
                <View
                  style={[styles.row, largeText && styles.stacked]}
                  accessible
                  accessibilityLabel={[
                    item.note,
                    category,
                    date,
                    value.label,
                    missingPhoto && 'Foto fehlt',
                  ]
                    .filter(Boolean)
                    .join(', ')}
                >
                  <View style={styles.rowText}>
                    <Text
                      style={styles.rowTitle}
                      numberOfLines={largeText ? undefined : 1}
                      maxFontSizeMultiplier={MAX_FONT_SCALE}
                    >
                      {title}
                    </Text>
                    <Text style={styles.rowMeta} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                      {meta}
                    </Text>
                    {missingPhoto && (
                      <View style={styles.badge}>
                        <Ionicons
                          name="camera-outline"
                          size={16}
                          color="#B91C1C"
                          accessibilityElementsHidden
                          importantForAccessibility="no"
                        />
                        <Text style={styles.badgeText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                          Foto fehlt
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.rowAmount} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                    {value.text}
                  </Text>
                </View>
              );
            }}
            ListEmptyComponent={
              !isCurrent || (error && entries.length === 0) ? undefined : (
                <View style={styles.empty}>
                  <Text style={styles.emptyTitle} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                    {hasFilter ? 'Keine passenden Belege' : `Noch keine Belege in ${year}`}
                  </Text>
                  {!hasFilter && (
                    <Text style={styles.emptyText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                      Tippe unten auf die Kamera, um einen Beleg zu erfassen.
                    </Text>
                  )}
                </View>
              )
            }
          />
        )}
      </View>

      <Modal
        visible={showYearPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowYearPicker(false)}
        onShow={() => {
          if (yearSheetTitleRef.current) {
            AccessibilityInfo.sendAccessibilityEvent(yearSheetTitleRef.current, 'focus');
          }
        }}
      >
        {/*
          Set accessibilityViewIsModal explicitly on the full-screen dimmed backdrop.
          Otherwise iOS guesses it is a dimming view and caches that on the native view,
          and Fabric later reuses that view with the stale flag, hiding content from
          VoiceOver (https://github.com/react/react-native/issues/58361).
        */}
        <View style={styles.backdrop} accessibilityViewIsModal>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowYearPicker(false)}
            accessible={false}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
          <View style={styles.yearSheet} onAccessibilityEscape={() => setShowYearPicker(false)}>
            <Text
              ref={yearSheetTitleRef}
              style={styles.yearSheetTitle}
              accessibilityRole="header"
              maxFontSizeMultiplier={MAX_FONT_SCALE}
            >
              Jahr wählen
            </Text>
            {years.map((item) => {
              const selected = item === year;
              return (
                <Pressable
                  key={item}
                  style={[styles.yearOption, selected && styles.yearOptionSelected]}
                  onPress={() => {
                    setYear(item);
                    setShowYearPicker(false);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                >
                  <Text
                    style={[styles.yearOptionText, selected && styles.chipTextSelected]}
                    maxFontSizeMultiplier={MAX_FONT_SCALE}
                  >
                    {item}
                  </Text>
                </Pressable>
              );
            })}
            <Pressable
              style={styles.yearCancel}
              onPress={() => setShowYearPicker(false)}
              accessibilityRole="button"
            >
              <Text style={styles.yearCancelText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                Abbrechen
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  title: { fontSize: 28, fontWeight: '700', color: '#18181B' },
  yearButton: {
    minHeight: 44,
    minWidth: 88,
    paddingHorizontal: 14,
    borderWidth: 2,
    borderColor: '#18181B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearText: { fontSize: 16, fontWeight: '700', color: '#18181B' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    marginTop: 12,
    marginHorizontal: 16,
    paddingHorizontal: 12,
    borderWidth: 2,
    borderColor: '#18181B',
  },
  searchInput: { flex: 1, fontSize: 16, color: '#18181B', paddingVertical: 10 },
  filterScroll: { flexGrow: 0, flexShrink: 0, marginTop: 12 },
  filterRow: { gap: 8, paddingHorizontal: 16 },
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderWidth: 2,
    borderColor: '#18181B',
    justifyContent: 'center',
  },
  chipSelected: { backgroundColor: '#18181B' },
  chipText: { fontSize: 15, fontWeight: '600', color: '#18181B' },
  chipTextSelected: { color: '#FFFFFF' },
  center: { marginTop: 32 },
  listContent: { padding: 16, flexGrow: 1 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 44,
    paddingTop: 16,
    paddingBottom: 8,
    borderBottomWidth: 2,
    borderBottomColor: '#18181B',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    marginHorizontal: 16,
    padding: 12,
    borderWidth: 2,
    borderColor: '#B91C1C',
    backgroundColor: '#FEF2F2',
  },
  errorText: { flex: 1, fontSize: 15, fontWeight: '600', color: '#B91C1C' },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  sectionTitle: { fontSize: 16, fontWeight: '600', color: '#3F3F46', flexShrink: 1 },
  sectionTotal: { fontSize: 16, fontWeight: '600', color: '#3F3F46' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#D4D4D8',
  },
  rowText: { flexGrow: 1, flexShrink: 1, gap: 2 },
  rowTitle: { fontSize: 16, fontWeight: '600', color: '#18181B' },
  rowMeta: { fontSize: 14, color: '#52525B' },
  rowAmount: { fontSize: 16, fontWeight: '600', color: '#18181B' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 2,
    borderColor: '#B91C1C',
  },
  badgeText: { fontSize: 14, fontWeight: '600', color: '#B91C1C' },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 4 },
  empty: { alignItems: 'center', marginTop: 48, gap: 8, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#18181B', textAlign: 'center' },
  emptyText: { fontSize: 15, color: '#52525B', textAlign: 'center' },
  content: { flex: 1 },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: 'center',
    padding: 32,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  yearSheet: { backgroundColor: '#FFFFFF', padding: 16, gap: 8 },
  yearSheetTitle: { fontSize: 18, fontWeight: '700', color: '#18181B', marginBottom: 4 },
  yearOption: {
    minHeight: 48,
    borderWidth: 2,
    borderColor: '#18181B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearOptionSelected: { backgroundColor: '#18181B' },
  yearOptionText: { fontSize: 16, fontWeight: '600', color: '#18181B' },
  yearCancel: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  yearCancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#18181B',
    textDecorationLine: 'underline',
  },
  inlineLoader: { paddingVertical: 8 },
});
