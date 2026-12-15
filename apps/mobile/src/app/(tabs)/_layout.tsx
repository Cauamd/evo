import { Tabs } from 'expo-router';

import { BarraAbas } from '@/ui/casca/BarraAbas';

/** Abas principais: Início, Vendas e Clientes. O (+) e o Mais da barra abrem folhas (`CascaProvider`). */
export default function AbasLayout() {
  return (
    <Tabs tabBar={(props) => <BarraAbas {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: '#0a0b1e' } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="vendas" />
      <Tabs.Screen name="clientes" />
    </Tabs>
  );
}
