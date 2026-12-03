import { AccessibilityInfo } from 'react-native';

// High priority on iOS: a normal announcement is often cut off by VoiceOver's own
// feedback right after a button press, so errors would not be read out.
export function announce(message: string) {
  AccessibilityInfo.announceForAccessibilityWithOptions(message, {
    priority: 'high',
  });
}
