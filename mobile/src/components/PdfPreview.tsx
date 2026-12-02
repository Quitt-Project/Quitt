import { Ionicons } from '@expo/vector-icons';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';

type Props = {
  uri: string;
  interactive?: boolean;
};

export default function PdfPreview({ uri, interactive = false }: Props) {
  if (Platform.OS !== 'ios') {
    return (
      <View style={styles.fallback}>
        <Ionicons name="document-text-outline" size={interactive ? 64 : 32} color="#71717A" />
        <Text style={styles.badge}>PDF</Text>
      </View>
    );
  }

  const folder = uri.substring(0, uri.lastIndexOf('/') + 1);

  return (
    <View style={styles.container} pointerEvents={interactive ? 'auto' : 'none'}>
      <WebView
        source={{ uri }}
        originWhitelist={['file://*']}
        allowingReadAccessToURL={folder}
        allowFileAccess
        scrollEnabled={interactive}
        style={styles.webview}
        onShouldStartLoadWithRequest={(request) => request.url.startsWith('file://')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  webview: { flex: 1, backgroundColor: '#FFFFFF' },
  fallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F4F4F5',
  },
  badge: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
    backgroundColor: '#18181B',
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
});
