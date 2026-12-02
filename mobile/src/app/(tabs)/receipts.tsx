import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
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
type Section = { title: string; total: number; data: Entry[] };

function groupedByMonth(entries: Entry[]): Section[] {
  const sorted = [...entries].sort(
    (a, b) => b.entry_date.localeCompare(a.entry_date) || b.id - a.id,
  );

  const sections: Section[] = [];
  for (const entry of sorted) {
    const title = parseDate(entry.entry_date).toLocaleDateString('de-DE', {
      month: 'long',
      year: 'numeric',
    });
    let section = sections.at(-1);
    if (!section || section.title !== title) {
      section = { title, total: 0, data: [] };
      sections.push(section);
    }
    section.data.push(entry);
    section.total += entry.amount ?? 0;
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

  const sections = useMemo(
    () => groupedByMonth(filter === 'all' ? entries : entries.filter((e) => e.category === filter)),
    [entries, filter],
  );
  const filters = [{ key: 'all', label: 'Alle' }, ...CATEGORIES];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Text style={styles.title} accessibilityRole="header">
        Belege
      </Text>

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
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load();
              }}
            />
          }
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHeader} accessibilityRole="header">
              <Text style={styles.sectionTitle}>{section.title}</Text>
              <Text style={styles.sectionTotal}>{formatEuro(section.total)}</Text>
            </View>
          )}
          renderItem={({ item }) => {
            const category = CATEGORY_LABELS[item.category] ?? item.category;
            const date = parseDate(item.entry_date).toLocaleDateString('de-DE');
            const amount = item.amount !== null ? formatEuro(item.amount) : '–';
            return (
              <View
                style={styles.row}
                accessible
                accessibilityLabel={`${item.note ?? category}, ${category}, ${date}, ${amount}`}
              >
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {item.note ?? category}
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
              <Text style={styles.emptyTitle}>{error ?? 'Noch keine Belege'}</Text>
              {!error && (
                <Text style={styles.emptyText}>
                  Tippe unten auf die Kamera, um deinen ersten Beleg zu erfassen.
                </Text>
              )}
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#18181B',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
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
    paddingTop: 16,
    paddingBottom: 8,
    borderBottomWidth: 2,
    borderBottomColor: '#18181B',
  },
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
});
