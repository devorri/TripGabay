import React from 'react';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Tabs } from 'expo-router';
import { Image, View, StyleSheet } from 'react-native';

import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

/**
 * TabBarIcon Component
 * Uses FontAwesome for clean, vector-based navigation icons.
 */
function TabBarIcon(props: {
  name: React.ComponentProps<typeof FontAwesome>['name'];
  color: string;
}) {
  return <FontAwesome size={24} style={{ marginBottom: -3 }} {...props} />;
}

export default function TabLayout() {
  const colorScheme = useColorScheme();

  // Branding Colors from your Logo
  const brandBlue = '#1D63B4'; // Navy/Blue from logo background
  const brandGold = '#EBC351'; // Golden Yellow from logo tricycle

  return (
    <Tabs
      screenOptions={{
        // Using the Golden Yellow for active icons and Navy for text
        tabBarActiveTintColor: brandGold,
        tabBarInactiveTintColor: brandBlue,
        
        // Tab Bar Styling (Dominant White)
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1,
          borderTopColor: '#F2F2F2',
          height: 65,
          paddingBottom: 10,
          paddingTop: 5,
        },

        // Header Styling (Light Style)
        headerStyle: {
          backgroundColor: '#FFFFFF',
          elevation: 0, // Remove shadow for Android
          shadowOpacity: 0, // Remove shadow for iOS
          borderBottomWidth: 1,
          borderBottomColor: '#F2F2F2',
        },

        // Center the Logo in the Header
        headerTitleAlign: 'center',
        headerTitle: () => (
          <Image
            source={require('../../assets/images/tripgabay-logo.png')}
            style={styles.headerLogo}
          />
        ),
      }}>
      
      {/* 1. Home Screen (Fare Selection & Tours) */}
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color }) => <TabBarIcon name="home" color={color} />,
        }}
      />

      {/* 2. Map Screen (Real-time Driver Tracking) */}
      <Tabs.Screen
        name="map"
        options={{
          title: 'Explorer',
          tabBarIcon: ({ color }) => <TabBarIcon name="map" color={color} />,
        }}
      />

      {/* 3. Wallet Screen (Balance & Transactions) */}
      <Tabs.Screen
        name="wallet"
        options={{
          title: 'Wallet',
          tabBarIcon: ({ color }) => <TabBarIcon name="money" color={color} />,
        }}
      />

      {/* 4. Profile Screen (User Settings & Verification) */}
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Account',
          tabBarIcon: ({ color }) => <TabBarIcon name="user-circle" color={color} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerLogo: {
    width: 120,
    height: 40,
    resizeMode: 'contain',
  },
});