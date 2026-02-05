import { Text, View } from "@/components/Themed";
import { supabase } from "@/lib/supabase";
import { FontAwesome, Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Dimensions,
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
const tourismPurple = "#8B5CF6";

const { width } = Dimensions.get("window");

// Type for Ionicons names
type IoniconsName = React.ComponentProps<typeof Ionicons>["name"];

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    totalEarnings: 0,
    activeTrips: 0,
    onlineDrivers: 0,
    pendingApprovals: 0,
    pendingTourismPass: 0,
    tourismDrivers: 0,
    totalUsers: 0,
  });
  const [todaStats, setTodaStats] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();

  useEffect(() => {
    fetchLiveStats();
  }, []);

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    fetchLiveStats().then(() => setRefreshing(false));
  }, []);

  async function fetchLiveStats() {
    try {
      // Fetch all data in parallel
      const [
        { count: driversCount },
        { count: pendingCount },
        { count: pendingTourismCount },
        { count: tourismDriversCount },
        { count: allTripsCount }, // Changed from activeTripsCount to allTripsCount
        { count: totalUsersCount },
        { data: commissions },
        { data: todaBookings },
      ] = await Promise.all([
        // 1. Online Drivers
        supabase
          .from("driver_details")
          .select("*", { count: "exact", head: true })
          .eq("is_available", true),

        // 2. Pending Driver Approvals
        supabase
          .from("profiles")
          .select("*", { count: "exact", head: true })
          .eq("role", "driver")
          .eq("is_verified", false),

        // 3. Pending Tourism Pass Approvals
        supabase
          .from("driver_details")
          .select("*", { count: "exact", head: true })
          .eq("tourism_pass", true)
          .eq("tourism_pass_verified", false),

        // 4. Verified Tourism Drivers
        supabase
          .from("driver_details")
          .select("*", { count: "exact", head: true })
          .eq("tourism_pass_verified", true),

        // 5. ALL TRIPS (count all bookings regardless of status)
        supabase.from("bookings").select("*", { count: "exact", head: true }), // Removed the .eq("status", "ongoing") filter

        // 6. Total Users
        supabase.from("profiles").select("*", { count: "exact", head: true }),

        // 7. Total Revenue from Commissions
        supabase.from("commissions").select("total_fare"),

        // 8. TODA Performance Stats with dates
        supabase
          .from("bookings")
          .select("total_fare, origin_toda, status, created_at")
          .eq("status", "completed"),
      ]);

      // Calculate total revenue from commissions
      const totalRevenue =
        commissions?.reduce(
          (sum, item) => sum + parseFloat(item.total_fare?.toString() || "0"),
          0,
        ) || 0;

      // Calculate REAL TODA stats with monthly comparison
      const todaData: Record<
        string,
        {
          revenue: number;
          count: number;
          lastMonthRevenue: number;
          currentMonthRevenue: number;
          trips: number;
        }
      > = {};

      const now = new Date();
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();
      const lastMonth = currentMonth === 0 ? 11 : currentMonth - 1;
      const lastMonthYear = currentMonth === 0 ? currentYear - 1 : currentYear;

      todaBookings?.forEach((booking) => {
        if (booking.origin_toda) {
          const toda = booking.origin_toda;
          const bookingDate = new Date(booking.created_at);
          const bookingMonth = bookingDate.getMonth();
          const bookingYear = bookingDate.getFullYear();
          const revenue = parseFloat(booking.total_fare?.toString() || "0");

          if (!todaData[toda]) {
            todaData[toda] = {
              revenue: 0,
              count: 0,
              lastMonthRevenue: 0,
              currentMonthRevenue: 0,
              trips: 0,
            };
          }

          // Total revenue and count
          todaData[toda].revenue += revenue;
          todaData[toda].trips += 1;

          // Categorize by month for growth calculation
          if (bookingMonth === currentMonth && bookingYear === currentYear) {
            todaData[toda].currentMonthRevenue += revenue;
            todaData[toda].count += 1;
          } else if (
            bookingMonth === lastMonth &&
            bookingYear === lastMonthYear
          ) {
            todaData[toda].lastMonthRevenue += revenue;
          }
        }
      });

      // Convert to array, calculate growth, and sort
      const todaStatsArray = Object.entries(todaData)
        .map(([name, stats]) => {
          // Calculate growth percentage
          let growth = 0;
          if (stats.lastMonthRevenue > 0) {
            growth =
              ((stats.currentMonthRevenue - stats.lastMonthRevenue) /
                stats.lastMonthRevenue) *
              100;
          } else if (stats.currentMonthRevenue > 0) {
            growth = 100; // New revenue this month
          }

          return {
            name,
            revenue: stats.revenue,
            trips: stats.trips,
            growth: Math.round(growth),
            currentMonthRevenue: stats.currentMonthRevenue,
            lastMonthRevenue: stats.lastMonthRevenue,
          };
        })
        .sort((a, b) => b.revenue - a.revenue);

      setStats({
        totalEarnings: totalRevenue,
        activeTrips: allTripsCount || 0, // Now shows total count of all bookings
        onlineDrivers: driversCount || 0,
        pendingApprovals: pendingCount || 0,
        pendingTourismPass: pendingTourismCount || 0,
        tourismDrivers: tourismDriversCount || 0,
        totalUsers: totalUsersCount || 0,
      });

      setTodaStats(todaStatsArray);

      console.log("Dashboard stats updated:", {
        totalRevenue,
        totalUsers: totalUsersCount,
        allTripsCount: allTripsCount,
        todaStats: todaStatsArray,
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  }

  const QuickStatCard = ({
    icon,
    value,
    label,
    color = oceanBlue,
    onPress,
  }: {
    icon: IoniconsName;
    value: number | string;
    label: string;
    color?: string;
    onPress?: () => void;
  }) => (
    <TouchableOpacity
      style={styles.quickStatCard}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <LinearGradient
        colors={[`${color}15`, `${color}08`]}
        style={styles.quickStatGradient}
      >
        <View style={[styles.iconContainer, { backgroundColor: `${color}20` }]}>
          <Ionicons name={icon} size={24} color={color} />
        </View>
        <Text style={styles.quickStatValue}>{value}</Text>
        <Text style={styles.quickStatLabel}>{label}</Text>
      </LinearGradient>
    </TouchableOpacity>
  );

  const TODACard = ({ rank, name, revenue, trips, growth }: any) => (
    <TouchableOpacity style={styles.todaCard} activeOpacity={0.7}>
      <View style={styles.todaRank}>
        <Text style={styles.rankText}>#{rank}</Text>
      </View>
      <View style={styles.todaInfo}>
        <Text style={styles.todaName}>{name}</Text>
        <Text style={styles.todaRevenue}>
          ₱{revenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
        </Text>
        <Text style={styles.todaTrips}>{trips} completed trips</Text>
      </View>
      <View style={styles.todaGrowth}>
        <Ionicons
          name={growth >= 0 ? "trending-up" : "trending-down"}
          size={16}
          color={growth >= 0 ? lushGreen : "#EF4444"}
        />
        <Text
          style={[
            styles.growthText,
            { color: growth >= 0 ? lushGreen : "#EF4444" },
          ]}
        >
          {growth >= 0 ? "+" : ""}
          {growth}%
        </Text>
      </View>
    </TouchableOpacity>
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
        {/* Header Section */}
        <View style={styles.headerSection}>
          {/* Decorative Admin Icons */}
          <View style={styles.decorativeIcons}>
            <FontAwesome
              name="dashboard"
              size={40}
              color="rgba(255, 255, 255, 0.15)"
              style={styles.icon1}
            />
            <FontAwesome
              name="bar-chart"
              size={36}
              color="rgba(255, 255, 255, 0.12)"
              style={styles.icon2}
            />
            <FontAwesome
              name="line-chart"
              size={32}
              color="rgba(255, 255, 255, 0.15)"
              style={styles.icon3}
            />
            <FontAwesome
              name="money"
              size={38}
              color="rgba(255, 255, 255, 0.12)"
              style={styles.icon4}
            />
            <FontAwesome
              name="shield"
              size={34}
              color="rgba(255, 255, 255, 0.15)"
              style={styles.icon5}
            />
            <FontAwesome
              name="rocket"
              size={30}
              color="rgba(255, 255, 255, 0.12)"
              style={styles.icon6}
            />
          </View>

          <View style={styles.headerTextContainer}>
            <Text style={styles.greeting}>Admin Dashboard 📊</Text>
            <Text style={styles.subtitle}>
              Monitor and manage TripGabay operations
            </Text>
          </View>
        </View>

        {/* Main Content */}
        <View style={styles.mainContent}>
          {/* Total Revenue Hero Card */}
          <TouchableOpacity
            style={styles.heroCard}
            activeOpacity={0.9}
            onPress={() => router.push("/reports")}
          >
            <LinearGradient
              colors={[oceanDeep, oceanBlue]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.heroGradient}
            >
              <View style={styles.heroContent}>
                <View style={styles.heroIcon}>
                  <FontAwesome name="money" size={40} color={white} />
                </View>
                <View style={styles.heroText}>
                  <Text style={styles.heroLabel}>Total Revenue</Text>
                  <Text style={styles.heroAmount}>
                    ₱
                    {stats.totalEarnings.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                    })}
                  </Text>
                  <View style={styles.badge}>
                    <FontAwesome name="arrow-up" size={12} color={white} />
                    <Text style={styles.badgeText}>All-time Revenue</Text>
                  </View>
                </View>
              </View>
            </LinearGradient>
          </TouchableOpacity>

          {/* Quick Stats Grid */}
          <View style={styles.quickStatsSection}>
            <Text style={styles.sectionTitle}>Quick Overview</Text>
            <View style={styles.quickStatsGrid}>
              <QuickStatCard
                icon="car"
                value={stats.onlineDrivers}
                label="Online Drivers"
                color={tropicalTeal}
                onPress={() => router.push("/drivers")}
              />
              <QuickStatCard
                icon="time"
                value={stats.pendingApprovals}
                label="Driver Approvals"
                color={sunshineYellow}
                onPress={() => router.push("/approvals")}
              />
              <QuickStatCard
                icon="star"
                value={stats.pendingTourismPass}
                label="Tourism Pending"
                color={tourismPurple}
                onPress={() => router.push("/approvals")}
              />
              <QuickStatCard
                icon="navigate"
                value={stats.activeTrips}
                label="Trips"
                color={lushGreen}
                onPress={() => router.push("/trips")}
              />
              <QuickStatCard
                icon="ribbon"
                value={stats.tourismDrivers}
                label="Tour Guides"
                color="#8B5CF6"
                onPress={() => router.push("/drivers")}
              />
              <QuickStatCard
                icon="person"
                value={stats.totalUsers}
                label="Total Users"
                color={oceanBlue}
                onPress={() => router.push("/users")}
              />
            </View>
          </View>

          {/* TODA Performance Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>TODA Performance</Text>
              <TouchableOpacity onPress={() => router.push("/reports")}>
                <Text style={styles.viewAll}>View Details →</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.todaList}>
              {todaStats.length > 0 ? (
                todaStats
                  .slice(0, 3)
                  .map((toda, index) => (
                    <TODACard
                      key={toda.name}
                      rank={index + 1}
                      name={toda.name}
                      revenue={toda.revenue}
                      trips={toda.trips}
                      growth={toda.growth}
                    />
                  ))
              ) : (
                <>
                  {/* Default TODAs from your schema when no data */}
                  <TODACard
                    rank={1}
                    name="TIBAGAN"
                    revenue={0}
                    trips={0}
                    growth={0}
                  />
                  <TODACard
                    rank={2}
                    name="MALAMIG"
                    revenue={0}
                    trips={0}
                    growth={0}
                  />
                  <TODACard
                    rank={3}
                    name="POBLACION"
                    revenue={0}
                    trips={0}
                    growth={0}
                  />
                </>
              )}
            </View>

            {/* TODA Summary */}
            {todaStats.length > 0 && (
              <View style={styles.todaSummary}>
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>Top TODA</Text>
                  <Text style={styles.summaryValue}>
                    {todaStats[0]?.name || "N/A"}
                  </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>Total Revenue</Text>
                  <Text style={styles.summaryValue}>
                    ₱
                    {todaStats
                      .reduce((sum, toda) => sum + toda.revenue, 0)
                      .toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                      })}
                  </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>Avg. Growth</Text>
                  <Text style={styles.summaryValue}>
                    {Math.round(
                      todaStats.reduce((sum, toda) => sum + toda.growth, 0) /
                        todaStats.length,
                    )}
                    %
                  </Text>
                </View>
              </View>
            )}
          </View>

          {/* Quick Actions */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Quick Actions</Text>
            <View style={styles.actionsGrid}>
              {[
                {
                  icon: "document-text",
                  title: "Reports",
                  color: oceanBlue,
                  onPress: () => router.push("/(admin)/reports"),
                },
                {
                  icon: "people",
                  title: "Approvals",
                  color: tropicalTeal,
                  onPress: () => router.push("/(admin)/approvals"),
                },
                {
                  icon: "car",
                  title: "Drivers",
                  color: lushGreen,
                  onPress: () => console.log("Drivers"),
                },
                {
                  icon: "settings",
                  title: "Profile",
                  color: sunshineYellow,
                  onPress: () => router.push("/(admin)/profile"),
                },
              ].map((action, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.quickAction}
                  activeOpacity={0.9}
                  onPress={action.onPress}
                >
                  <View
                    style={[
                      styles.actionIcon,
                      { backgroundColor: `${action.color}20` },
                    ]}
                  >
                    <Ionicons
                      name={action.icon as IoniconsName}
                      size={28}
                      color={action.color}
                    />
                  </View>
                  <Text style={styles.actionTitle}>{action.title}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Download Report Button */}
          <TouchableOpacity
            style={styles.reportBtn}
            activeOpacity={0.8}
            onPress={() => router.push("/(admin)/reports")}
          >
            <LinearGradient
              colors={[tealLight, tropicalTeal]}
              style={styles.reportBtnGradient}
            >
              <Ionicons name="analytics" size={20} color={white} />
              <Text style={styles.reportBtnText}>View Detailed Analytics</Text>
              <Ionicons name="chevron-forward" size={20} color={white} />
            </LinearGradient>
          </TouchableOpacity>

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
  headerSection: {
    paddingTop: 50,
    paddingBottom: 40,
    paddingHorizontal: 24,
    backgroundColor: "transparent",
  },
  decorativeIcons: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 200,
    backgroundColor: "transparent",
  },
  icon1: { position: "absolute", left: 30, top: 40 },
  icon2: { position: "absolute", right: 40, top: 30 },
  icon3: { position: "absolute", left: width * 0.3, top: 80 },
  icon4: { position: "absolute", right: width * 0.25, top: 100 },
  icon5: { position: "absolute", left: 20, top: 130 },
  icon6: { position: "absolute", right: 20, top: 140 },
  headerTextContainer: {
    backgroundColor: "transparent",
    alignItems: "center",
  },
  greeting: {
    fontSize: 36,
    fontWeight: "800",
    color: white,
    marginBottom: 12,
    textAlign: "center",
    textShadowColor: "rgba(0, 0, 0, 0.2)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  subtitle: {
    fontSize: 18,
    color: white,
    lineHeight: 24,
    textAlign: "center",
    opacity: 0.95,
    fontWeight: "500",
  },
  mainContent: {
    backgroundColor: white,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    paddingTop: 30,
    paddingBottom: 20,
    minHeight: 800,
  },
  heroCard: {
    marginHorizontal: 20,
    marginBottom: 25,
    borderRadius: 24,
    overflow: "hidden",
    shadowColor: oceanDeep,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 15,
  },
  heroGradient: {
    padding: 25,
    borderRadius: 24,
  },
  heroContent: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  heroIcon: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 16,
    padding: 12,
    marginRight: 20,
  },
  heroText: {
    flex: 1,
    backgroundColor: "transparent",
  },
  heroLabel: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.9)",
    marginBottom: 4,
    fontWeight: "600",
  },
  heroAmount: {
    fontSize: 36,
    fontWeight: "800",
    color: white,
    marginBottom: 12,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: "flex-start",
  },
  badgeText: {
    color: white,
    fontSize: 12,
    fontWeight: "700",
    marginLeft: 6,
  },
  quickStatsSection: {
    paddingHorizontal: 20,
    marginBottom: 25,
    backgroundColor: "transparent",
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 15,
  },
  quickStatsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    backgroundColor: "transparent",
  },
  quickStatCard: {
    width: "31%",
    marginBottom: 12,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  quickStatGradient: {
    padding: 16,
    alignItems: "center",
  },
  iconContainer: {
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  quickStatValue: {
    fontSize: 20,
    fontWeight: "800",
    color: deepNavy,
    marginBottom: 2,
  },
  quickStatLabel: {
    fontSize: 11,
    color: "#64748B",
    fontWeight: "600",
    textAlign: "center",
  },
  section: {
    paddingHorizontal: 20,
    marginBottom: 25,
    backgroundColor: "transparent",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
    backgroundColor: "transparent",
  },
  viewAll: {
    color: oceanBlue,
    fontSize: 14,
    fontWeight: "600",
  },
  todaList: {
    backgroundColor: "transparent",
  },
  todaCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: lightGray,
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  todaRank: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: oceanBlue,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  rankText: {
    color: white,
    fontSize: 16,
    fontWeight: "800",
  },
  todaInfo: {
    flex: 1,
    backgroundColor: "transparent",
  },
  todaName: {
    fontSize: 15,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 4,
  },
  todaRevenue: {
    fontSize: 14,
    color: "#64748B",
    fontWeight: "600",
  },
  todaTrips: {
    fontSize: 12,
    color: "#94A3B8",
    marginTop: 2,
  },
  todaGrowth: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  growthText: {
    fontSize: 13,
    fontWeight: "700",
    marginLeft: 4,
  },
  todaSummary: {
    flexDirection: "row",
    backgroundColor: lightGray,
    borderRadius: 16,
    padding: 16,
    marginTop: 10,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  summaryItem: {
    flex: 1,
    alignItems: "center",
    backgroundColor: "transparent",
  },
  summaryDivider: {
    width: 1,
    backgroundColor: "#CBD5E1",
    marginHorizontal: 8,
  },
  summaryLabel: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "600",
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: "700",
    color: deepNavy,
  },
  actionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    backgroundColor: "transparent",
  },
  quickAction: {
    width: "48%",
    alignItems: "center",
    backgroundColor: lightGray,
    borderRadius: 16,
    padding: 20,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  actionIcon: {
    width: 60,
    height: 60,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  actionTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: deepNavy,
  },
  reportBtn: {
    marginHorizontal: 20,
    marginBottom: 25,
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: tropicalTeal,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 10,
  },
  reportBtnGradient: {
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  reportBtnText: {
    color: white,
    fontSize: 16,
    fontWeight: "700",
    marginHorizontal: 12,
  },
  spacer: {
    height: 40,
    backgroundColor: "transparent",
  },
});
