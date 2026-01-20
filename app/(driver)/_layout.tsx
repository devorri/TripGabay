import React from 'react';
import { Tabs } from 'expo-router';
import { FontAwesome } from '@expo/vector-icons';

const brandBlue = '#1D63B4';
const brandGold = '#EBC351';

export default function DriverLayout() {
  return (
    <Tabs screenOptions={{
      tabBarActiveTintColor: brandGold,
      tabBarInactiveTintColor: brandBlue,
      tabBarStyle: { backgroundColor: '#FFFFFF', height: 65 },
      headerStyle: { backgroundColor: '#FFFFFF' },
      headerTitleStyle: { color: brandBlue, fontWeight: 'bold' },
    }}>
      {/* 1. Dashboard: Toggle Availability (Go Online/Offline) */}
      <Tabs.Screen name="index" options={{ 
        title: 'Duty', 
        tabBarIcon: ({ color }) => <FontAwesome name="toggle-on" size={24} color={color} /> 
      }} />

      {/* 2. Orders: List of pending/ongoing bookings */}
      <Tabs.Screen name="orders" options={{ 
        title: 'Trips', 
        tabBarIcon: ({ color }) => <FontAwesome name="list-ul" size={24} color={color} /> 
      }} />

      {/* 3. Earnings: Daily/Weekly total from transactions */}
      <Tabs.Screen name="earnings" options={{ 
        title: 'Earnings', 
        tabBarIcon: ({ color }) => <FontAwesome name="money" size={24} color={color} /> 
      }} />

      {/* 4. Settings: Vehicle & License info */}
      <Tabs.Screen name="settings" options={{ 
        title: 'Profile', 
        tabBarIcon: ({ color }) => <FontAwesome name="id-card" size={24} color={color} /> 
      }} />
    </Tabs>
  );
}