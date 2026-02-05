import { Text, View } from "@/components/Themed";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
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

const { width, height } = Dimensions.get("window");

// Updated Types based on actual schema
interface Booking {
  id: string;
  customer_id: string;
  driver_id?: string;
  booking_type: "standard" | "tour";
  tour_package_id?: number;
  status:
    | "pending"
    | "accepted"
    | "arriving"
    | "ongoing"
    | "completed"
    | "cancelled";
  total_fare: number;
  created_at: string;
  origin_toda?: string;
  destination_brgy?: string;
  estimated_distance?: number;
  pickup_address?: string;
  dropoff_address?: string;
  payment_status: "pending" | "paid" | "failed" | "refunded";
  fare_matrix?: {
    origin_toda: string;
    destination_brgy: string;
    distance_category: string;
  };
  tour_packages?: {
    title: string;
    estimated_duration: string;
  };
  driver?: {
    full_name: string;
    phone_number: string;
  };
}

interface Stats {
  totalRides: number;
  totalTours: number;
  totalSpent: number;
  completedRides: number;
  completedTours: number;
}

export default function HistoryScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [filter, setFilter] = useState<"all" | "rides" | "tours">("all");
  const [stats, setStats] = useState<Stats>({
    totalRides: 0,
    totalTours: 0,
    totalSpent: 0,
    completedRides: 0,
    completedTours: 0,
  });
  const [userId, setUserId] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    getUserAndFetchBookings();
  }, []);

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    getUserAndFetchBookings().then(() => setRefreshing(false));
  }, []);

  async function getUserAndFetchBookings() {
    try {
      let currentUserId: string | null = null;

      // FIRST: Try AsyncStorage (like wallet.tsx does)
      const storedUserId = await AsyncStorage.getItem("user_id");
      console.log("Stored user ID from AsyncStorage:", storedUserId);

      if (storedUserId) {
        currentUserId = storedUserId;
        console.log("Using AsyncStorage user ID:", currentUserId);
      } else {
        // SECOND: Try Supabase Auth
        const { data: userData, error: authError } =
          await supabase.auth.getUser();

        if (authError || !userData.user) {
          console.log("No user found via Supabase Auth either");
          Alert.alert(
            "Authentication Required",
            "Please login to view history.",
          );
          router.push("/(auth)/login");
          return;
        }

        currentUserId = userData.user.id;
        console.log("Using Supabase Auth user ID:", currentUserId);
      }

      if (!currentUserId) {
        console.log("No user ID found at all");
        Alert.alert("Authentication Required", "Please login to view history.");
        router.push("/(auth)/login");
        return;
      }

      setUserId(currentUserId);

      // Now fetch bookings with this user ID
      await fetchBookings(currentUserId);
    } catch (error) {
      console.error("Error getting user:", error);
      Alert.alert("Authentication Required", "Please login to view history.");
      router.push("/(auth)/login");
    }
  }

  async function fetchBookings(userId: string) {
    try {
      setLoading(true);

      // Fetch bookings with driver info - using correct schema
      const { data, error } = await supabase
        .from("bookings")
        .select(
          `
          *,
          driver:driver_id (
            full_name,
            phone_number
          ),
          tour_packages:tour_package_id (
            title,
            estimated_duration
          )
        `,
        )
        .eq("customer_id", userId)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Supabase error:", error);
        throw error;
      }

      if (data) {
        // Transform the data to match our Booking interface
        const transformedBookings: Booking[] = data.map((booking: any) => ({
          ...booking,
          // Create fare_matrix object from booking fields
          fare_matrix: {
            origin_toda: booking.origin_toda || "Unknown",
            destination_brgy: booking.destination_brgy || "Unknown",
            distance_category: booking.estimated_distance
              ? `${booking.estimated_distance.toFixed(1)} km`
              : "Unknown",
          },
        }));

        setBookings(transformedBookings);
        calculateStats(transformedBookings);
      }
    } catch (error) {
      console.error("Error fetching bookings:", error);
      Alert.alert("Error", "Failed to load history. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function calculateStats(bookingsData: Booking[]) {
    const statsData: Stats = {
      totalRides: 0,
      totalTours: 0,
      totalSpent: 0,
      completedRides: 0,
      completedTours: 0,
    };

    bookingsData.forEach((booking) => {
      statsData.totalSpent += parseFloat(booking.total_fare?.toString() || "0");

      if (booking.booking_type === "standard") {
        statsData.totalRides++;
        if (booking.status === "completed") {
          statsData.completedRides++;
        }
      } else if (booking.booking_type === "tour") {
        statsData.totalTours++;
        if (booking.status === "completed") {
          statsData.completedTours++;
        }
      }
    });

    setStats(statsData);
  }

  function getStatusColor(status: string) {
    switch (status) {
      case "completed":
        return lushGreen;
      case "ongoing":
        return oceanBlue;
      case "arriving":
        return tealLight;
      case "accepted":
        return tropicalTeal;
      case "pending":
        return sunshineYellow;
      case "cancelled":
        return "#EF4444";
      default:
        return "#64748B";
    }
  }

  function getStatusIcon(status: string) {
    switch (status) {
      case "completed":
        return "checkmark-circle";
      case "ongoing":
        return "car-sport";
      case "arriving":
        return "location";
      case "accepted":
        return "checkmark";
      case "pending":
        return "time";
      case "cancelled":
        return "close-circle";
      default:
        return "help-circle";
    }
  }

  function formatDate(dateString: string) {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return "Today";
    } else if (diffDays === 1) {
      return "Yesterday";
    } else if (diffDays < 7) {
      return `${diffDays} days ago`;
    } else {
      return date.toLocaleDateString("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    }
  }

  function formatTime(dateString: string) {
    const date = new Date(dateString);
    return date.toLocaleTimeString("en-PH", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  }

  // For ride bookings, use pickup/dropoff addresses if available
  function getRouteInfo(item: Booking) {
    if (item.booking_type === "standard") {
      return {
        origin: item.pickup_address || item.origin_toda || "Unknown Origin",
        destination:
          item.dropoff_address ||
          item.destination_brgy ||
          "Unknown Destination",
      };
    }
    return { origin: "", destination: "" };
  }

  const filteredBookings = bookings.filter((booking) => {
    if (filter === "all") return true;
    if (filter === "rides") return booking.booking_type === "standard";
    if (filter === "tours") return booking.booking_type === "tour";
    return true;
  });

  const renderBookingItem = ({ item }: { item: Booking }) => {
    const routeInfo = getRouteInfo(item);

    return (
      <TouchableOpacity
        style={styles.bookingCard}
        activeOpacity={0.9}
        onPress={() => {
          if (item.booking_type === "standard") {
            Alert.alert(
              "Ride Details",
              `From: ${routeInfo.origin}\n` +
                `To: ${routeInfo.destination}\n` +
                `Fare: ₱${item.total_fare}\n` +
                `Status: ${item.status.charAt(0).toUpperCase() + item.status.slice(1)}\n` +
                `Payment: ${item.payment_status.charAt(0).toUpperCase() + item.payment_status.slice(1)}\n` +
                `Booked: ${formatDate(item.created_at)} at ${formatTime(item.created_at)}` +
                (item.driver ? `\nDriver: ${item.driver.full_name}` : ""),
            );
          } else {
            Alert.alert(
              "Tour Details",
              `Tour: ${item.tour_packages?.title || "Unknown Tour"}\n` +
                `Duration: ${item.tour_packages?.estimated_duration || "N/A"}\n` +
                `Price: ₱${item.total_fare}\n` +
                `Status: ${item.status.charAt(0).toUpperCase() + item.status.slice(1)}\n` +
                `Payment: ${item.payment_status.charAt(0).toUpperCase() + item.payment_status.slice(1)}\n` +
                `Booked: ${formatDate(item.created_at)} at ${formatTime(item.created_at)}` +
                (item.driver ? `\nDriver: ${item.driver.full_name}` : ""),
            );
          }
        }}
      >
        <View style={styles.bookingHeader}>
          <View style={styles.bookingType}>
            {item.booking_type === "standard" ? (
              <>
                <Ionicons
                  name="car-sport-outline"
                  size={20}
                  color={oceanBlue}
                />
                <Text style={[styles.bookingTypeText, { color: oceanBlue }]}>
                  Ride
                </Text>
              </>
            ) : (
              <>
                <Ionicons name="map-outline" size={20} color={tropicalTeal} />
                <Text style={[styles.bookingTypeText, { color: tropicalTeal }]}>
                  Tour
                </Text>
              </>
            )}
          </View>
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: `${getStatusColor(item.status)}15` },
            ]}
          >
            <Ionicons
              name={getStatusIcon(item.status)}
              size={14}
              color={getStatusColor(item.status)}
            />
            <Text
              style={[
                styles.statusText,
                { color: getStatusColor(item.status) },
              ]}
            >
              {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
            </Text>
          </View>
        </View>

        <View style={styles.bookingContent}>
          {item.booking_type === "standard" ? (
            <>
              <View style={styles.routeInfo}>
                <View style={styles.routePoint}>
                  <Ionicons
                    name="location-outline"
                    size={16}
                    color={oceanBlue}
                  />
                  <Text style={styles.routeText} numberOfLines={1}>
                    {routeInfo.origin}
                  </Text>
                </View>
                <View style={styles.routeLine} />
                <View style={styles.routePoint}>
                  <Ionicons name="location" size={16} color={tropicalTeal} />
                  <Text style={styles.routeText} numberOfLines={1}>
                    {routeInfo.destination}
                  </Text>
                </View>
              </View>
              {item.estimated_distance && (
                <Text style={styles.distanceText}>
                  {item.estimated_distance.toFixed(1)} km
                </Text>
              )}
            </>
          ) : (
            <>
              <Text style={styles.tourTitle}>
                {item.tour_packages?.title || "Tour Package"}
              </Text>
              <Text style={styles.tourDuration}>
                {item.tour_packages?.estimated_duration ||
                  "Duration not specified"}
              </Text>
            </>
          )}
        </View>

        <View style={styles.bookingFooter}>
          <View>
            <Text style={styles.dateLabel}>{formatDate(item.created_at)}</Text>
            <Text style={styles.timeLabel}>{formatTime(item.created_at)}</Text>
            {item.payment_status !== "paid" && (
              <Text
                style={[
                  styles.paymentStatus,
                  {
                    color:
                      item.payment_status === "pending"
                        ? sunshineYellow
                        : "#EF4444",
                  },
                ]}
              >
                {item.payment_status.toUpperCase()}
              </Text>
            )}
          </View>
          <View style={styles.priceContainer}>
            <Text style={styles.priceLabel}>Total</Text>
            <Text style={styles.price}>
              ₱{parseFloat(item.total_fare?.toString() || "0").toFixed(2)}
            </Text>
          </View>
        </View>

        {item.driver && (
          <View style={styles.driverInfo}>
            <Ionicons name="person-circle-outline" size={16} color="#64748B" />
            <Text style={styles.driverText}>
              Driver: {item.driver.full_name}
            </Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <LinearGradient
        colors={[oceanDeep, oceanBlue, tropicalTeal]}
        style={styles.loadingContainer}
      >
        <ActivityIndicator size="large" color={white} />
        <Text style={styles.loadingText}>Loading history...</Text>
      </LinearGradient>
    );
  }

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
          <Text style={styles.headerTitle}>History</Text>
          <Text style={styles.headerSubtitle}>Your ride and tour bookings</Text>
        </View>

        {/* Main Content */}
        <View style={styles.mainContent}>
          {/* Stats Overview */}
          <LinearGradient
            colors={[tealLight, tropicalTeal]}
            style={styles.statsCard}
          >
            <Text style={styles.statsTitle}>Travel Overview</Text>
            <View style={styles.statsGrid}>
              <View style={styles.statItem}>
                <Ionicons name="car-sport-outline" size={24} color={white} />
                <Text style={styles.statNumber}>{stats.totalRides}</Text>
                <Text style={styles.statLabel}>Total Rides</Text>
                <Text style={styles.statSubLabel}>
                  {stats.completedRides} completed
                </Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Ionicons name="map-outline" size={24} color={white} />
                <Text style={styles.statNumber}>{stats.totalTours}</Text>
                <Text style={styles.statLabel}>Tours Booked</Text>
                <Text style={styles.statSubLabel}>
                  {stats.completedTours} completed
                </Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Ionicons name="cash-outline" size={24} color={white} />
                <Text style={styles.statNumber}>
                  ₱{stats.totalSpent.toFixed(2)}
                </Text>
                <Text style={styles.statLabel}>Total Spent</Text>
                <Text style={styles.statSubLabel}>All bookings</Text>
              </View>
            </View>
          </LinearGradient>

          {/* Filter Tabs */}
          <View style={styles.filterContainer}>
            <TouchableOpacity
              style={[
                styles.filterTab,
                filter === "all" && styles.activeFilterTab,
              ]}
              onPress={() => setFilter("all")}
            >
              <Text
                style={[
                  styles.filterText,
                  filter === "all" && styles.activeFilterText,
                ]}
              >
                All Bookings
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.filterTab,
                filter === "rides" && styles.activeFilterTab,
              ]}
              onPress={() => setFilter("rides")}
            >
              <Ionicons
                name="car-sport-outline"
                size={16}
                color={filter === "rides" ? oceanBlue : "#64748B"}
              />
              <Text
                style={[
                  styles.filterText,
                  filter === "rides" && styles.activeFilterText,
                ]}
              >
                Rides
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.filterTab,
                filter === "tours" && styles.activeFilterTab,
              ]}
              onPress={() => setFilter("tours")}
            >
              <Ionicons
                name="map-outline"
                size={16}
                color={filter === "tours" ? tropicalTeal : "#64748B"}
              />
              <Text
                style={[
                  styles.filterText,
                  filter === "tours" && styles.activeFilterText,
                ]}
              >
                Tours
              </Text>
            </TouchableOpacity>
          </View>

          {/* Bookings List */}
          <View style={styles.bookingsSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recent Bookings</Text>
              <Text style={styles.sectionCount}>
                {filteredBookings.length}{" "}
                {filteredBookings.length === 1 ? "booking" : "bookings"}
              </Text>
            </View>

            {filteredBookings.length > 0 ? (
              <FlatList
                data={filteredBookings}
                renderItem={renderBookingItem}
                keyExtractor={(item) => item.id}
                scrollEnabled={false}
                contentContainerStyle={styles.bookingsList}
                showsVerticalScrollIndicator={false}
              />
            ) : (
              <View style={styles.emptyState}>
                <View style={styles.emptyIconContainer}>
                  <Ionicons name="calendar-outline" size={60} color="#E2E8F0" />
                </View>
                <Text style={styles.emptyTitle}>No bookings found</Text>
                <Text style={styles.emptyText}>
                  {filter === "all"
                    ? "You haven't made any bookings yet."
                    : `You haven't booked any ${filter} yet.`}
                </Text>
                <TouchableOpacity
                  style={styles.bookNowButton}
                  onPress={() => {
                    if (filter === "rides" || filter === "all") {
                      router.push("/(tabs)/booking");
                    } else {
                      router.push("/(tabs)/tours");
                    }
                  }}
                >
                  <Text style={styles.bookNowButtonText}>
                    {filter === "tours" ? "Browse Tours" : "Book a Ride"}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Status Legend - Updated for arriving status */}
            <View style={styles.legendContainer}>
              <Text style={styles.legendTitle}>Status Legend</Text>
              <View style={styles.legendGrid}>
                <View style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: sunshineYellow },
                    ]}
                  />
                  <Text style={styles.legendText}>Pending</Text>
                </View>
                <View style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: tropicalTeal },
                    ]}
                  />
                  <Text style={styles.legendText}>Accepted</Text>
                </View>
                <View style={styles.legendItem}>
                  <View
                    style={[styles.legendDot, { backgroundColor: tealLight }]}
                  />
                  <Text style={styles.legendText}>Arriving</Text>
                </View>
                <View style={styles.legendItem}>
                  <View
                    style={[styles.legendDot, { backgroundColor: oceanBlue }]}
                  />
                  <Text style={styles.legendText}>Ongoing</Text>
                </View>
                <View style={styles.legendItem}>
                  <View
                    style={[styles.legendDot, { backgroundColor: lushGreen }]}
                  />
                  <Text style={styles.legendText}>Completed</Text>
                </View>
                <View style={styles.legendItem}>
                  <View
                    style={[styles.legendDot, { backgroundColor: "#EF4444" }]}
                  />
                  <Text style={styles.legendText}>Cancelled</Text>
                </View>
              </View>
            </View>

            {/* Help Section */}
            <View style={styles.helpCard}>
              <View style={styles.helpIcon}>
                <Ionicons
                  name="help-circle-outline"
                  size={28}
                  color={oceanBlue}
                />
              </View>
              <View style={styles.helpContent}>
                <Text style={styles.helpTitle}>Need Help?</Text>
                <Text style={styles.helpText}>
                  Having issues with a booking? Contact our support team for
                  assistance.
                </Text>
                <TouchableOpacity
                  style={styles.contactButton}
                  onPress={() =>
                    Alert.alert(
                      "Support",
                      "Contact support at: support@tripgabay.com",
                    )
                  }
                >
                  <Ionicons name="chatbubble-outline" size={16} color={white} />
                  <Text style={styles.contactButtonText}>Contact Support</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          <View style={styles.spacer} />
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

