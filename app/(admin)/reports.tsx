import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Dimensions,
    RefreshControl,
    ScrollView,
    StyleSheet, Text, TouchableOpacity, View
} from "react-native"; // Use regular react-native View instead of Themed View

// Ocean-inspired blue theme
const oceanBlue = "#1A73E8";
const oceanDeep = "#0D47A1";
const tropicalTeal = "#00B4D8";
const sunshineYellow = "#FFD166";
const lushGreen = "#06D6A0";
const deepNavy = "#0A2463";
const lightGray = "#F8F9FA";
const white = "#FFFFFF";
const tourismPurple = "#8B5CF6";
const revenueGold = "#F59E0B";
const errorRed = "#EF4444";

const { width } = Dimensions.get("window");

// Type definitions
interface TrendData {
  labels: string[];
  data: number[];
}

interface PopularItem {
  name: string;
  count: number;
}

interface TopDriver {
  name: string;
  earnings: number;
  bookings: number;
}

interface ReportsData {
  totalBookings: number;
  totalRevenue: number;
  platformRevenue: number;
  completedBookings: number;
  cancelledBookings: number;
  pendingBookings: number;
  activeDrivers: number;
  totalDrivers: number;
  verifiedDrivers: number;
  registeredUsers: number;
  newUsers: number;
  tourismBookings: number;
  standardBookings: number;
  todaysBookings: number;
  todaysRevenue: number;
  popularToda: PopularItem;
  popularDestination: PopularItem;
  topDriver: TopDriver;
  totalWalletBalance: number;
  averageBookingValue: number;
  bookingTrends: TrendData;
  revenueTrends: TrendData;
}

// Safe wrapper component
const SafeView = (props: any) => {
  const { children, ...otherProps } = props;
  return <View {...otherProps}>{children}</View>;
};

