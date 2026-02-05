import { Text, View } from "@/components/Themed";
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
    StyleSheet,
    TouchableOpacity,
} from "react-native";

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
const warningOrange = "#FB923C";
const errorRed = "#EF4444";

const { width } = Dimensions.get("window");

type TripStatus =
  | "pending"
  | "accepted"
  | "arriving"
  | "ongoing"
  | "completed"
  | "cancelled";

export default function TripsScreen() {
  const [trips, setTrips] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<TripStatus | "all">("all");
  const [selectedTrip, setSelectedTrip] = useState<any>(null);
  const [actionModalVisible, setActionModalVisible] = useState(false);

  useEffect(() => {
    fetchTrips();
  }, [filter]);

  async function fetchTrips() {
    setRefreshing(true);
    setLoading(true);
    try {
      let query = supabase
        .from("bookings")
        .select(
          `
          *,
          customer:profiles!bookings_customer_id_fkey(full_name, phone_number),
          driver:profiles!bookings_driver_id_fkey(full_name, phone_number)
        `,
        )
        .order("created_at", { ascending: false });

      if (filter !== "all") {
        query = query.eq("status", filter);
      }

      const { data, error } = await query;

      if (error) {
        console.error("Error fetching trips:", error);
        Alert.alert("Error", "Failed to load trips");
      } else {
        setTrips(data || []);
      }
    } catch (error) {
      console.error("Error:", error);
      Alert.alert("Error", "Something went wrong");
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }

  async function updateTripStatus(tripId: string, newStatus: TripStatus) {
    try {
      const updateData: any = { status: newStatus };

      // Add timestamps based on status
      const now = new Date().toISOString();
      if (newStatus === "accepted") {
        updateData.accepted_at = now;
      } else if (newStatus === "ongoing") {
        updateData.started_at = now;
      } else if (newStatus === "completed") {
        updateData.completed_at = now;
      } else if (newStatus === "cancelled") {
        updateData.cancelled_at = now;
      }

      const { error } = await supabase
        .from("bookings")
        .update(updateData)
        .eq("id", tripId);

      if (error) throw error;

      Alert.alert("Success", `Trip status updated to ${newStatus}`, [
        { text: "OK", onPress: () => fetchTrips() },
      ]);
      setActionModalVisible(false);
    } catch (error) {
      console.error("Update error:", error);
      Alert.alert("Error", "Failed to update trip status");
    }
  }

  async function cancelTrip(tripId: string) {
    Alert.alert("Cancel Trip", "Are you sure you want to cancel this trip?", [
      { text: "No", style: "cancel" },
      {
        text: "Yes, Cancel",
        style: "destructive",
        onPress: async () => {
          try {
            const { error } = await supabase
              .from("bookings")
              .update({
                status: "cancelled",
                cancelled_at: new Date().toISOString(),
                cancellation_reason: "Cancelled by admin",
              })
              .eq("id", tripId);

            if (error) throw error;

            Alert.alert(
              "Trip Cancelled",
              "The trip has been cancelled successfully.",
              [{ text: "OK", onPress: () => fetchTrips() }],
            );
            setActionModalVisible(false);
          } catch (error) {
            console.error("Cancel error:", error);
            Alert.alert("Error", "Failed to cancel trip");
          }
        },
      },
    ]);
  }

  async function assignDriver(tripId: string, driverId: string) {
    Alert.alert("Assign Driver", "Assign a driver to this trip?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Assign",
        onPress: async () => {
          try {
            const { error } = await supabase
              .from("bookings")
              .update({
                driver_id: driverId,
                status: "accepted",
                accepted_at: new Date().toISOString(),
              })
              .eq("id", tripId);

            if (error) throw error;

            Alert.alert(
              "Driver Assigned",
              "Driver has been assigned to the trip.",
              [{ text: "OK", onPress: () => fetchTrips() }],
            );
            setActionModalVisible(false);
          } catch (error) {
            console.error("Assign error:", error);
            Alert.alert("Error", "Failed to assign driver");
          }
        },
      },
    ]);
  }

  const getStatusColor = (status: TripStatus) => {
    switch (status) {
      case "pending":
        return warningOrange;
      case "accepted":
        return tropicalTeal;
      case "arriving":
        return oceanBlue;
      case "ongoing":
        return lushGreen;
      case "completed":
        return deepNavy;
      case "cancelled":
        return errorRed;
      default:
        return "#64748B";
    }
  };

  const getStatusIcon = (status: TripStatus) => {
    switch (status) {
      case "pending":
        return "time";
      case "accepted":
        return "checkmark-circle";
      case "arriving":
        return "car";
      case "ongoing":
        return "navigate";
      case "completed":
        return "checkmark-done";
      case "cancelled":
        return "close-circle";
      default:
        return "help-circle";
    }
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString();
  };

  const calculateDuration = (start: string, end: string) => {
    if (!start || !end) return "N/A";

    const startTime = new Date(start).getTime();
    const endTime = new Date(end).getTime();
    const durationMs = endTime - startTime;

    const minutes = Math.floor(durationMs / 60000);
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    if (hours > 0) {
      return `${hours}h ${remainingMinutes}m`;
    }
    return `${minutes}m`;
  };

  const FilterButton = ({
    status,
    label,
  }: {
    status: TripStatus | "all";
    label: string;
  }) => {
    const isActive = filter === status;
    const statusColor = status === "all" ? deepNavy : getStatusColor(status);

    return (
      <TouchableOpacity
        style={[
          styles.filterButton,
          isActive && {
            backgroundColor: `${statusColor}15`,
            borderColor: statusColor,
          },
        ]}
        onPress={() => setFilter(status)}
      >
        <Text
          style={[
            styles.filterButtonText,
            isActive && { color: statusColor, fontWeight: "700" },
          ]}
        >
          {label}
        </Text>
      </TouchableOpacity>
    );
  };

  const TripCard = ({ trip }: { trip: any }) => {
    const statusColor = getStatusColor(trip.status);
    const isTourPackage = trip.booking_type === "tour";

    return (
      <TouchableOpacity
        style={[styles.tripCard, isTourPackage && styles.tourTripCard]}
        onPress={() => {
          setSelectedTrip(trip);
          setActionModalVisible(true);
        }}
        activeOpacity={0.7}
      >
        {/* Trip Header */}
        <View style={styles.tripHeader}>
          <View style={styles.tripIdContainer}>
            <Ionicons name="receipt" size={16} color={deepNavy} />
            <Text style={styles.tripId}>TRIP#{trip.id.substring(0, 8)}</Text>
          </View>

          <View
            style={[
              styles.statusBadge,
              { backgroundColor: `${statusColor}15` },
            ]}
          >
            <Ionicons
              name={getStatusIcon(trip.status) as any}
              size={14}
              color={statusColor}
            />
            <Text style={[styles.statusText, { color: statusColor }]}>
              {trip.status.toUpperCase()}
            </Text>
          </View>
        </View>

        {/* Customer & Driver Info */}
        <View style={styles.infoRow}>
          <View style={styles.infoItem}>
            <Ionicons name="person" size={16} color={deepNavy} />
            <View style={styles.infoTextContainer}>
              <Text style={styles.infoLabel}>Customer</Text>
              <Text style={styles.infoValue} numberOfLines={1}>
                {trip.customer?.full_name || "Unknown"}
              </Text>
            </View>
          </View>

          {trip.driver && (
            <View style={styles.infoItem}>
              <Ionicons name="car-sport" size={16} color={deepNavy} />
              <View style={styles.infoTextContainer}>
                <Text style={styles.infoLabel}>Driver</Text>
                <Text style={styles.infoValue} numberOfLines={1}>
                  {trip.driver?.full_name || "Unassigned"}
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* Route Info */}
        <View style={styles.routeSection}>
          <View style={styles.routeRow}>
            <View style={styles.routeDot}>
              <Ionicons name="location" size={16} color={lushGreen} />
            </View>
            <View style={styles.routeTextContainer}>
              <Text style={styles.routeLabel}>Pickup</Text>
              <Text style={styles.routeValue} numberOfLines={2}>
                {trip.pickup_address || "Location not specified"}
              </Text>
            </View>
          </View>

          <View style={styles.routeDivider} />

          <View style={styles.routeRow}>
            <View style={styles.routeDot}>
              <Ionicons name="flag" size={16} color={oceanBlue} />
            </View>
            <View style={styles.routeTextContainer}>
              <Text style={styles.routeLabel}>Dropoff</Text>
              <Text style={styles.routeValue} numberOfLines={2}>
                {trip.dropoff_address || "Location not specified"}
              </Text>
            </View>
          </View>
        </View>

        {/* Trip Details */}
        <View style={styles.detailsRow}>
          <View style={styles.detailItem}>
            <Ionicons name="cash" size={14} color={deepNavy} />
            <Text style={styles.detailLabel}>Fare:</Text>
            <Text style={styles.detailValue}>
              ₱{parseFloat(trip.total_fare || "0").toFixed(2)}
            </Text>
          </View>

          <View style={styles.detailItem}>
            <Ionicons name="time" size={14} color={deepNavy} />
            <Text style={styles.detailLabel}>Created:</Text>
            <Text style={styles.detailValue}>
              {formatTime(trip.created_at)}
            </Text>
          </View>
        </View>

        {/* Trip Type Badge */}
        {isTourPackage && (
          <View style={styles.tourBadge}>
            <Ionicons name="star" size={12} color={tourismPurple} />
            <Text style={styles.tourBadgeText}>TOUR PACKAGE</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    fetchTrips().then(() => setRefreshing(false));
  }, []);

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
        <View style={styles.headerSection}>
          <View style={styles.headerTextContainer}>
            <Text style={styles.greeting}>Trip Management 🚗</Text>
            <Text style={styles.subtitle}>
              Monitor and manage all trips in real-time
            </Text>
          </View>
        </View>

        {/* Filters */}
        <View style={styles.filtersContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filtersScroll}
          >
            <FilterButton status="all" label="All Trips" />
            <FilterButton status="pending" label="Pending" />
            <FilterButton status="accepted" label="Accepted" />
            <FilterButton status="ongoing" label="Ongoing" />
            <FilterButton status="completed" label="Completed" />
            <FilterButton status="cancelled" label="Cancelled" />
          </ScrollView>
        </View>

        {/* Main Content */}
        <View style={styles.mainContent}>
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={oceanBlue} />
              <Text style={styles.loadingText}>Loading trips...</Text>
            </View>
          ) : trips.length > 0 ? (
            <>
              <View style={styles.tripsCount}>
                <Text style={styles.tripsCountText}>
                  {trips.length} {filter === "all" ? "Total" : filter} Trip
                  {trips.length !== 1 ? "s" : ""}
                </Text>
              </View>

              {trips.map((trip) => (
                <TripCard key={trip.id} trip={trip} />
              ))}
            </>
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="car-outline" size={70} color={lightGray} />
              <Text style={styles.emptyTitle}>No Trips Found</Text>
              <Text style={styles.emptySubtitle}>
                {filter === "all"
                  ? "No trips in the system yet."
                  : `No ${filter} trips at the moment.`}
              </Text>
              <TouchableOpacity style={styles.refreshBtn} onPress={fetchTrips}>
                <Ionicons name="refresh" size={18} color={oceanBlue} />
                <Text style={styles.refreshText}>Refresh</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.spacer} />
        </View>
      </ScrollView>

      {/* Action Modal */}
      {actionModalVisible && selectedTrip && (
        <View style={styles.actionModalOverlay}>
          <View style={styles.actionModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Trip Actions</Text>
              <TouchableOpacity onPress={() => setActionModalVisible(false)}>
                <Ionicons name="close" size={24} color={errorRed} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalContent}>
              <Text style={styles.tripInfo}>
                Trip:{" "}
                <Text style={styles.tripInfoHighlight}>
                  TRIP#{selectedTrip.id.substring(0, 8)}
                </Text>
              </Text>
              <Text style={styles.tripInfo}>
                Status:{" "}
                <Text
                  style={[
                    styles.statusHighlight,
                    { color: getStatusColor(selectedTrip.status) },
                  ]}
                >
                  {selectedTrip.status.toUpperCase()}
                </Text>
              </Text>
              <Text style={styles.tripInfo}>
                Customer: {selectedTrip.customer?.full_name || "Unknown"}
              </Text>

              {/* Available Actions */}
              <View style={styles.actionButtons}>
                {selectedTrip.status === "pending" && (
                  <>
                    <TouchableOpacity
                      style={[
                        styles.actionButton,
                        { backgroundColor: lushGreen },
                      ]}
                      onPress={() =>
                        updateTripStatus(selectedTrip.id, "accepted")
                      }
                    >
                      <Ionicons name="checkmark" size={20} color={white} />
                      <Text style={styles.actionButtonText}>Accept Trip</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.actionButton,
                        { backgroundColor: errorRed },
                      ]}
                      onPress={() => cancelTrip(selectedTrip.id)}
                    >
                      <Ionicons name="close" size={20} color={white} />
                      <Text style={styles.actionButtonText}>Cancel Trip</Text>
                    </TouchableOpacity>
                  </>
                )}

                {selectedTrip.status === "accepted" && (
                  <TouchableOpacity
                    style={[
                      styles.actionButton,
                      { backgroundColor: oceanBlue },
                    ]}
                    onPress={() => updateTripStatus(selectedTrip.id, "ongoing")}
                  >
                    <Ionicons name="play" size={20} color={white} />
                    <Text style={styles.actionButtonText}>Start Trip</Text>
                  </TouchableOpacity>
                )}

                {selectedTrip.status === "ongoing" && (
                  <TouchableOpacity
                    style={[styles.actionButton, { backgroundColor: deepNavy }]}
                    onPress={() =>
                      updateTripStatus(selectedTrip.id, "completed")
                    }
                  >
                    <Ionicons name="checkmark-done" size={20} color={white} />
                    <Text style={styles.actionButtonText}>Complete Trip</Text>
                  </TouchableOpacity>
                )}

                {(selectedTrip.status === "pending" ||
                  selectedTrip.status === "accepted") && (
                  <TouchableOpacity
                    style={[
                      styles.actionButton,
                      { backgroundColor: tropicalTeal },
                    ]}
                    onPress={() => {
                      // You can implement driver selection here
                      Alert.alert(
                        "Info",
                        "Driver assignment feature coming soon",
                      );
                    }}
                  >
                    <Ionicons name="person-add" size={20} color={white} />
                    <Text style={styles.actionButtonText}>Assign Driver</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={[
                    styles.actionButton,
                    { backgroundColor: warningOrange },
                  ]}
                  onPress={() => {
                    // View trip details
                    Alert.alert(
                      "Trip Details",
                      `ID: ${selectedTrip.id}\n` +
                        `Type: ${selectedTrip.booking_type}\n` +
                        `Fare: ₱${parseFloat(selectedTrip.total_fare || "0").toFixed(2)}\n` +
                        `Created: ${formatDate(selectedTrip.created_at)}\n` +
                        `Customer: ${selectedTrip.customer?.full_name || "Unknown"}\n` +
                        `Driver: ${selectedTrip.driver?.full_name || "Unassigned"}`,
                    );
                  }}
                >
                  <Ionicons name="information-circle" size={20} color={white} />
                  <Text style={styles.actionButtonText}>View Details</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      )}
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
    paddingBottom: 20,
    paddingHorizontal: 24,
    backgroundColor: "transparent",
  },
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
  filtersContainer: {
    backgroundColor: "transparent",
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  filtersScroll: {
    paddingVertical: 8,
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.3)",
    marginRight: 10,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
  },
  filterButtonText: {
    fontSize: 13,
    fontWeight: "600",
    color: "rgba(255, 255, 255, 0.9)",
  },
  mainContent: {
    backgroundColor: white,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    paddingTop: 30,
    paddingBottom: 20,
    minHeight: 600,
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
  tripsCount: {
    paddingHorizontal: 20,
    marginBottom: 20,
    backgroundColor: "transparent",
  },
  tripsCountText: {
    fontSize: 16,
    fontWeight: "700",
    color: deepNavy,
  },
  tripCard: {
    backgroundColor: lightGray,
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: deepNavy,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
    position: "relative",
  },
  tourTripCard: {
    borderColor: tourismPurple,
    borderWidth: 2,
  },
  tripHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    backgroundColor: "transparent",
  },
  tripIdContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  tripId: {
    fontSize: 14,
    fontWeight: "700",
    color: deepNavy,
    marginLeft: 8,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.5,
    marginLeft: 6,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
    backgroundColor: "transparent",
  },
  infoItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
    marginHorizontal: 4,
  },
  infoTextContainer: {
    flex: 1,
    marginLeft: 10,
    backgroundColor: "transparent",
  },
  infoLabel: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "600",
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: "600",
    color: deepNavy,
  },
  routeSection: {
    backgroundColor: white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  routeRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "transparent",
  },
  routeDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: lightGray,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  routeTextContainer: {
    flex: 1,
    backgroundColor: "transparent",
  },
  routeLabel: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "600",
    marginBottom: 4,
  },
  routeValue: {
    fontSize: 14,
    color: deepNavy,
    fontWeight: "600",
    lineHeight: 18,
  },
  routeDivider: {
    height: 20,
    width: 2,
    backgroundColor: "#E2E8F0",
    marginLeft: 15,
    marginVertical: 4,
  },
  detailsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "transparent",
  },
  detailItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  detailLabel: {
    fontSize: 13,
    color: deepNavy,
    fontWeight: "600",
    marginLeft: 6,
    marginRight: 4,
  },
  detailValue: {
    fontSize: 13,
    color: "#64748B",
    fontWeight: "600",
  },
  tourBadge: {
    position: "absolute",
    top: -10,
    right: 20,
    backgroundColor: tourismPurple,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    zIndex: 1,
  },
  tourBadgeText: {
    color: white,
    fontSize: 10,
    fontWeight: "700",
    marginLeft: 4,
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 60,
    paddingHorizontal: 40,
    backgroundColor: "transparent",
  },
  emptyTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: deepNavy,
    marginTop: 20,
    marginBottom: 12,
  },
  emptySubtitle: {
    fontSize: 16,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 24,
  },
  refreshBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: lightGray,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  refreshText: {
    color: oceanBlue,
    fontSize: 14,
    fontWeight: "700",
    marginLeft: 8,
  },
  spacer: {
    height: 40,
    backgroundColor: "transparent",
  },
  actionModalOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  actionModal: {
    backgroundColor: white,
    borderRadius: 24,
    width: "100%",
    maxWidth: 400,
    maxHeight: "80%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
    overflow: "hidden",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    backgroundColor: deepNavy,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: white,
  },
  modalContent: {
    padding: 20,
    backgroundColor: "transparent",
  },
  tripInfo: {
    fontSize: 15,
    color: deepNavy,
    marginBottom: 8,
    fontWeight: "500",
  },
  tripInfoHighlight: {
    fontWeight: "700",
    color: oceanBlue,
  },
  statusHighlight: {
    fontWeight: "700",
  },
  actionButtons: {
    marginTop: 20,
    backgroundColor: "transparent",
    gap: 12,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    borderRadius: 14,
  },
  actionButtonText: {
    color: white,
    fontSize: 16,
    fontWeight: "700",
    marginLeft: 12,
  },
});