// Styles remain exactly the same...
const styles = StyleSheet.create({
  gradientBackground: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    color: white,
    fontSize: 16,
    marginTop: 12,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 40,
  },
  header: {
    paddingTop: 60,
    paddingHorizontal: 24,
    paddingBottom: 20,
    backgroundColor: "transparent",
  },
  backButton: {
    position: "absolute",
    top: 60,
    left: 24,
    zIndex: 10,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 12,
    padding: 8,
  },
  headerTitle: {
    fontSize: 34,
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
    marginBottom: 20,
  },
  mainContent: {
    backgroundColor: white,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    paddingTop: 30,
    paddingBottom: 20,
    minHeight: height * 0.7,
  },
  statsCard: {
    marginHorizontal: 20,
    marginBottom: 25,
    padding: 24,
    borderRadius: 24,
    shadowColor: tropicalTeal,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 10,
  },
  statsTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: white,
    marginBottom: 20,
    textAlign: "center",
  },
  statsGrid: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "transparent",
  },
  statItem: {
    alignItems: "center",
    flex: 1,
    backgroundColor: "transparent",
  },
  statNumber: {
    fontSize: 28,
    fontWeight: "800",
    color: white,
    marginTop: 8,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 13,
    color: "rgba(255, 255, 255, 0.95)",
    fontWeight: "600",
    marginBottom: 2,
  },
  statSubLabel: {
    fontSize: 11,
    color: "rgba(255, 255, 255, 0.8)",
  },
  statDivider: {
    width: 1,
    height: 50,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
  },
  filterContainer: {
    flexDirection: "row",
    paddingHorizontal: 20,
    marginBottom: 20,
    backgroundColor: "transparent",
  },
  filterTab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    marginHorizontal: 4,
    borderRadius: 12,
    backgroundColor: lightGray,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  activeFilterTab: {
    backgroundColor: white,
    borderColor: oceanBlue,
    borderWidth: 2,
  },
  filterText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#64748B",
    marginLeft: 6,
  },
  activeFilterText: {
    color: oceanBlue,
  },
  bookingsSection: {
    paddingHorizontal: 20,
    backgroundColor: "transparent",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    backgroundColor: "transparent",
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: deepNavy,
  },
  sectionCount: {
    fontSize: 14,
    color: "#64748B",
    fontWeight: "500",
  },
  bookingsList: {
    paddingBottom: 10,
  },
  bookingCard: {
    backgroundColor: white,
    borderRadius: 20,
    marginBottom: 16,
    padding: 20,
    shadowColor: deepNavy,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  bookingHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    backgroundColor: "transparent",
  },
  bookingType: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: lightGray,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  bookingTypeText: {
    fontSize: 12,
    fontWeight: "700",
    marginLeft: 6,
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
    marginLeft: 4,
  },
  bookingContent: {
    backgroundColor: "transparent",
    marginBottom: 16,
  },
  routeInfo: {
    backgroundColor: "transparent",
    marginBottom: 8,
  },
  routePoint: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
    backgroundColor: "transparent",
  },
  routeText: {
    fontSize: 16,
    fontWeight: "600",
    color: deepNavy,
    marginLeft: 8,
    flex: 1,
  },
  routeLine: {
    height: 12,
    width: 2,
    backgroundColor: "#E2E8F0",
    marginLeft: 7,
    marginVertical: 2,
  },
  distanceText: {
    fontSize: 13,
    color: "#64748B",
    fontStyle: "italic",
  },
  tourTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 4,
  },
  tourDuration: {
    fontSize: 14,
    color: "#64748B",
  },
  bookingFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "transparent",
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  dateLabel: {
    fontSize: 13,
    color: "#64748B",
    marginBottom: 2,
  },
  timeLabel: {
    fontSize: 12,
    color: "#94A3B8",
  },
  paymentStatus: {
    fontSize: 10,
    fontWeight: "700",
    marginTop: 2,
    backgroundColor: "rgba(255, 209, 102, 0.1)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: "flex-start",
  },
  priceContainer: {
    alignItems: "flex-end",
    backgroundColor: "transparent",
  },
  priceLabel: {
    fontSize: 12,
    color: "#64748B",
    marginBottom: 2,
  },
  price: {
    fontSize: 24,
    fontWeight: "800",
    color: oceanBlue,
  },
  driverInfo: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: lightGray,
    padding: 12,
    borderRadius: 12,
    marginTop: 12,
  },
  driverText: {
    fontSize: 13,
    color: "#64748B",
    marginLeft: 8,
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 60,
    backgroundColor: lightGray,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "#E2E8F0",
    borderStyle: "dashed",
  },
  emptyIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: white,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: "#64748B",
    textAlign: "center",
    marginBottom: 24,
    paddingHorizontal: 40,
  },
  bookNowButton: {
    backgroundColor: oceanBlue,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
  },
  bookNowButtonText: {
    color: white,
    fontSize: 16,
    fontWeight: "700",
  },
  legendContainer: {
    backgroundColor: lightGray,
    borderRadius: 16,
    padding: 20,
    marginTop: 24,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  legendTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 16,
    textAlign: "center",
  },
  legendGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    backgroundColor: "transparent",
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    width: "48%",
    marginBottom: 12,
    backgroundColor: "transparent",
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  legendText: {
    fontSize: 12,
    color: "#64748B",
  },
  helpCard: {
    flexDirection: "row",
    backgroundColor: lightGray,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  helpIcon: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: "rgba(26, 115, 232, 0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  helpContent: {
    flex: 1,
    backgroundColor: "transparent",
  },
  helpTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 8,
  },
  helpText: {
    fontSize: 14,
    color: "#64748B",
    lineHeight: 20,
    marginBottom: 16,
  },
  contactButton: {
    backgroundColor: oceanBlue,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    alignSelf: "flex-start",
  },
  contactButtonText: {
    color: white,
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 8,
  },
  spacer: {
    height: 40,
    backgroundColor: "transparent",
  },
});
