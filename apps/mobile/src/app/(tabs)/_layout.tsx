import { t } from '@previa/core';
import { router } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { color, radius, space } from '../../theme';
import { Icon, Text, type IconName } from '../../ui';

// Route name -> label and icon. The order here is the order in the bar;
// the check-in action is inserted after the first half.
const TABS = [
  { name: 'index', label: 'night', icon: 'night' },
  { name: 'buscar', label: 'search', icon: 'search' },
  { name: 'listas', label: 'lists', icon: 'lists' },
  { name: 'tu', label: 'you', icon: 'you' },
] as const satisfies readonly { name: string; label: keyof typeof t.tabs; icon: IconName }[];

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: color.bg } }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} />
      ))}
    </Tabs>
  );
}

function TabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const focusedKey = state.routes[state.index]?.key;
  const items = TABS.map((tab) => {
    const route = state.routes.find((r) => r.name === tab.name);
    if (!route) throw new Error(`tab route "${tab.name}" has no screen file`);
    const focused = route.key === focusedKey;
    const onPress = () => {
      const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (!focused && !event.defaultPrevented) navigateToTab(route.key);
    };
    return (
      <Pressable
        key={tab.name}
        testID={`tab-${tab.name}`}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        aria-selected={focused}
        onPress={onPress}
        style={styles.tab}
      >
        <Icon name={tab.icon} tone={focused ? 'text' : 'muted'} />
        {/* Like the system tab bar, the labels grow only a little with large text and never overlap. */}
        <Text variant="label" tone={focused ? 'text' : 'muted'} numberOfLines={1} maxFontSizeMultiplier={1.5}>
          {t.tabs[tab.label]}
        </Text>
      </Pressable>
    );
  });

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, space.sm) }]}>
      {/* A tablist may only own tabs, so the check-in button sits over a gap in the middle instead of inside it. */}
      <View style={styles.row}>
        <View style={styles.row} accessibilityRole="tablist">
          {items.slice(0, 2)}
          <View style={styles.tab} aria-hidden importantForAccessibility="no-hide-descendants" />
          {items.slice(2)}
        </View>
        <CheckInButton />
      </View>
    </View>
  );
}

// The record button: a white ring with the accent dot. Opens the camera
// over the tabs instead of switching tab.
function CheckInButton() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t.common.checkIn}
      onPress={() => router.push('/check-in')}
      style={[styles.tab, styles.middle]}
    >
      <View style={styles.ring}>
        <View style={styles.dot} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: color.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.line,
    paddingTop: space.sm,
  },
  row: { flex: 1, flexDirection: 'row' },
  // Over the empty fifth slot of the tablist: the slots are flex 1 each, so it is the 40–60 % band.
  middle: { position: 'absolute', top: 0, bottom: 0, left: '40%', width: '20%' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xs, minHeight: 48 },
  ring: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: color.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 14, height: 14, borderRadius: radius.full, backgroundColor: color.accent },
});
