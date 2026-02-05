import { Text, View } from "@/components/Themed";
import { supabase } from "@/lib/supabase";
import { FontAwesome, Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Dimensions,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from "react-native";

// Ocean-inspired blue theme
const oceanBlue = "#1A73E8";
const oceanDeep = "#0D47A1";
const tropicalTeal = "#00B4D8";
const tealLight = "#4CC9F0";
const sunshineYellow = "#FFD166";
const lushGreen = "#06D6A0";
const deepNavy = "#0A2463";
const lightGray = "#F8F9FA";
const white = "#FFFFFF";

const { width } = Dimensions.get("window");

export default function AdminProfileScreen() {
  const [profile, setProfile] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [adminStats, setAdminStats] = useState({
    totalUsers: 0,
    totalDrivers: 0,
    totalBookings: 0,
    totalRevenue: 0,
  });
  const router = useRouter();

  useEffect(() => {
    checkUserAndFetchProfile();
  }, []);

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    checkUserAndFetchProfile().then(() => setRefreshing(false));
  }, []);

  // Check if user is logged in via AsyncStorage
  const checkUserAndFetchProfile = async () => {
    try {
      const userId = await AsyncStorage.getItem("user_id");
      const userEmail = await AsyncStorage.getItem("user_email");
      const userName = await AsyncStorage.getItem("user_name");

      console.log("Admin stored data:", { userId, userEmail, userName });

      if (!userId) {
        console.log("No admin user found in storage, redirecting to login");
        router.replace("/(auth)/login");
        return;
      }

      // Fetch profile data from database
      await fetchAdminProfile(userId);
      await fetchAdminStats();
    } catch (error) {
      console.error("Error checking admin user:", error);
      Alert.alert("Session Error", "Please login again");
      router.replace("/(auth)/login");
    }
  };

  async function fetchAdminProfile(userId: string) {
    try {
      console.log("Fetching admin profile for user ID:", userId);

      // Fetch profile data from profiles table
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .single();

      if (profileError) {
        console.error("Error fetching admin profile:", profileError);
        // If profile doesn't exist, create a basic one from stored data
        const userEmail = await AsyncStorage.getItem("user_email");
        const userName = await AsyncStorage.getItem("user_name");
        const phoneNumber = await AsyncStorage.getItem("user_phone");

        const basicProfile = {
          id: userId,
          full_name: userName || "Admin User",
          email: userEmail || "",
          phone_number: phoneNumber || "",
          role: "admin",
          is_verified: true,
          data_privacy_consent: true,
          created_at: new Date().toISOString(),
        };

        console.log("Using basic admin profile from storage:", basicProfile);
        setProfile(basicProfile);
      } else if (profileData) {
        console.log("Admin profile data from database:", profileData);
        setProfile(profileData);
      }
    } catch (error) {
      console.error("Error fetching admin profile:", error);
      Alert.alert("Error", "Failed to load admin profile data");
    }
  }

  async function fetchAdminStats() {
    try {
      // Fetch total users
      const { count: totalUsers } = await supabase
        .from("profiles")
        .select("*", { count: "exact", head: true });

      // Fetch total drivers
      const { count: totalDrivers } = await supabase
        .from("profiles")
        .select("*", { count: "exact", head: true })
        .eq("role", "driver");

      // Fetch total bookings
      const { count: totalBookings } = await supabase
        .from("bookings")
        .select("*", { count: "exact", head: true });

      // Fetch total revenue from COMMISSIONS table (not transactions)
      const { data: commissions } = await supabase
        .from("commissions")
        .select("total_fare");

      const totalRevenue =
        commissions?.reduce(
          (sum, item) => sum + parseFloat(item.total_fare?.toString() || "0"),
          0,
        ) || 0;

      setAdminStats({
        totalUsers: totalUsers || 0,
        totalDrivers: totalDrivers || 0,
        totalBookings: totalBookings || 0,
        totalRevenue: totalRevenue,
      });
    } catch (error) {
      console.error("Error fetching admin stats:", error);
    }
  }

  const handleLogout = async () => {
    Alert.alert("Logout", "Are you sure you want to logout from admin panel?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          // Clear stored user data
          await AsyncStorage.multiRemove([
            "user_id",
            "user_email",
            "user_name",
            "user_phone",
            "user_role",
          ]);
          router.replace("/(auth)/login");
        },
      },
    ]);
  };

  const handleEditProfile = () => {
    Alert.prompt(
      "Edit Profile",
      "Enter your new name:",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Save",
          onPress: async (newName: string | undefined) => {
            if (!newName || newName.trim() === "") {
              Alert.alert("Error", "Name cannot be empty");
              return;
            }

            try {
              const { error } = await supabase
                .from("profiles")
                .update({ full_name: newName.trim() })
                .eq("id", profile.id);

              if (error) {
                console.error("Error updating profile:", error);
                Alert.alert("Error", "Failed to update profile");
              } else {
                // Update local state
                setProfile({ ...profile, full_name: newName.trim() });
                // Update AsyncStorage
                await AsyncStorage.setItem("user_name", newName.trim());
                Alert.alert("Success", "Profile updated successfully!");
              }
            } catch (error) {
              console.error("Error updating profile:", error);
              Alert.alert("Error", "Failed to update profile");
            }
          },
        },
      ],
      "plain-text",
      profile?.full_name || "",
    );
  };

  const handleChangePassword = () => {
    Alert.prompt(
      "Change Password",
      "Enter your new password (min. 6 characters):",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Change",
          onPress: async (newPassword: string | undefined) => {
            if (!newPassword || newPassword.length < 6) {
              Alert.alert("Error", "Password must be at least 6 characters");
              return;
            }

            try {
              const { error } = await supabase
                .from("profiles")
                .update({ password: newPassword })
                .eq("id", profile.id);

              if (error) {
                console.error("Error changing password:", error);
                Alert.alert("Error", "Failed to change password");
              } else {
                Alert.alert("Success", "Password changed successfully!");
              }
            } catch (error) {
              console.error("Error changing password:", error);
              Alert.alert("Error", "Failed to change password");
            }
          },
        },
      ],
      "secure-text",
    );
  };

  const MenuItem = ({
    icon,
    title,
    subtitle,
    showBorder = true,
    onPress,
    color = oceanBlue,
  }: {
    icon: string;
    title: string;
    subtitle?: string;
    showBorder?: boolean;
    onPress: () => void;
    color?: string;
  }) => (
    <TouchableOpacity
      style={[styles.menuItem, showBorder && styles.borderBottom]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={[styles.iconContainer, { backgroundColor: `${color}15` }]}>
        <FontAwesome name={icon as any} size={20} color={color} />
      </View>
      <View style={styles.menuTextContainer}>
        <Text style={styles.menuTitle}>{title}</Text>
        {subtitle && <Text style={styles.menuSubtitle}>{subtitle}</Text>}
      </View>
      <Ionicons name="chevron-forward" size={22} color="#CBD5E1" />
    </TouchableOpacity>
  );

  const StatCard = ({
    icon,
    value,
    label,
    color,
  }: {
    icon: string;
    value: string | number;
    label: string;
    color: string;
  }) => (
    <View
      style={[
        styles.statCard,
        { backgroundColor: `${color}15`, borderColor: `${color}30` },
      ]}
    >
      <FontAwesome name={icon as any} size={20} color={color} />
      <Text style={[styles.statCardValue, { color }]}>{value}</Text>
      <Text style={styles.statCardLabel}>{label}</Text>
    </View>
  );

  return (
    <LinearGradient
      colors={[oceanDeep, oceanBlue, tropicalTeal]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.gradientBackground}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[white]}
            tintColor={white}
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={24} color={white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Admin Profile</Text>
          <Text style={styles.headerSubtitle}>System Administrator</Text>
        </View>

        {/* Main Content */}
        <View style={styles.mainContent}>
          {/* Admin Profile Card */}
          <View style={styles.profileCard}>
            <View style={styles.profileHeader}>
              <View style={styles.imageWrapper}>
                <Image
                  source={{
                    uri:
                      profile?.profile_photo_url ||
                      "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=400&auto=format&fit=crop",
                  }}
                  style={styles.profileImage}
                />
                <View style={styles.adminBadge}>
                  <FontAwesome name="shield" size={12} color={white} />
                </View>
              </View>

              <View style={styles.profileInfo}>
                <Text style={styles.userName}>
                  {profile?.full_name || "Admin User"}
                </Text>
                <Text style={styles.userEmail}>
                  {profile?.email ||
                    profile?.phone_number ||
                    "admin@tripgabay.com"}
                </Text>

                <View style={styles.badgeRow}>
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: `${lushGreen}15` },
                    ]}
                  >
                    <FontAwesome
                      name="check-circle"
                      size={12}
                      color={lushGreen}
                    />
                    <Text style={[styles.statusText, { color: lushGreen }]}>
                      Super Admin
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Admin Stats Grid */}
            <View style={styles.statsGrid}>
              <StatCard
                icon="users"
                value={adminStats.totalUsers}
                label="Total Users"
                color={oceanBlue}
              />
              <StatCard
                icon="car"
                value={adminStats.totalDrivers}
                label="Drivers"
                color={tropicalTeal}
              />
              <StatCard
                icon="file-text-o"
                value={adminStats.totalBookings}
                label="Bookings"
                color={lushGreen}
              />
              <StatCard
                icon="money"
                value={`₱${adminStats.totalRevenue.toLocaleString()}`}
                label="Revenue"
                color={sunshineYellow}
              />
            </View>
          </View>

          {/* Quick Actions Section */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Quick Actions</Text>

            {/* Refresh Data */}
            <MenuItem
              icon="refresh"
              title="Refresh Data"
              subtitle="Update all statistics and information"
              onPress={onRefresh}
              color={tropicalTeal}
            />

            {/* View All Users */}
            <MenuItem
              icon="users"
              title="All Users"
              subtitle="View complete user database"
              onPress={() => router.push("/(admin)/users")}
              color={oceanBlue}
            />

            {/* Driver Management */}
            <MenuItem
              icon="car"
              title="Driver Management"
              subtitle="Manage driver approvals and status"
              onPress={() => router.push("/(admin)/drivers")}
              color={lushGreen}
            />

            {/* System Info */}
            <MenuItem
              icon="info-circle"
              title="System Information"
              subtitle="App version and technical details"
              onPress={() =>
                Alert.alert(
                  "System Information",
                  "TripGabay Admin v1.0.0\n\n" +
                    `Total Users: ${adminStats.totalUsers}\n` +
                    `Total Drivers: ${adminStats.totalDrivers}\n` +
                    `Total Bookings: ${adminStats.totalBookings}\n` +
                    `Total Revenue: ₱${adminStats.totalRevenue.toLocaleString()}\n\n` +
                    `Admin ID: ${profile?.id?.substring(0, 8)}...\n` +
                    `Last Login: ${new Date().toLocaleDateString()}`,
                )
              }
              color="#8B5CF6"
              showBorder={false}
            />
          </View>

          {/* Account Section */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Account</Text>

            {/* Edit Profile - NOW WORKING */}
            <MenuItem
              icon="user"
              title="Edit Profile"
              subtitle="Update your admin profile information"
              onPress={handleEditProfile}
              color={oceanBlue}
            />

            {/* Change Password - NOW WORKING */}
            <MenuItem
              icon="lock"
              title="Change Password"
              subtitle="Update your login password"
              onPress={handleChangePassword}
              color={sunshineYellow}
              showBorder={true}
            />

            {/* Logout */}
            <MenuItem
              icon="sign-out"
              title="Logout"
              subtitle="Sign out from admin panel"
              onPress={handleLogout}
              color="#EF4444"
              showBorder={false}
            />
          </View>

          {/* Footer Info */}
          <View style={styles.versionContainer}>
            <Text style={styles.versionText}>TripGabay Admin v1.0.0</Text>
            <Text style={styles.copyrightText}>
              © 2024 TripGabay. All rights reserved.
            </Text>
          </View>

          <View style={styles.spacer} />
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradientBackground: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 40,
  },
  header: {
    paddingTop: 80,
    paddingHorizontal: 24,
    paddingBottom: 30,
    backgroundColor: "transparent",
    alignItems: "center",
  },
  backButton: {
    position: "absolute",
    top: 80,
    left: 24,
    zIndex: 10,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 12,
    padding: 8,
  },
  headerTitle: {
    fontSize: 36,
    fontWeight: "800",
    color: white,
    textAlign: "center",
    marginBottom: 8,
    textShadowColor: "rgba(0, 0, 0, 0.2)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  headerSubtitle: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.9)",
    textAlign: "center",
  },
  mainContent: {
    backgroundColor: white,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    paddingTop: 30,
    paddingBottom: 20,
  },
  profileCard: {
    backgroundColor: lightGray,
    marginHorizontal: 20,
    marginBottom: 25,
    padding: 25,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: deepNavy,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  profileHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    backgroundColor: "transparent",
  },
  imageWrapper: {
    position: "relative",
    marginRight: 20,
  },
  profileImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 4,
    borderColor: white,
    backgroundColor: "#E2E8F0",
  },
  adminBadge: {
    position: "absolute",
    top: -5,
    right: -5,
    backgroundColor: oceanBlue,
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: white,
    shadowColor: oceanBlue,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  profileInfo: {
    flex: 1,
    backgroundColor: "transparent",
  },
  userName: {
    fontSize: 24,
    fontWeight: "800",
    color: deepNavy,
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 14,
    color: "#64748B",
    marginBottom: 12,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
    flexWrap: "wrap",
    gap: 8,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "700",
    marginLeft: 6,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    backgroundColor: "transparent",
    gap: 12,
  },
  statCard: {
    width: "48%",
    alignItems: "center",
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
  },
  statCardValue: {
    fontSize: 24,
    fontWeight: "800",
    marginTop: 8,
    marginBottom: 4,
  },
  statCardLabel: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "600",
    textAlign: "center",
  },
  section: {
    marginBottom: 25,
    backgroundColor: "transparent",
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#64748B",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginLeft: 20,
    marginBottom: 12,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 20,
    backgroundColor: "transparent",
  },
  borderBottom: {
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  menuTextContainer: {
    flex: 1,
    backgroundColor: "transparent",
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 2,
  },
  menuSubtitle: {
    fontSize: 13,
    color: "#94A3B8",
  },
  versionContainer: {
    alignItems: "center",
    marginTop: 10,
    backgroundColor: "transparent",
  },
  versionText: {
    fontSize: 12,
    color: "#94A3B8",
    marginBottom: 4,
    fontWeight: "700",
  },
  copyrightText: {
    fontSize: 11,
    color: "#CBD5E1",
    marginBottom: 4,
  },
  spacer: {
    height: 40,
    backgroundColor: "transparent",
  },
});
