import React from 'react';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Tabs } from 'expo-router';
import { Image, StyleSheet } from 'react-native';

function TabBarIcon(props: {
  name: React.ComponentProps<typeof FontAwesome>['name'];
  color: string;
}) {
  return <FontAwesome size={22} style={{ marginBottom: -3 }} {...props} />;
}

export default function TabLayout() {
  const brandBlue = '#1D63B4'; 
  const brandGold = '#EBC351'; 

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: brandGold,
        tabBarInactiveTintColor: brandBlue,
        
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1,
          borderTopColor: '#F2F2F2',
          height: 65,
          paddingBottom: 10,
          paddingTop: 5,
        },

        headerStyle: {
          backgroundColor: '#FFFFFF',
          elevation: 0,
          shadowOpacity: 0,
          borderBottomWidth: 1,
          borderBottomColor: '#F2F2F2',
        },

        headerTitleAlign: 'center',
        headerTitle: () => (
          <Image
            source={require('../../assets/images/tripgabay-logo.png')}
            style={styles.headerLogo}
          />
        ),
      }}>
      
      {/* 1. Home */}
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color }) => <TabBarIcon name="th-large" color={color} />,
        }}
      />

      {/* 2. NEW: Booking (The Ride Engine) */}
      <Tabs.Screen
        name="booking"
        options={{
          title: 'Book Ride',
          tabBarIcon: ({ color }) => <TabBarIcon name="motorcycle" color={color} />,
        }}
      />

      {/* 3. Explorer (Map) */}
      <Tabs.Screen
        name="map"
        options={{
          title: 'Explorer',
          tabBarIcon: ({ color }) => <TabBarIcon name="map-marker" color={color} />,
        }}
      />

      {/* 4. Wallet */}
      <Tabs.Screen
        name="wallet"
        options={{
          title: 'Wallet',
          tabBarIcon: ({ color }) => <TabBarIcon name="credit-card" color={color} />,
        }}
      />

      {/* 5. Account */}
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Account',
          tabBarIcon: ({ color }) => <TabBarIcon name="user" color={color} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerLogo: {
    width: 120,
    height: 35,
    resizeMode: 'contain',
  },
});