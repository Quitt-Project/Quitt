import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import TabLayout from '@/app/(tabs)/_layout';

const Empty = () => null;

async function renderTabs() {
  return renderRouter(
    {
      '(tabs)/_layout': TabLayout,
      '(tabs)/index': Empty,
      '(tabs)/receipts': Empty,
      '(tabs)/scan-button': Empty,
      '(tabs)/deadlines': Empty,
      '(tabs)/profile': Empty,
    },
    { initialUrl: '/' },
  );
}

const TAB_LABELS = [
  'Start, Tab, 1 von 5',
  'Belege, Tab, 2 von 5',
  'Beleg erfassen, Tab, 3 von 5',
  'Fristen, Tab, 4 von 5',
  'Profil, Tab, 5 von 5',
];

describe('Tab bar accessibility', () => {
  test('every tab is a button with its label', async () => {
    await renderTabs();

    for (const label of TAB_LABELS) {
      expect(screen.getByRole('button', { name: label })).toBeOnTheScreen();
    }
  });
  test('only the first tab is selected at the start', async () => {
    await renderTabs();

    expect(screen.getByRole('button', { name: TAB_LABELS[0] })).toBeSelected();
    for (const label of TAB_LABELS.slice(1)) {
      expect(screen.getByRole('button', { name: label })).not.toBeSelected();
    }
  });

  test('pressing a tab moves the selected state to it', async () => {
    await renderTabs();

    await fireEvent.press(screen.getByRole('button', { name: TAB_LABELS[1] }));

    expect(screen.getByRole('button', { name: TAB_LABELS[1] })).toBeSelected();
    expect(screen.getByRole('button', { name: TAB_LABELS[0] })).not.toBeSelected();
  });

  test('the camera button is a button and keeps its hint', async () => {
    await renderTabs();

    const camera = screen.getByRole('button', { name: TAB_LABELS[2] });

    expect(camera).toHaveProp('accessibilityRole', 'button');
    expect(camera).toHaveProp('accessibilityHint', 'Öffnet Beleg erfassen mit Foto und Formular');
  });
});
