import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { color, radius, space } from '../../theme';
import { Text } from '../../ui';

type IconName = ComponentProps<typeof Feather>['name'];

// Route name -> label and icon. The order here is the order in the bar;
// the check-in action is inserted after the first half.
const TABS = [
  { name: 'index', label: 'noche', icon: 'moon' },
  { name: 'buscar', label: 'buscar', icon: 'search' },
  { name: 'listas', label: 'listas', icon: 'list' },
  { name: 'tu', label: 'tú', icon: 'user' },
] as const satisfies readonly { name: string; label: string; icon: IconName }[];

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
        onPress={onPress}
        style={styles.tab}
      >
        <Feather name={tab.icon} size={20} color={focused ? color.text : color.muted} />
        <Text variant="label" tone={focused ? 'text' : 'muted'}>
          {tab.label}
        </Text>
      </Pressable>
    );
  });

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, space.sm) }]}>
      {items.slice(0, 2)}
      <CheckInButton />
      {items.slice(2)}
    </View>
  );
}

// The record button: a white ring with the accent dot. Opens the camera
// over the tabs instead of switching tab.
function CheckInButton() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="check-in"
      onPress={() => router.push('/check-in')}
      style={styles.tab}
    >
      <View style={styles.ring}>
        <View style={styles.dot} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: color.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.line,
    paddingTop: space.sm,
  },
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
