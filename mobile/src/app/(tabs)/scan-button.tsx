import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { type ComponentRef, useRef, useState } from 'react';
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
import { createEntry, uploadPhoto } from '@/api/entries';
import { ApiError } from '@/api/client';
import type { EntryFormData } from '@/components/EntryForm';
import { useAuth } from '@/context/AuthContext';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import EntryForm from '@/components/EntryForm';
import PdfPreview from '@/components/PdfPreview';
import { type Attachment, MAX_ATTACHMENTS, useAttachments } from '@/context/attachments';

export default function CaptureScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { attachments, removeAttachment } = useAttachments();
  const [preview, setPreview] = useState<Attachment | null>(null);
  const { token } = useAuth();
  const [saving, setSaving] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [pendingEntryId, setPendingEntryId] = useState<number | null>(null);
  const retrying = pendingEntryId !== null;
  const titleRef = useRef<ComponentRef<typeof Text>>(null);

  // EntryForm is remounted after saving, so the button VoiceOver was on is gone.
  // Move focus to the screen title instead of letting it land on a random field.
  const focusTitle = () => {
    if (titleRef.current) {
      AccessibilityInfo.sendAccessibilityEvent(titleRef.current, 'focus');
    }
  };
  const handleRemove = (uri: string) => {
    removeAttachment(uri);
    // The entry is already saved. If this was the last failed attachment,
    // there is nothing left to retry, so the next save must create a new entry.
    if (pendingEntryId !== null && attachments.length === 1) {
      setPendingEntryId(null);
      setFormKey((key) => key + 1);
    }
  };

  const handleSave = async (data: EntryFormData) => {
    if (!token) {
      Alert.alert('Fehler', 'Bitte melde dich erneut an.');
      return;
    }
    const toUpload = attachments;
    setSaving(true);
    let entrySaved = pendingEntryId !== null;
    try {
      const entryId = pendingEntryId ?? (await createEntry(token, data)).id;
      entrySaved = true;
      let failed = 0;
      for (const attachment of toUpload) {
        try {
          await uploadPhoto(token, entryId, attachment);
          removeAttachment(attachment.uri);
        } catch (error) {
          // Retrying with an expired login can't succeed. Let the outer catch
          // ask the user to sign in again instead of offering a retry.
          if (error instanceof ApiError && error.status === 401) throw error;
          console.warn('uploadPhoto failed', error);
          failed += 1;
        }
      }

      if (failed > 0) {
        setPendingEntryId(entryId);
        const failedText = failed === 1 ? '1 Anhang konnte' : `${failed} Anhänge konnten`;
        Alert.alert(
          'Beleg gespeichert, Anhänge fehlen',
          `${failedText} nicht hochgeladen werden. Tippe auf „Anhänge erneut hochladen“, um es nochmal zu versuchen, oder entferne sie, wenn du sie nicht brauchst.`,
        );
        return;
      }

      setPendingEntryId(null);
      setFormKey((key) => key + 1);
      Alert.alert('Gespeichert', 'Dein Beleg wurde gespeichert.', [
        { text: 'OK', onPress: focusTitle },
      ]);
    } catch (error) {
      // The retry state can't survive signing in again: the tabs unmount and the
      // attachments are cleared. Say the entry is saved so it isn't created twice.
      if (entrySaved && error instanceof ApiError && error.status === 401) {
        Alert.alert(
          'Beleg gespeichert, Anhänge fehlen',
          'Deine Anmeldung ist abgelaufen. Bitte melde dich erneut an und füge die Anhänge später noch einmal hinzu.',
        );
        return;
      }
      let message = 'Der Beleg konnte nicht gespeichert werden. Bitte versuche es nochmal.';
      if (error instanceof ApiError && error.status === 0) {
        message = 'Der Server ist nicht erreichbar. Prüf deine Verbindung.';
      } else if (error instanceof ApiError && error.status === 401) {
        message = 'Deine Anmeldung ist abgelaufen. Bitte melde dich erneut an.';
      }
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
        <Text ref={titleRef} style={styles.title} accessibilityRole="header">
          Beleg erfassen
        </Text>

        {attachments.length === 0 ? (
          <Pressable
            style={[styles.photoBox, saving && styles.disabled]}
            onPress={openCamera}
            disabled={saving}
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
                  style={[styles.removeButton, saving && styles.disabled]}
                  hitSlop={4}
                  onPress={() => handleRemove(attachment.uri)}
                  disabled={saving}
                  accessibilityRole="button"
                  accessibilityLabel={`Anhang ${index + 1} entfernen`}
                >
                  <Ionicons name="close" size={18} color="#FFFFFF" />
                </Pressable>
              </View>
            ))}

            {attachments.length < MAX_ATTACHMENTS && (
              <Pressable
                style={[styles.thumb, styles.addTile, (saving || retrying) && styles.disabled]}
                onPress={openCamera}
                disabled={saving || retrying}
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

        <EntryForm key={formKey} onSubmit={handleSave} saving={saving} locked={retrying} />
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
                accessible
                accessibilityRole="image"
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
  disabled: { opacity: 0.4 },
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
