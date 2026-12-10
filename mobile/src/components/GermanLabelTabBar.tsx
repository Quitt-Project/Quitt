import { BottomTabBar, type BottomTabBarProps } from 'expo-router/tabs';

// React Navigation builds the VoiceOver label of a tab from an English
// template ("Start, tab, 1 of 5"). The German VoiceOver voice spells "tab"
// letter by letter, so this tab bar passes a German label with the same
// position instead, e.g. "Start, Tab, 1 von 5". Position and total come from
// the real tab state, so adding or reordering tabs needs no change here.
// A screen can still set its own tabBarAccessibilityLabel; that label wins.
export default function GermanLabelTabBar(props: BottomTabBarProps) {
  const { routes } = props.state;
  const descriptors = Object.fromEntries(
    routes.map((route, index) => {
      const descriptor = props.descriptors[route.key];
      const title = descriptor.options.title ?? route.name;
      const label = `${title}, Tab, ${index + 1} von ${routes.length}`;
      return [
        route.key,
        {
          ...descriptor,
          options: {
            ...descriptor.options,
            tabBarAccessibilityLabel: descriptor.options.tabBarAccessibilityLabel ?? label,
          },
        },
      ];
    }),
  );
  return <BottomTabBar {...props} descriptors={descriptors} />;
}
