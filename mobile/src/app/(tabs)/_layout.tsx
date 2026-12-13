import { Tabs } from 'expo-router/tabs';

import { TabBar } from '@/components/TabBar';
import { C } from '@/theme';

export default function TabLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="plan" />
      <Tabs.Screen name="food" />
      <Tabs.Screen name="exercises" />
      <Tabs.Screen name="progress" />
    </Tabs>
  );
}
