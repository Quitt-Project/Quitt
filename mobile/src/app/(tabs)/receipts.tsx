import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError } from '@/api/client';
import { type Entry, listEntries } from '@/api/entries';
import { CATEGORIES } from '@/components/EntryForm';
import { useAuth } from '@/context/AuthContext';

const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  CATEGORIES.map((item) => [item.key, item.label]),
);

function parseDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function formatEuro(cents: number): string {
  return (cents / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
}

function entryTitle(entry: Entry): string {
  return entry.note ?? CATEGORY_LABELS[entry.category] ?? entry.category;
}

type Section = { key: string; title: string; total: number; count: number; data: Entry[] };

function groupedByMonth(entries: Entry[]): Section[] {
  const sorted = [...entries].sort(
    (a, b) => b.entry_date.localeCompare(a.entry_date) || b.id - a.id,
  );

  const sections: Section[] = [];
  for (const entry of sorted) {
    const key = entry.entry_date.slice(0, 7);
    let section = sections.at(-1);
    if (!section || section.key !== key) {
      const title = parseDate(entry.entry_date).toLocaleDateString('de-DE', {
        month: 'long',
        year: 'numeric',
      });
      section = { key, title, total: 0, count: 0, data: [] };
      sections.push(section);
    }
    section.data.push(entry);
    section.total += entry.amount ?? 0;
    section.count += 1;
  }
  return sections;
}

export default function Belege() {
  const { token } = useAuth();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [year, setYear] = useState(new Date().getFullYear());
  const [showYearPicker, setShowYearPicker] = useState(false);
  const [collapsed, setCollapsed] = useState<string[]>([]);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setError(null);
      setEntries(await listEntries(token));
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 0
          ? 'Der Server ist nicht erreichbar. Prüf deine Verbindung.'
          : 'Die Belege konnten nicht geladen werden.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const years = useMemo(() => {
    const all = new Set(entries.map((entry) => Number(entry.entry_date.slice(0, 4))));
    all.add(new Date().getFullYear());
    return [...all].sort((a, b) => b - a);
  }, [entries]);

  const sections = useMemo(() => {
    const query = search.trim().toLowerCase();
    const visible = entries.filter((entry) => {
      if (Number(entry.entry_date.slice(0, 4)) !== year) return false;
      if (filter !== 'all' && entry.category !== filter) return false;
      if (!query) return true;
      const category = (CATEGORY_LABELS[entry.category] ?? entry.category).toLowerCase();
      return (entry.note ?? '').toLowerCase().includes(query) || category.includes(query);
    });
    return groupedByMonth(visible).map((section) =>
      collapsed.includes(section.key) ? { ...section, data: [] } : section,
    );
  }, [entries, filter, search, year, collapsed]);

  const toggleSection = (key: string) => {
    setCollapsed((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );
  };

  const filters = [{ key: 'all', label: 'Alle' }, ...CATEGORIES];
  const hasFilter = filter !== 'all' || search.trim() !== '';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          Belege
        </Text>
        <Pressable
          style={styles.yearButton}
          onPress={() => setShowYearPicker(true)}
          accessibilityRole="button"
          accessibilityLabel={`Jahr ${year}`}
          accessibilityHint="Öffnet die Auswahl des Jahres"
        >
          <Text style={styles.yearText}>{year}</Text>
        </Pressable>
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search" size={20} color="#52525B" />
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Belege durchsuchen"
          placeholderTextColor="#71717A"
          returnKeyType="search"
          clearButtonMode="while-editing"
          accessibilityLabel="Belege durchsuchen"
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
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {loading ? (
        <ActivityIndicator style={styles.center} color="#18181B" />
      ) : (
        <SectionList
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
            const isCollapsed = collapsed.includes(section.key);
            return (
              <Pressable
                style={styles.sectionHeader}
                onPress={() => toggleSection(section.key)}
                accessibilityRole="button"
                accessibilityLabel={`${section.title}, ${section.count} Belege, ${formatEuro(section.total)}`}
                accessibilityState={{ expanded: !isCollapsed }}
                accessibilityHint={isCollapsed ? 'Klappt den Monat auf' : 'Klappt den Monat zu'}
              >
                <View style={styles.sectionTitleRow}>
                  <Ionicons
                    name={isCollapsed ? 'chevron-forward' : 'chevron-down'}
                    size={18}
                    color="#3F3F46"
                  />
                  <Text style={styles.sectionTitle}>{section.title}</Text>
                </View>
                <Text style={styles.sectionTotal}>{formatEuro(section.total)}</Text>
              </Pressable>
            );
          }}
          renderItem={({ item }) => {
            const category = CATEGORY_LABELS[item.category] ?? item.category;
            const date = parseDate(item.entry_date).toLocaleDateString('de-DE');
            const amount = item.amount !== null ? formatEuro(item.amount) : '–';
            return (
              <View
                style={styles.row}
                accessible
                accessibilityLabel={`${entryTitle(item)}, ${category}, ${date}, ${amount}`}
              >
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {entryTitle(item)}
                  </Text>
                  <Text style={styles.rowMeta}>
                    {category} · {date}
                  </Text>
                </View>
                <Text style={styles.rowAmount}>{amount}</Text>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>
                {error ?? (hasFilter ? 'Keine passenden Belege' : `Noch keine Belege in ${year}`)}
              </Text>
              {!error && !hasFilter && (
                <Text style={styles.emptyText}>
                  Tippe unten auf die Kamera, um einen Beleg zu erfassen.
                </Text>
              )}
            </View>
          }
        />
      )}

      <Modal
        visible={showYearPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowYearPicker(false)}
      >
        <Pressable
          style={styles.backdrop}
          onPress={() => setShowYearPicker(false)}
          accessibilityRole="button"
          accessibilityLabel="Jahresauswahl schließen"
        >
          <View style={styles.yearSheet}>
            <Text style={styles.yearSheetTitle} accessibilityRole="header">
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
                  <Text style={[styles.yearOptionText, selected && styles.chipTextSelected]}>
                    {item}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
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
    minWidth: 72,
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
  filterScroll: { flexGrow: 0, marginTop: 12 },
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
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionTitle: { fontSize: 16, fontWeight: '600', color: '#3F3F46' },
  sectionTotal: { fontSize: 16, fontWeight: '600', color: '#3F3F46' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#D4D4D8',
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 16, fontWeight: '600', color: '#18181B' },
  rowMeta: { fontSize: 14, color: '#52525B' },
  rowAmount: { fontSize: 16, fontWeight: '600', color: '#18181B' },
  empty: { alignItems: 'center', marginTop: 48, gap: 8, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#18181B', textAlign: 'center' },
  emptyText: { fontSize: 15, color: '#52525B', textAlign: 'center' },
  backdrop: {
    flex: 1,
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
});