export default function ReportsScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<
    "today" | "week" | "month" | "year" | "all"
  >("month");
  const [reports, setReports] = useState<ReportsData>({
    totalBookings: 0,
    totalRevenue: 0,
    platformRevenue: 0,
    completedBookings: 0,
    cancelledBookings: 0,
    pendingBookings: 0,
    activeDrivers: 0,
    totalDrivers: 0,
    verifiedDrivers: 0,
    registeredUsers: 0,
    newUsers: 0,
    tourismBookings: 0,
    standardBookings: 0,
    todaysBookings: 0,
    todaysRevenue: 0,
    popularToda: { name: "", count: 0 },
    popularDestination: { name: "", count: 0 },
    topDriver: { name: "", earnings: 0, bookings: 0 },
    totalWalletBalance: 0,
    averageBookingValue: 0,
    bookingTrends: { labels: [], data: [] },
    revenueTrends: { labels: [], data: [] },
  });

  useEffect(() => {
    fetchReports();
  }, [selectedPeriod]);

  const getDateRange = () => {
    const now = new Date();
    const start = new Date();

    switch (selectedPeriod) {
      case "today":
        start.setHours(0, 0, 0, 0);
        break;
      case "week":
        start.setDate(now.getDate() - 7);
        break;
      case "month":
        start.setMonth(now.getMonth() - 1);
        break;
      case "year":
        start.setFullYear(now.getFullYear() - 1);
        break;
      case "all":
        return { start: null, end: null };
    }

    return { start: start.toISOString(), end: now.toISOString() };
  };

  async function fetchReports() {
    setRefreshing(true);
    setLoading(true);
    try {
      const dateRange = getDateRange();

      // Fetch basic data only to avoid errors
      const [bookingsData, driversData, usersData] = await Promise.all([
        fetchBookingsData(dateRange),
        fetchDriversData(),
        fetchUsersData(dateRange),
      ]);

      setReports({
        totalBookings: bookingsData.totalBookings,
        totalRevenue: 0,
        platformRevenue: 0,
        completedBookings: bookingsData.completedBookings,
        cancelledBookings: bookingsData.cancelledBookings,
        pendingBookings: bookingsData.pendingBookings,
        activeDrivers: driversData.activeDrivers,
        totalDrivers: driversData.totalDrivers,
        verifiedDrivers: driversData.verifiedDrivers,
        registeredUsers: usersData.totalUsers,
        newUsers: usersData.newUsers,
        tourismBookings: 0,
        standardBookings: 0,
        todaysBookings: 0,
        todaysRevenue: 0,
        popularToda: { name: "", count: 0 },
        popularDestination: { name: "", count: 0 },
        topDriver: { name: "", earnings: 0, bookings: 0 },
        totalWalletBalance: 0,
        averageBookingValue: 0,
        bookingTrends: { labels: [], data: [] },
        revenueTrends: { labels: [], data: [] },
      });
    } catch (error) {
      console.error("Error fetching reports:", error);
      Alert.alert("Error", "Failed to load reports");
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }

  async function fetchBookingsData(dateRange: any) {
    let query = supabase.from("bookings").select("id, status, created_at");

    if (dateRange.start) {
      query = query.gte("created_at", dateRange.start);
    }
    if (dateRange.end) {
      query = query.lte("created_at", dateRange.end);
    }

    const { data, error } = await query;

    if (error) throw error;

    const totalBookings = data?.length || 0;
    const completedBookings =
      data?.filter((b) => b.status === "completed").length || 0;
    const cancelledBookings =
      data?.filter((b) => b.status === "cancelled").length || 0;
    const pendingBookings =
      data?.filter((b) => b.status === "pending").length || 0;

    return {
      totalBookings,
      completedBookings,
      cancelledBookings,
      pendingBookings,
    };
  }

  async function fetchDriversData() {
    const { data: totalData, error: totalError } = await supabase
      .from("profiles")
      .select("id, is_verified")
      .eq("role", "driver");

    const { data: activeData, error: activeError } = await supabase
      .from("driver_details")
      .select("id")
      .eq("is_available", true);

    if (totalError || activeError) throw totalError || activeError;

    const verifiedDrivers =
      totalData?.filter((driver) => driver.is_verified).length || 0;

    return {
      totalDrivers: totalData?.length || 0,
      activeDrivers: activeData?.length || 0,
      verifiedDrivers,
    };
  }

  async function fetchUsersData(dateRange: any) {
    let query = supabase.from("profiles").select("id, created_at");

    if (dateRange.start) {
      query = query.gte("created_at", dateRange.start);
    }

    const { data, error } = await query;

    if (error) throw error;

    // Get today's new users
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const newUsers =
      data?.filter((user) => new Date(user.created_at) >= today).length || 0;

    return {
      totalUsers: data?.length || 0,
      newUsers,
    };
  }

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    fetchReports().then(() => setRefreshing(false));
  }, []);

  const StatCard = ({
    title,
    value,
    icon,
    color = oceanBlue,
    showCurrency = false,
    showPlus = false,
  }: {
    title: string;
    value: number | string;
    icon: string;
    color?: string;
    showCurrency?: boolean;
    showPlus?: boolean;
  }) => (
    <SafeView style={styles.statCard}>
      <SafeView
        style={[styles.statIconContainer, { backgroundColor: `${color}15` }]}
      >
        <Ionicons name={icon as any} size={24} color={color} />
      </SafeView>
      <SafeView style={styles.statContent}>
        <Text style={styles.statValue}>
          {showPlus && typeof value === "number" && value > 0 ? "+" : ""}
          {showCurrency
            ? `₱${typeof value === "number" ? value.toFixed(2) : value}`
            : value.toString()}
        </Text>
        <Text style={styles.statTitle}>{title}</Text>
      </SafeView>
    </SafeView>
  );

  const PeriodSelector = () => (
    <SafeView style={styles.periodSelector}>
      {(["today", "week", "month", "year", "all"] as const).map((period) => (
        <TouchableOpacity
          key={period}
          style={[
            styles.periodButton,
            selectedPeriod === period && styles.periodButtonActive,
          ]}
          onPress={() => setSelectedPeriod(period)}
        >
          <Text
            style={[
              styles.periodButtonText,
              selectedPeriod === period && styles.periodButtonTextActive,
            ]}
          >
            {period.charAt(0).toUpperCase() + period.slice(1)}
          </Text>
        </TouchableOpacity>
      ))}
    </SafeView>
  );

  const TopPerformerCard = ({
    title,
    name,
    value,
    secondaryValue,
    icon,
  }: {
    title: string;
    name: string;
    value: number;
    secondaryValue?: number;
    icon: string;
  }) => (
    <SafeView style={styles.topPerformerCard}>
      <SafeView style={styles.topPerformerHeader}>
        <Ionicons name={icon as any} size={20} color={deepNavy} />
        <Text style={styles.topPerformerTitle}>{title}</Text>
      </SafeView>
      <Text style={styles.topPerformerName} numberOfLines={1}>
        {name}
      </Text>
      {value > 0 && (
        <Text style={styles.topPerformerValue}>
          {title.includes("TODA") || title.includes("Destination")
            ? `${value} rides`
            : `₱${value.toFixed(2)}`}
        </Text>
      )}
      {secondaryValue && secondaryValue > 0 && (
        <Text style={styles.topPerformerSecondary}>
          {secondaryValue} bookings
        </Text>
      )}
    </SafeView>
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
        <SafeView style={styles.headerSection}>
          <SafeView style={styles.headerTextContainer}>
            <Text style={styles.greeting}>Analytics Dashboard</Text>
            <Text style={styles.subtitle}>
              Real-time insights and performance metrics
            </Text>
          </SafeView>
        </SafeView>

        {/* Period Selector */}
        <SafeView style={styles.periodSection}>
          <Text style={styles.periodLabel}>Viewing data for:</Text>
          <PeriodSelector />
        </SafeView>

        {/* Main Content */}
        <SafeView style={styles.mainContent}>
          {loading ? (
            <SafeView style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={oceanBlue} />
              <Text style={styles.loadingText}>Loading analytics...</Text>
            </SafeView>
          ) : (
            <>
              {/* Today's Stats */}
              <SafeView style={styles.sectionHeader}>
                <Ionicons name="today" size={24} color={oceanBlue} />
                <Text style={styles.sectionTitle}>Today's Overview</Text>
              </SafeView>

              <SafeView style={styles.statsGrid}>
                <StatCard
                  title="Total Bookings"
                  value={reports.totalBookings}
                  icon="receipt"
                  color={deepNavy}
                />
                <StatCard
                  title="Completed"
                  value={reports.completedBookings}
                  icon="checkmark-circle"
                  color={lushGreen}
                />
                <StatCard
                  title="New Users"
                  value={reports.newUsers}
                  icon="person-add"
                  color={tropicalTeal}
                  showPlus
                />
              </SafeView>

              {/* Driver Stats */}
              <SafeView style={styles.sectionHeader}>
                <Ionicons name="car-sport" size={24} color={oceanBlue} />
                <Text style={styles.sectionTitle}>Driver Statistics</Text>
              </SafeView>

              <SafeView style={styles.statsGrid}>
                <StatCard
                  title="Total Drivers"
                  value={reports.totalDrivers}
                  icon="people"
                  color={oceanBlue}
                />
                <StatCard
                  title="Active Drivers"
                  value={reports.activeDrivers}
                  icon="flash"
                  color={lushGreen}
                />
                <StatCard
                  title="Verified Drivers"
                  value={reports.verifiedDrivers}
                  icon="shield-checkmark"
                  color={tourismPurple}
                />
              </SafeView>

              {/* Booking Stats */}
              <SafeView style={styles.sectionHeader}>
                <Ionicons name="stats-chart" size={24} color={deepNavy} />
                <Text style={styles.sectionTitle}>Booking Statistics</Text>
              </SafeView>

              <SafeView style={styles.statsGrid}>
                <StatCard
                  title="Total Bookings"
                  value={reports.totalBookings}
                  icon="receipt"
                  color={deepNavy}
                />
                <StatCard
                  title="Completed"
                  value={reports.completedBookings}
                  icon="checkmark-circle"
                  color={lushGreen}
                />
                <StatCard
                  title="Cancelled"
                  value={reports.cancelledBookings}
                  icon="close-circle"
                  color={errorRed}
                />
                <StatCard
                  title="Pending"
                  value={reports.pendingBookings}
                  icon="time"
                  color={sunshineYellow}
                />
              </SafeView>

              {/* Platform Users */}
              <SafeView style={styles.sectionHeader}>
                <Ionicons name="people" size={24} color={tropicalTeal} />
                <Text style={styles.sectionTitle}>Platform Users</Text>
              </SafeView>

              <SafeView style={styles.statsGrid}>
                <StatCard
                  title="Total Users"
                  value={reports.registeredUsers}
                  icon="people"
                  color={tropicalTeal}
                />
                <StatCard
                  title="New Users Today"
                  value={reports.newUsers}
                  icon="person-add"
                  color={lushGreen}
                  showPlus
                />
              </SafeView>
            </>
          )}

          <SafeView style={styles.spacer} />
        </SafeView>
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
    paddingTop: 60,
    paddingHorizontal: 24,
    paddingBottom: 20,
    backgroundColor: "transparent",
  },
  headerTextContainer: {
    backgroundColor: "transparent",
  },
  greeting: {
    fontSize: 32,
    fontWeight: "800",
    color: white,
    marginBottom: 8,
    textShadowColor: "rgba(0, 0, 0, 0.2)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  subtitle: {
    fontSize: 16,
    color: white,
    opacity: 0.9,
    fontWeight: "500",
  },
  periodSection: {
    paddingHorizontal: 24,
    paddingBottom: 20,
    backgroundColor: "transparent",
  },
  periodLabel: {
    fontSize: 14,
    color: white,
    marginBottom: 12,
    fontWeight: "600",
  },
  periodSelector: {
    flexDirection: "row",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 12,
    padding: 4,
  },
  periodButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    borderRadius: 8,
  },
  periodButtonActive: {
    backgroundColor: white,
  },
  periodButtonText: {
    fontSize: 12,
    fontWeight: "600",
    color: "rgba(255, 255, 255, 0.9)",
  },
  periodButtonTextActive: {
    color: oceanBlue,
  },
  mainContent: {
    backgroundColor: white,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    paddingTop: 30,
    paddingBottom: 20,
    minHeight: 600,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    marginBottom: 20,
    backgroundColor: "transparent",
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: deepNavy,
    marginLeft: 12,
  },
  loadingContainer: {
    alignItems: "center",
    justifyContent: "center",
    padding: 40,
    backgroundColor: "transparent",
  },
  loadingText: {
    fontSize: 16,
    color: deepNavy,
    marginTop: 16,
    fontWeight: "600",
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 20,
    marginBottom: 25,
    gap: 12,
    backgroundColor: "transparent",
  },
  statCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: lightGray,
    borderRadius: 16,
    padding: 16,
    flex: 1,
    minWidth: width / 2 - 34,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  statIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  statContent: {
    flex: 1,
    backgroundColor: "transparent",
  },
  statValue: {
    fontSize: 22,
    fontWeight: "800",
    color: deepNavy,
    marginBottom: 4,
  },
  statTitle: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "600",
  },
  topPerformersGrid: {
    flexDirection: "row",
    paddingHorizontal: 20,
    marginBottom: 25,
    gap: 12,
    backgroundColor: "transparent",
  },
  topPerformerCard: {
    flex: 1,
    backgroundColor: lightGray,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  topPerformerHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    backgroundColor: "transparent",
  },
  topPerformerTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: deepNavy,
    marginLeft: 8,
  },
  topPerformerName: {
    fontSize: 16,
    fontWeight: "800",
    color: deepNavy,
    marginBottom: 8,
  },
  topPerformerValue: {
    fontSize: 14,
    fontWeight: "700",
    color: revenueGold,
    marginBottom: 4,
  },
  topPerformerSecondary: {
    fontSize: 12,
    color: "#64748B",
  },
  spacer: {
    height: 40,
    backgroundColor: "transparent",
  },
});
