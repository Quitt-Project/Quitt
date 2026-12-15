import { Tabs } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import TabLayout from '@/app/(tabs)/_layout';
import GermanLabelTabBar from '@/components/GermanLabelTabBar';

const Empty = () => null;

const TAB_SCREENS = {
  '(tabs)/index': Empty,
  '(tabs)/receipts': Empty,
  '(tabs)/scan-button': Empty,
  '(tabs)/deadlines': Empty,
  '(tabs)/profile': Empty,
};

describe('tab bar VoiceOver labels', () => {
  test('every tab has a German label with its position', async () => {
    await renderRouter({ '(tabs)/_layout': TabLayout, ...TAB_SCREENS });

    expect(screen.getByLabelText('Start, Tab, 1 von 5')).toBeOnTheScreen();
    expect(screen.getByLabelText('Belege, Tab, 2 von 5')).toBeOnTheScreen();
    expect(screen.getByLabelText('Beleg erfassen, Tab, 3 von 5')).toBeOnTheScreen();
    expect(screen.getByLabelText('Fristen, Tab, 4 von 5')).toBeOnTheScreen();
    expect(screen.getByLabelText('Profil, Tab, 5 von 5')).toBeOnTheScreen();
  });

  test('the scan tab keeps its hint', async () => {
    await renderRouter({ '(tabs)/_layout': TabLayout, ...TAB_SCREENS });

    expect(screen.getByLabelText('Beleg erfassen, Tab, 3 von 5')).toHaveProp(
      'accessibilityHint',
      'Öffnet Beleg erfassen mit Foto und Formular',
    );
  });

  test('a label set by the screen wins over the generated one', async () => {
    const Layout = () => (
      <Tabs tabBar={(props) => <GermanLabelTabBar {...props} />}>
        <Tabs.Screen name="index" options={{ title: 'Start' }} />
        <Tabs.Screen
          name="receipts"
          options={{ title: 'Belege', tabBarAccessibilityLabel: 'Eigene Beschriftung' }}
        />
      </Tabs>
    );

    await renderRouter({
      '(tabs)/_layout': Layout,
      '(tabs)/index': Empty,
      '(tabs)/receipts': Empty,
    });

    expect(screen.getByLabelText('Start, Tab, 1 von 2')).toBeOnTheScreen();
    expect(screen.getByLabelText('Eigene Beschriftung')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Belege, Tab, 2 von 2')).toBeNull();
  });
});
