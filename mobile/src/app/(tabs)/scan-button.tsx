import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import {
  AccessibilityInfo,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { createEntry } from '@/api/entries';
import { ApiError } from '@/api/client';
import type { EntryFormData } from '@/components/EntryForm';
import { useAuth } from '@/context/AuthContext';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import EntryForm from '@/components/EntryForm';
import PdfPreview from '@/components/PdfPreview';

type Attachment = { uri: string; pdfName: string | null };

const MAX_ATTACHMENTS = 10;

export default function CaptureScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { photoUri, pdfName } = useLocalSearchParams<{ photoUri?: string; pdfName?: string }>();
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [lastPhotoUri, setLastPhotoUri] = useState<string | undefined>(undefined);
  const [preview, setPreview] = useState<Attachment | null>(null);
  const { token } = useAuth();
  const [saving, setSaving] = useState(false);
  const [fromKey, setFromKey] = useState(0);

  if (photoUri && photoUri !== lastPhotoUri) {
    setLastPhotoUri(photoUri);
    setAttachments((current) =>
      current.some((attachment) => attachment.uri === photoUri)
        ? current
        : [...current, { uri: photoUri, pdfName: pdfName || null }],
    );
  }

  const removeAttachment = (uri: string) => {
    setAttachments((current) => current.filter((attachment) => attachment.uri !== uri));
  };

  const handleSave = async (data: EntryFormData) => {
    if (!token) return;
    setSaving(true);
    try {
      await createEntry(token, data);
      setAttachments([]);
      setFromKey((key) => key + 1);
      AccessibilityInfo.announceForAccessibility('Beleg gespeichert');
      Alert.alert('Gespeichert', 'Dein Beleg wurde gespeichert.');
    } catch (error) {
      const message =
        error instanceof ApiError && error.status === 0
          ? 'Der Server ist nicht erreichbar. Prüf deine Verbindung.'
          : 'Der Beleg konnte nicht gespeichert werden. Bitte versuche es nochmal.';
      Alert.alert('Fehler', message);
    } finally {
      setSaving(false);
    }
  };

  const openCamera = () => router.push('/scan');

  const openPdf = async (uri: string) => {
    try {
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
    } catch (error) {
      console.warn('shareAsync failed', error);
      Alert.alert('Fehler', 'Die Datei konnte nicht geöffnet werden.');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="interactive"
      >
        <Text style={styles.title} accessibilityRole="header">
          Beleg erfassen
        </Text>

        {attachments.length === 0 ? (
          <Pressable
            style={styles.photoBox}
            onPress={openCamera}
            accessibilityRole="button"
            accessibilityLabel="Foto aufnehmen"
          >
            <Ionicons name="camera-outline" size={32} color="#18181B" />
            <Text style={styles.photoText}>Foto aufnehmen</Text>
          </Pressable>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.thumbRow}
          >
            {attachments.map((attachment, index) => (
              <View key={attachment.uri} style={styles.thumb}>
                <Pressable
                  style={styles.thumbPressable}
                  onPress={() => setPreview(attachment)}
                  accessibilityRole="imagebutton"
                  accessibilityLabel={`Anhang ${index + 1} groß anzeigen`}
                >
                  {attachment.pdfName ? (
                    <View style={styles.thumbPdf}>
                      <PdfPreview uri={attachment.uri} />
                      <Text style={styles.pdfBadge}>PDF</Text>
                    </View>
                  ) : (
                    <Image source={{ uri: attachment.uri }} style={styles.thumbImage} />
                  )}
                </Pressable>
                <Pressable
                  style={styles.removeButton}
                  hitSlop={4}
                  onPress={() => removeAttachment(attachment.uri)}
                  accessibilityRole="button"
                  accessibilityLabel={`Anhang ${index + 1} entfernen`}
                >
                  <Ionicons name="close" size={18} color="#FFFFFF" />
                </Pressable>
              </View>
            ))}

            {attachments.length < MAX_ATTACHMENTS && (
              <Pressable
                style={[styles.thumb, styles.addTile]}
                onPress={openCamera}
                accessibilityRole="button"
                accessibilityLabel="Weiteres Foto hinzufügen"
              >
                <Ionicons name="add" size={32} color="#18181B" />
                <Text style={styles.thumbText}>Hinzufügen</Text>
              </Pressable>
            )}
          </ScrollView>
        )}

        <Text style={styles.hint}>
          {attachments.length > 0
            ? `${attachments.length} von ${MAX_ATTACHMENTS} Anhängen. Sie werden als Nachweis gespeichert.`
            : 'Fotos oder Dateien werden als Nachweis gespeichert.'}
        </Text>

        <EntryForm key={fromKey} onSubmit={handleSave} saving={saving} />
      </ScrollView>

      <Modal
        visible={preview !== null}
        animationType="fade"
        onRequestClose={() => setPreview(null)}
      >
        <View style={styles.previewContainer}>
          {preview && !preview.pdfName && (
            <ScrollView
              contentContainerStyle={styles.previewScroll}
              maximumZoomScale={4}
              minimumZoomScale={1}
              centerContent
            >
              <Image
                source={{ uri: preview.uri }}
                style={styles.previewImage}
                resizeMode="contain"
                accessibilityLabel="Foto des Belegs, groß"
              />
            </ScrollView>
          )}
          {preview?.pdfName && (
            <View style={[styles.previewPdf, { paddingTop: insets.top + 56 }]}>
              <View style={styles.previewPdfPage}>
                <PdfPreview uri={preview.uri} interactive />
              </View>
              <View style={[styles.previewPdfBar, { paddingBottom: insets.bottom + 12 }]}>
                <Text style={styles.previewPdfText} numberOfLines={1}>
                  {preview.pdfName}
                </Text>
                <Pressable
                  style={styles.openButton}
                  onPress={() => openPdf(preview.uri)}
                  accessibilityRole="button"
                  accessibilityLabel={`${preview.pdfName} in einer anderen App öffnen`}
                >
                  <Ionicons name="open-outline" size={18} color="#18181B" />
                  <Text style={styles.openButtonText}>Öffnen</Text>
                </Pressable>
              </View>
            </View>
          )}
          <Pressable
            style={styles.previewClose}
            onPress={() => setPreview(null)}
            accessibilityRole="button"
            accessibilityLabel="Vorschau schließen"
          >
            <Ionicons name="close" size={30} color="#FFFFFF" />
          </Pressable>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  content: { padding: 16, gap: 8 },
  title: { fontSize: 24, fontWeight: '700', marginBottom: 8 },
  photoBox: {
    height: 200,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#71717A',
    backgroundColor: '#F4F4F5',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  photoText: { fontSize: 18, fontWeight: '600' },
  thumbRow: { gap: 8 },
  thumb: {
    width: 110,
    height: 150,
    borderWidth: 2,
    borderColor: '#18181B',
    overflow: 'hidden',
  },
  thumbPressable: { flex: 1 },
  thumbImage: { width: '100%', height: '100%' },
  thumbPdf: { flex: 1 },
  pdfBadge: {
    position: 'absolute',
    left: 4,
    bottom: 4,
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
    backgroundColor: '#18181B',
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  thumbText: { fontSize: 12, textAlign: 'center' },
  addTile: {
    borderStyle: 'dashed',
    borderColor: '#71717A',
    backgroundColor: '#F4F4F5',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  removeButton: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: { color: '#52525B' },
  previewContainer: { flex: 1, backgroundColor: '#000000' },
  previewScroll: { flexGrow: 1, justifyContent: 'center' },
  previewImage: { width: '100%', height: '100%', minHeight: 400 },
  previewPdf: { flex: 1 },
  previewPdfPage: { flex: 1, marginHorizontal: 8, backgroundColor: '#FFFFFF' },
  previewPdfBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  previewPdfText: { flex: 1, color: '#FFFFFF', fontSize: 16 },
  openButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
  },
  openButtonText: { color: '#18181B', fontSize: 16, fontWeight: '600' },
  previewClose: {
    position: 'absolute',
    top: 56,
    right: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
