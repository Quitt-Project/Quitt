import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Alert,
  AppState,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import PdfPreview from '@/components/PdfPreview';
import { useAttachments } from '@/context/attachments';

const FLASH_ICON = { off: 'flash-off', auto: 'flash-outline', on: 'flash' } as const;
const NEXT_FLASH = { off: 'auto', auto: 'on', on: 'off' } as const;
const FLASH_LABEL = { off: 'aus', auto: 'automatisch', on: 'an' } as const;
const MAX_FILE_SIZE = 5 * 1000 * 1000;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

function fileProblem(mimeType?: string | null, size?: number | null): string | null {
  if (mimeType && !ALLOWED_TYPES.includes(mimeType)) {
    return 'Es gehen nur JPG, PNG, WebP oder PDF.';
  }
  if (size && size > MAX_FILE_SIZE) {
    return 'Die Datei ist größer als 5 MB.';
  }
  return null;
}

export default function ScanScreen() {
  const router = useRouter();
  const { addAttachment } = useAttachments();
  const [image, setImage] = useState<string | null>(null);
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const insets = useSafeAreaInsets();
  const [flash, setFlash] = useState<'off' | 'auto' | 'on'>('off');
  const [pdfName, setPdfName] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [isTaking, setIsTaking] = useState(false);

  // Re-check the camera permission when the user comes back from the settings.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        getPermission();
      }
    });
    return () => subscription.remove();
  }, [getPermission]);

  const pickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert('Kein Zugriff', 'Bitte erlaube den Zugriff auf deine Fotos.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });

    if (!result.canceled) {
      const asset = result.assets[0];
      const problem = fileProblem(asset.mimeType, asset.fileSize);
      if (problem) {
        Alert.alert('Datei nicht möglich', problem);
        return;
      }
      setImage(asset.uri);
      AccessibilityInfo.announceForAccessibilityWithOptions(
        'Foto ausgewählt. Prüfe die Vorschau.',
        {
          queue: true,
        },
      );
    }
  };

  const takePhoto = async () => {
    if (!cameraReady || isTaking) {
      return;
    }

    setIsTaking(true);
    try {
      const photo = await cameraRef.current?.takePictureAsync({ quality: 0.7 });
      if (photo) {
        // The backend rejects files over 5 MB, so check camera photos like picked files.
        const problem = fileProblem(null, new File(photo.uri).size);
        if (problem) {
          Alert.alert('Datei nicht möglich', problem);
          return;
        }
        setImage(photo.uri);
        AccessibilityInfo.announceForAccessibilityWithOptions(
          'Foto aufgenommen. Prüfe die Vorschau.',
          {
            queue: true,
          },
        );
      }
    } catch (error) {
      console.warn('takePictureAsync failed', error);
      Alert.alert('Fehler', 'Das Foto konnte nicht aufgenommen werden. Bitte versuch es nochmal.');
    } finally {
      setIsTaking(false);
    }
  };

  const pickDocument = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ALLOWED_TYPES,
      copyToCacheDirectory: true,
    });

    if (!result.canceled) {
      const file = result.assets[0];
      const problem = fileProblem(file.mimeType, file.size);
      if (problem) {
        Alert.alert('Datei nicht möglich', problem);
        return;
      }
      const isPdf = file.mimeType === 'application/pdf';
      setImage(file.uri);
      setPdfName(isPdf ? file.name : null);
      AccessibilityInfo.announceForAccessibilityWithOptions(
        isPdf
          ? `PDF ${file.name} ausgewählt. Prüfe die Vorschau.`
          : 'Foto ausgewählt. Prüfe die Vorschau.',
        {
          queue: true,
        },
      );
    }
  };

  const retake = () => {
    setImage(null);
    setPdfName(null);
    setCameraReady(false);
  };

  const handlePermission = () => {
    if (permission?.canAskAgain) {
      requestPermission();
    } else {
      Linking.openSettings();
    }
  };

  if (!permission) {
    return <View style={styles.container} />;
  }

  if (image) {
    return (
      <View style={styles.container}>
        {pdfName ? (
          <View
            style={[
              styles.pdfPreview,
              { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 96 },
            ]}
          >
            <Text style={styles.pdfName} numberOfLines={1}>
              {pdfName}
            </Text>
            <View style={styles.pdfPage}>
              <PdfPreview uri={image} interactive />
            </View>
          </View>
        ) : (
          <Image
            source={{ uri: image }}
            style={styles.preview}
            resizeMode="contain"
            accessible
            accessibilityRole="image"
            accessibilityLabel="Vorschau des Belegs"
          />
        )}

        <View style={[styles.bottomBar, styles.previewBar, { paddingBottom: insets.bottom + 16 }]}>
          <Pressable
            style={styles.actionButton}
            onPress={retake}
            accessibilityRole="button"
            accessibilityHint={
              pdfName
                ? 'Verwirft die Datei und öffnet die Kamera'
                : 'Verwirft das Foto und öffnet die Kamera'
            }
          >
            <Text style={styles.actionText}>Nochmal</Text>
          </Pressable>
          <Pressable
            style={[styles.actionButton, styles.primaryButton]}
            accessibilityRole="button"
            accessibilityHint="Fügt den Anhang zum Beleg hinzu"
            onPress={() => {
              addAttachment({ uri: image, pdfName });
              router.back();
            }}
          >
            <Text style={[styles.actionText, styles.primaryText]}>Verwenden</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {permission.granted ? (
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing="back"
          flash={flash}
          onCameraReady={() => setCameraReady(true)}
        />
      ) : (
        <View style={styles.permissionBox}>
          <Ionicons name="camera-outline" size={48} color="#FFFFFF" />
          <Text style={styles.permissionText}>
            Quitt braucht Zugriff auf die Kamera, um Belege zu fotografieren.
          </Text>
          <Pressable
            style={styles.actionButton}
            onPress={handlePermission}
            accessibilityRole="button"
            accessibilityHint={
              permission.canAskAgain
                ? 'Fragt nach dem Zugriff auf die Kamera'
                : 'Öffnet die Einstellungen von Quitt'
            }
          >
            <Text style={styles.actionText}>
              {permission.canAskAgain ? 'Zugriff erlauben' : 'Einstellungen öffnen'}
            </Text>
          </Pressable>
        </View>
      )}

      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <Pressable
          style={styles.sideButton}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Schließen"
          accessibilityHint="Schließt die Kamera ohne Foto"
        >
          <Ionicons name="close" size={30} color="#FFFFFF" />
        </Pressable>

        <Pressable
          style={styles.sideButton}
          onPress={() => setFlash(NEXT_FLASH[flash])}
          disabled={!permission.granted}
          accessibilityRole="button"
          accessibilityLabel="Blitz"
          accessibilityValue={{ text: FLASH_LABEL[flash] }}
          accessibilityHint="Wechselt zwischen aus, automatisch und an"
        >
          <Ionicons name={FLASH_ICON[flash]} size={26} color="#FFFFFF" />
        </Pressable>
      </View>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable
          style={styles.sideButton}
          onPress={pickImage}
          accessibilityRole="button"
          accessibilityLabel="Foto aus Galerie"
          accessibilityHint="Wählt ein Foto aus deiner Galerie"
        >
          <Ionicons name="images-outline" size={28} color="#FFFFFF" />
        </Pressable>

        <Pressable
          style={[styles.shutter, (!cameraReady || isTaking) && styles.shutterLoading]}
          onPress={takePhoto}
          disabled={!cameraReady || isTaking}
          accessibilityRole="button"
          accessibilityLabel="Foto aufnehmen"
          accessibilityHint="Fotografiert den Beleg"
          accessibilityState={{ busy: isTaking }}
        >
          {isTaking && <ActivityIndicator color="#FFFFFF" />}
        </Pressable>

        <Pressable
          style={styles.sideButton}
          onPress={pickDocument}
          accessibilityRole="button"
          accessibilityLabel="Dateien auswählen"
          accessibilityHint="Wählt ein Foto oder eine PDF aus deinen Dateien"
        >
          <Ionicons name="document-outline" size={28} color="#FFFFFF" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  permissionBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 32,
  },
  permissionText: {
    color: '#FFFFFF',
    fontSize: 16,
    textAlign: 'center',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingTop: 20,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sideButton: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    backgroundColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterLoading: {
    opacity: 0.4,
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: 12,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  preview: {
    flex: 1,
  },
  pdfPreview: {
    flex: 1,
    gap: 8,
  },
  pdfName: {
    color: '#FFFFFF',
    fontSize: 16,
    paddingHorizontal: 16,
  },
  pdfPage: {
    flex: 1,
    marginHorizontal: 8,
    backgroundColor: '#FFFFFF',
  },
  actionButton: {
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  primaryButton: {
    backgroundColor: '#FFFFFF',
  },
  actionText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  primaryText: {
    color: '#000000',
  },
  previewBar: {
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 16,
  },
});
