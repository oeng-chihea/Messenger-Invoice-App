import { useState } from 'react';
import { Tabs } from 'expo-router/js-tabs';
import { CreateProductSheet } from '@/features/products/components/CreateProductSheet';
import { notifyProductsUpdated } from '@/features/products/hooks/usePosProducts';
import { FloatingTabBar } from '@/shared/components/FloatingTabBar';
import { OrderSelectionProvider } from '@/shared/context/OrderSelectionContext';

export default function TabsLayout() {
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  return (
    <OrderSelectionProvider>
      <Tabs
        screenOptions={{
          headerShown: false,
        }}
        tabBar={(props) => (
          <FloatingTabBar {...props} onCenterAction={() => setIsCreateOpen(true)} />
        )}>
        <Tabs.Screen name="index" options={{ title: 'Home' }} />
        <Tabs.Screen name="products" options={{ title: 'Products' }} />
        <Tabs.Screen name="combos" options={{ title: 'Combos' }} />
        <Tabs.Screen name="customers" options={{ title: 'Customers' }} />
        <Tabs.Screen name="cart" options={{ title: 'Cart' }} />
        <Tabs.Screen name="front-store" options={{ title: 'Store' }} />
      </Tabs>

      <CreateProductSheet
        visible={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={notifyProductsUpdated}
      />
    </OrderSelectionProvider>
  );
}
