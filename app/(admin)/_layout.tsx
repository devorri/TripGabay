import { FontAwesome } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import React from "react";

const brandBlue = "#1D63B4";
const brandRed = "#D32F2F";

export default function AdminLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: brandBlue,
        tabBarInactiveTintColor: "#999",

        // Tab Bar: Dominant White & Clean
        tabBarStyle: {
          backgroundColor: "#FFFFFF",
          height: 65,
          borderTopWidth: 1,
          borderTopColor: "#F2F2F2",
          paddingBottom: 10,
          paddingTop: 5,
        },

        // Header: Matching the Light Style across the app
        headerStyle: {
          backgroundColor: "#FFFFFF",
          elevation: 0,
          shadowOpacity: 0,
          borderBottomWidth: 1,
          borderBottomColor: "#F2F2F2",
        },
        headerTitleStyle: {
          color: brandBlue,
          fontWeight: "800",
          fontSize: 18,
        },
        headerTitleAlign: "center",
      }}
    >
      {/* 1. Dashboard / Stats */}
      <Tabs.Screen
        name="index"
        options={{
          title: "System Stats",
          tabBarIcon: ({ color }) => (
            <FontAwesome name="bar-chart" size={22} color={color} />
          ),
        }}
      />

      {/* 2. Driver Approvals */}
      <Tabs.Screen
        name="approvals"
        options={{
          title: "Verification",
          tabBarIcon: ({ color }) => (
            <FontAwesome name="check-square-o" size={22} color={color} />
          ),
        }}
      />

      {/* 3. Fare Matrix Management */}
      <Tabs.Screen
        name="fares"
        options={{
          title: "Fare Matrix",
          tabBarIcon: ({ color }) => (
            <FontAwesome name="map-signs" size={22} color={color} />
          ),
        }}
      />

      {/* 4. Admin Profile */}
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color }) => (
            <FontAwesome name="user-circle" size={22} color={color} />
          ),
        }}
      />

      {/* Hide these screens from tab navigation */}
      <Tabs.Screen
        name="trips"
        options={{
          href: null, // This hides it from the tab bar
          headerShown: false,
        }}
      />

      <Tabs.Screen
        name="drivers"
        options={{
          href: null,
          headerShown: false,
        }}
      />

      <Tabs.Screen
        name="users"
        options={{
          href: null,
          headerShown: false,
        }}
      />

      <Tabs.Screen
        name="reports"
        options={{
          href: null,
          headerShown: false,
        }}
      />
    </Tabs>
  );
}
