import { Text, View } from "@/components/Themed";
import { supabase } from "@/lib/supabase";
import { FontAwesome, Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Modal,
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

export default function DriverTripsScreen() {
  const [trips, setTrips] = useState<any[]>([]);
  const [availableBookings, setAvailableBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<
    "available" | "my-trips" | "completed"
  >("available");
  const [driverLocation, setDriverLocation] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [acceptingBookingId, setAcceptingBookingId] = useState<string | null>(
    null,
  );
  const [driverDetails, setDriverDetails] = useState<any>(null);
  const [tourProgressModal, setTourProgressModal] = useState(false);
  const [currentTourBooking, setCurrentTourBooking] = useState<any>(null);
  const [tourItinerary, setTourItinerary] = useState<any[]>([]);
  const [currentItineraryIndex, setCurrentItineraryIndex] = useState(0);
  const [updatingTourProgress, setUpdatingTourProgress] = useState(false);

  const router = useRouter();

  useEffect(() => {
    fetchDriverDetails();
    fetchDriverTrips();
    fetchAvailableBookings();
    getDriverLocation();
  }, [selectedFilter]);

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    Promise.all([
      fetchDriverDetails(),
      fetchDriverTrips(),
      fetchAvailableBookings(),
    ])
      .then(() => setRefreshing(false))
      .catch(() => setRefreshing(false));
  }, [selectedFilter]);

  async function fetchDriverDetails() {
    try {
      const userId = await AsyncStorage.getItem("user_id");
      if (!userId) return;

      const { data, error } = await supabase
        .from("driver_details")
        .select("*")
        .eq("id", userId)
        .single();

      if (data) {
        setDriverDetails(data);
      }
    } catch (error) {
      console.error("Error fetching driver details:", error);
    }
  }

  async function getDriverLocation() {
    try {
      const userId = await AsyncStorage.getItem("user_id");
      if (!userId) return;

      const { data } = await supabase
        .from("driver_details")
        .select("last_lat, last_lng, current_toda")
        .eq("id", userId)
        .single();

      if (data) {
        setDriverLocation({
          lat: parseFloat(data.last_lat) || 0,
          lng: parseFloat(data.last_lng) || 0,
        });
      }
    } catch (error) {
      console.error("Error getting driver location:", error);
    }
  }

  async function fetchAvailableBookings() {
    try {
      const userId = await AsyncStorage.getItem("user_id");
      if (!userId) return;

      // ✅ THE FIX: Add tour_packages join to get the package details
      const { data, error } = await supabase
        .from("bookings")
        .select(
          `
          id,
          customer_id,
          booking_type,
          status,
          total_fare,
          created_at,
          pickup_address,
          dropoff_address,
          pickup_lat,
          pickup_lng,
          origin_toda,
          tour_package_id,
          profiles!bookings_customer_id_fkey (
            full_name,
            phone_number
          ),
          tour_packages (
            id,
            title,
            estimated_duration,
            main_image_url,
            price
          )
        `,
        )
        .eq("status", "pending")
        .is("driver_id", null)
        .order("created_at", { ascending: false })
        .limit(20);

      if (error) {
        console.error("Error fetching available bookings:", error);
        Alert.alert("Error", "Failed to load available bookings");
      } else {
        console.log(`🎉 Found ${data?.length || 0} available bookings`);

        // DEBUG: Check the structure
        data?.forEach((booking) => {
          console.log("📝 Booking:", {
            id: booking.id,
            type: booking.booking_type,
            tour_package: booking.tour_packages,
          });
        });

        setAvailableBookings(data || []);
      }
    } catch (error) {
      console.error("Error:", error);
    }
  }

  async function fetchDriverTrips() {
    try {
      setLoading(true);
      const userId = await AsyncStorage.getItem("user_id");
      if (!userId) {
        console.error("No driver ID found");
        return;
      }

      let query = supabase
        .from("bookings")
        .select(
          `
          id,
          customer_id,
          booking_type,
          status,
          total_fare,
          created_at,
          pickup_address,
          dropoff_address,
          pickup_lat,
          pickup_lng,
          origin_toda,
          tour_package_id,
          profiles!bookings_customer_id_fkey (
            full_name,
            phone_number
          ),
          tour_packages (
            id,
            title,
            estimated_duration,
            main_image_url,
            price
          )
        `,
        )
        .eq("driver_id", userId)
        .order("created_at", { ascending: false });

      if (selectedFilter === "my-trips") {
        query = query.in("status", ["accepted", "ongoing", "arriving"]);
      } else if (selectedFilter === "completed") {
        query = query.eq("status", "completed");
      }

      const { data, error } = await query;

      if (error) {
        console.error("Error fetching trips:", error);
      } else {
        console.log(`🚗 Fetched ${data?.length || 0} trips`);
        setTrips(data || []);
      }
    } catch (error) {
      console.error("Error:", error);
    } finally {
      setLoading(false);
    }
  }

  async function fetchTourItinerary(bookingId: string, tourPackageId: number) {
    try {
      // Fetch itinerary for the tour package
      const { data: itineraryData, error: itineraryError } = await supabase
        .from("tour_itinerary")
        .select("*")
        .eq("package_id", tourPackageId)
        .order("sequence_order", { ascending: true });

      if (itineraryError) throw itineraryError;

      // Fetch existing progress for this booking
      const { data: progressData, error: progressError } = await supabase
        .from("tour_progress")
        .select("*")
        .eq("booking_id", bookingId);

      if (progressError && progressError.code !== "PGRST116")
        throw progressError;

      let itineraryWithProgress = itineraryData || [];

      // If no progress exists, create initial progress records
      if (!progressData || progressData.length === 0) {
        const progressPromises = itineraryWithProgress.map((item) =>
          supabase.from("tour_progress").insert({
            booking_id: bookingId,
            itinerary_id: item.id,
            status: "pending",
          }),
        );

        await Promise.all(progressPromises);

        // Fetch the newly created progress
        const { data: newProgress } = await supabase
          .from("tour_progress")
          .select("*")
          .eq("booking_id", bookingId);

        if (newProgress) {
          itineraryWithProgress = itineraryWithProgress.map((item) => ({
            ...item,
            progress: newProgress.find((p) => p.itinerary_id === item.id),
          }));
        }
      } else {
        // Merge progress with itinerary
        itineraryWithProgress = itineraryWithProgress.map((item) => ({
          ...item,
          progress: progressData.find((p) => p.itinerary_id === item.id),
        }));
      }

      setTourItinerary(itineraryWithProgress);

      // Find current index (first pending item)
      const currentIndex = itineraryWithProgress.findIndex(
        (item) => item.progress?.status === "pending",
      );
      setCurrentItineraryIndex(currentIndex >= 0 ? currentIndex : 0);
    } catch (error) {
      console.error("Error fetching tour itinerary:", error);
      Alert.alert("Error", "Failed to load tour itinerary");
    }
  }

  async function updateTourProgress(
    itineraryItemId: number,
    status: "arrived" | "completed",
  ) {
    try {
      setUpdatingTourProgress(true);

      const { error } = await supabase
        .from("tour_progress")
        .update({
          status: status,
          [status === "arrived" ? "arrival_time" : "completion_time"]:
            new Date().toISOString(),
        })
        .eq("booking_id", currentTourBooking.id)
        .eq("itinerary_id", itineraryItemId);

      if (error) throw error;

      // Refresh itinerary
      await fetchTourItinerary(
        currentTourBooking.id,
        currentTourBooking.tour_package_id,
      );

      // If all items are completed, complete the booking
      const allCompleted = tourItinerary.every(
        (item) => item.progress?.status === "completed",
      );

      if (allCompleted && status === "completed") {
        // Complete the tour booking
        const { error: bookingError } = await supabase
          .from("bookings")
          .update({
            status: "completed",
            completed_at: new Date().toISOString(),
          })
          .eq("id", currentTourBooking.id);

        if (bookingError) throw bookingError;

        // Update driver availability
        const userId = await AsyncStorage.getItem("user_id");
        if (userId) {
          await supabase
            .from("driver_details")
            .update({ is_available: true })
            .eq("id", userId);
        }

        Alert.alert(
          "Tour Completed!",
          "All itinerary items have been completed.",
        );
        setTourProgressModal(false);
        fetchDriverTrips();
        fetchAvailableBookings();
        fetchDriverDetails();
      }
    } catch (error) {
      console.error("Error updating tour progress:", error);
      Alert.alert("Error", "Failed to update tour progress");
    } finally {
      setUpdatingTourProgress(false);
    }
  }

  async function acceptBooking(bookingId: string, bookingType: string) {
    try {
      // Check if it's a tour package and driver has tourism pass
      if (bookingType === "tour" && driverDetails) {
        if (
          !driverDetails.tourism_pass ||
          !driverDetails.tourism_pass_verified
        ) {
          Alert.alert(
            "Tourism Pass Required",
            "You need a verified tourism pass to accept tour packages. Please contact admin to get verified.",
          );
          return;
        }
      }

      setAcceptingBookingId(bookingId);
      const userId = await AsyncStorage.getItem("user_id");
      if (!userId) {
        Alert.alert("Error", "User not found");
        return;
      }

      // Check if driver is available
      const { data: driverData } = await supabase
        .from("driver_details")
        .select("is_available")
        .eq("id", userId)
        .single();

      if (!driverData?.is_available) {
        Alert.alert(
          "Not Available",
          "You are currently not available to accept rides",
        );
        return;
      }

      // Check if booking is still available
      const { data: bookingData } = await supabase
        .from("bookings")
        .select("status, driver_id")
        .eq("id", bookingId)
        .eq("status", "pending")
        .is("driver_id", null)
        .single();

      if (!bookingData) {
        Alert.alert(
          "Already Taken",
          "This booking was already accepted by another driver",
        );
        fetchAvailableBookings();
        return;
      }

      // Accept the booking
      const { error: bookingError } = await supabase
        .from("bookings")
        .update({
          driver_id: userId,
          status: "accepted",
          accepted_at: new Date().toISOString(),
        })
        .eq("id", bookingId)
        .eq("status", "pending")
        .is("driver_id", null);

      if (bookingError) throw bookingError;

      // Update driver availability
      const { error: driverError } = await supabase
        .from("driver_details")
        .update({ is_available: false })
        .eq("id", userId);

      if (driverError) throw driverError;

      Alert.alert("Success", "Booking accepted!", [
        {
          text: "OK",
          onPress: () => {
            fetchDriverTrips();
            fetchAvailableBookings();
            fetchDriverDetails();
          },
        },
      ]);
    } catch (error) {
      console.error("Error accepting booking:", error);
      Alert.alert("Error", "Failed to accept booking. Please try again.");
    } finally {
      setAcceptingBookingId(null);
    }
  }

  async function updateTripStatus(
    tripId: string,
    newStatus: "accepted" | "arriving" | "ongoing" | "completed" | "cancelled",
  ) {
    try {
      const { error } = await supabase
        .from("bookings")
        .update({ status: newStatus })
        .eq("id", tripId);

      if (!error) {
        fetchDriverTrips();

        // If completing a non-tour trip, make driver available again
        if (newStatus === "completed") {
          const userId = await AsyncStorage.getItem("user_id");
          if (userId) {
            await supabase
              .from("driver_details")
              .update({ is_available: true })
              .eq("id", userId);
            fetchDriverDetails();
          }
        }
      }
    } catch (error) {
      console.error("Error updating trip status:", error);
    }
  }

  async function startTourProgress(booking: any) {
    try {
      setCurrentTourBooking(booking);
      await fetchTourItinerary(booking.id, booking.tour_package_id);
      setTourProgressModal(true);
    } catch (error) {
      console.error("Error starting tour progress:", error);
      Alert.alert("Error", "Failed to load tour details");
    }
  }

  const FilterButton = ({ label, value, active }: any) => (
    <TouchableOpacity
      style={[styles.filterButton, active && styles.filterButtonActive]}
      onPress={() => setSelectedFilter(value)}
    >
      <Text
        style={[
          styles.filterButtonText,
          active && styles.filterButtonTextActive,
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );

  const AvailableBookingCard = ({ booking }: { booking: any }) => {
    const calculateDistance = (
      lat1: number,
      lon1: number,
      lat2: number,
      lon2: number,
    ) => {
      const R = 6371;
      const dLat = ((lat2 - lat1) * Math.PI) / 180;
      const dLon = ((lon2 - lon1) * Math.PI) / 180;
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((lat1 * Math.PI) / 180) *
          Math.cos((lat2 * Math.PI) / 180) *
          Math.sin(dLon / 2) *
          Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return (R * c).toFixed(1);
    };

    const distance =
      driverLocation && booking.pickup_lat && booking.pickup_lng
        ? calculateDistance(
            driverLocation.lat,
            driverLocation.lng,
            booking.pickup_lat,
            booking.pickup_lng,
          )
        : "?";

    const canAcceptTour =
      driverDetails?.tourism_pass && driverDetails?.tourism_pass_verified;

    // ✅ THE FIX: Now we get the tour package directly from the booking object!
    const tourPackage = booking.tour_packages;

    console.log("🔍 BOOKING CARD:", {
      bookingId: booking.id,
      bookingType: booking.booking_type,
      hasTourPackage: !!tourPackage,
      tourPackageTitle: tourPackage?.title,
    });

    return (
      <View
        style={[
          styles.availableBookingCard,
          booking.booking_type === "tour" &&
            !canAcceptTour &&
            styles.disabledBookingCard,
        ]}
      >
        <View style={styles.bookingHeader}>
          <View style={styles.bookingType}>
            <Ionicons
              name={booking.booking_type === "tour" ? "map" : "car"}
              size={20}
              color={deepNavy}
            />
            <Text style={styles.bookingTypeText}>
              {booking.booking_type === "tour"
                ? `🎯 ${tourPackage?.title || "Tour Package"}`
                : "Standard Ride"}
            </Text>
          </View>
          <View style={styles.distanceBadge}>
            <Ionicons name="location" size={16} color={oceanBlue} />
            <Text style={styles.distanceText}>{distance} km</Text>
          </View>
        </View>

        {booking.booking_type === "tour" && tourPackage && (
          <View style={styles.tourPackageInfo}>
            <Ionicons name="time" size={14} color={tropicalTeal} />
            <Text style={styles.tourPackageText}>
              Duration: {tourPackage.estimated_duration || "N/A"}
            </Text>
          </View>
        )}

        {booking.booking_type === "tour" && !tourPackage && (
          <View style={styles.tourismPassWarning}>
            <Ionicons name="warning" size={16} color={sunshineYellow} />
            <Text style={styles.tourismPassWarningText}>
              Tour package details not available
            </Text>
          </View>
        )}

        {booking.booking_type === "tour" && !canAcceptTour && (
          <View style={styles.tourismPassWarning}>
            <Ionicons name="alert-circle" size={16} color={sunshineYellow} />
            <Text style={styles.tourismPassWarningText}>
              Tourism Pass Required
            </Text>
          </View>
        )}

        <View style={styles.bookingDetails}>
          <Text style={styles.customerName}>
            <Ionicons name="person" size={16} color={deepNavy} />{" "}
            {booking.profiles?.full_name || "Customer"}
          </Text>

          <View style={styles.routeInfo}>
            <View style={styles.routePoint}>
              <View style={[styles.pointIcon, { backgroundColor: oceanBlue }]}>
                <Ionicons name="location" size={12} color={white} />
              </View>
              <Text style={styles.routeText}>{booking.pickup_address}</Text>
            </View>
            <View style={styles.routeDivider} />
            <View style={styles.routePoint}>
              <View style={[styles.pointIcon, { backgroundColor: lushGreen }]}>
                <Ionicons name="flag" size={12} color={white} />
              </View>
              <Text style={styles.routeText}>{booking.dropoff_address}</Text>
            </View>
          </View>
        </View>

        <View style={styles.bookingFooter}>
          <View style={styles.fareInfo}>
            <Ionicons name="cash" size={20} color={deepNavy} />
            <Text style={styles.fareText}>₱{booking.total_fare || "0"}</Text>
          </View>
          <TouchableOpacity
            style={[
              styles.acceptButton,
              (acceptingBookingId === booking.id ||
                (booking.booking_type === "tour" && !canAcceptTour)) &&
                styles.disabledAcceptButton,
            ]}
            onPress={() => acceptBooking(booking.id, booking.booking_type)}
            disabled={
              acceptingBookingId === booking.id ||
              (booking.booking_type === "tour" && !canAcceptTour)
            }
          >
            <LinearGradient
              colors={[tropicalTeal, oceanBlue]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.acceptButtonGradient}
            >
              {acceptingBookingId === booking.id ? (
                <ActivityIndicator color={white} />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={18} color={white} />
                  <Text style={styles.acceptButtonText}>
                    {booking.booking_type === "tour"
                      ? "Accept Tour"
                      : "Accept Ride"}
                  </Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const TripCard = ({ trip }: { trip: any }) => {
    const getStatusColor = (status: string) => {
      switch (status) {
        case "pending":
          return sunshineYellow;
        case "accepted":
          return tropicalTeal;
        case "arriving":
          return "#8B5CF6";
        case "ongoing":
          return oceanBlue;
        case "completed":
          return lushGreen;
        case "cancelled":
          return "#EF4444";
        default:
          return deepNavy;
      }
    };

    const getStatusText = (status: string) => {
      switch (status) {
        case "pending":
          return "Pending";
        case "accepted":
          return "Accepted";
        case "arriving":
          return "Arriving";
        case "ongoing":
          return "Ongoing";
        case "completed":
          return "Completed";
        case "cancelled":
          return "Cancelled";
        default:
          return status;
      }
    };

    const formatDate = (dateString: string) => {
      const date = new Date(dateString);
      return date.toLocaleDateString("en-PH", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    };

    // ✅ THE FIX: Get tour package directly from the trip object
    const tourPackage = trip.tour_packages;

    return (
      <View style={styles.tripCard}>
        <View style={styles.tripHeader}>
          <View style={styles.tripType}>
            <Ionicons
              name={trip.booking_type === "tour" ? "map" : "car"}
              size={20}
              color={deepNavy}
            />
            <Text style={styles.tripTypeText}>
              {trip.booking_type === "tour"
                ? `🎯 ${tourPackage?.title || "Tour Package"}`
                : "Standard Ride"}
            </Text>
          </View>
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: getStatusColor(trip.status) + "20" },
            ]}
          >
            <View
              style={[
                styles.statusDot,
                { backgroundColor: getStatusColor(trip.status) },
              ]}
            />
            <Text
              style={[
                styles.statusText,
                { color: getStatusColor(trip.status) },
              ]}
            >
              {getStatusText(trip.status)}
            </Text>
          </View>
        </View>

        {trip.booking_type === "tour" && tourPackage && (
          <View style={styles.tourPackageInfo}>
            <Ionicons name="time" size={14} color={tropicalTeal} />
            <Text style={styles.tourPackageText}>
              Duration: {tourPackage.estimated_duration || "N/A"}
            </Text>
          </View>
        )}

        <View style={styles.tripDetails}>
          <Text style={styles.customerName}>
            <Ionicons name="person" size={16} color={deepNavy} />{" "}
            {trip.profiles?.full_name || "Customer"}
          </Text>

          <View style={styles.routeInfo}>
            <View style={styles.routePoint}>
              <View style={[styles.pointIcon, { backgroundColor: oceanBlue }]}>
                <Ionicons name="location" size={12} color={white} />
              </View>
              <Text style={styles.routeText}>{trip.pickup_address}</Text>
            </View>
            <View style={styles.routeDivider} />
            <View style={styles.routePoint}>
              <View style={[styles.pointIcon, { backgroundColor: lushGreen }]}>
                <Ionicons name="flag" size={12} color={white} />
              </View>
              <Text style={styles.routeText}>{trip.dropoff_address}</Text>
            </View>
          </View>

          <View style={styles.tripInfo}>
            <View style={styles.infoItem}>
              <Ionicons name="time-outline" size={16} color="#64748B" />
              <Text style={styles.infoText}>{formatDate(trip.created_at)}</Text>
            </View>
            <View style={styles.infoItem}>
              <Ionicons name="cash-outline" size={16} color="#64748B" />
              <Text style={styles.infoText}>₱{trip.total_fare || "0"}</Text>
            </View>
          </View>
        </View>

        {trip.status === "accepted" && (
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => updateTripStatus(trip.id, "arriving")}
          >
            <LinearGradient
              colors={["#8B5CF6", "#6D28D9"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.actionButtonGradient}
            >
              <Ionicons name="navigate" size={18} color={white} />
              <Text style={styles.actionButtonText}>Start Arriving</Text>
            </LinearGradient>
          </TouchableOpacity>
        )}

        {trip.status === "arriving" && (
          <TouchableOpacity
            style={styles.startTripButton}
            onPress={() => {
              if (trip.booking_type === "tour") {
                startTourProgress(trip);
              } else {
                updateTripStatus(trip.id, "ongoing");
              }
            }}
          >
            <LinearGradient
              colors={[tropicalTeal, oceanBlue]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.startTripGradient}
            >
              <Ionicons name="play-circle" size={20} color={white} />
              <Text style={styles.startTripText}>
                {trip.booking_type === "tour" ? "Start Tour" : "Start Trip"}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        )}

        {trip.status === "ongoing" && trip.booking_type === "tour" && (
          <TouchableOpacity
            style={styles.viewTourButton}
            onPress={() => startTourProgress(trip)}
          >
            <LinearGradient
              colors={[oceanBlue, oceanDeep]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.viewTourButtonGradient}
            >
              <Ionicons name="map" size={20} color={white} />
              <Text style={styles.viewTourButtonText}>View Tour Progress</Text>
            </LinearGradient>
          </TouchableOpacity>
        )}

        {trip.status === "ongoing" && trip.booking_type !== "tour" && (
          <TouchableOpacity
            style={styles.completeTripButton}
            onPress={() => updateTripStatus(trip.id, "completed")}
          >
            <LinearGradient
              colors={[lushGreen, "#059669"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.completeTripGradient}
            >
              <Ionicons name="checkmark-circle" size={20} color={white} />
              <Text style={styles.completeTripText}>Complete Trip</Text>
            </LinearGradient>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const TourismPassBadge = () => {
    if (!driverDetails) return null;

    const hasPass = driverDetails.tourism_pass;
    const isVerified = driverDetails.tourism_pass_verified;

    if (!hasPass) {
      return (
        <View style={styles.tourismPassBadge}>
          <Ionicons name="alert-circle" size={16} color={sunshineYellow} />
          <Text style={styles.tourismPassText}>Tourism Pass Required</Text>
        </View>
      );
    }

    if (!isVerified) {
      return (
        <View style={styles.tourismPassBadge}>
          <Ionicons name="time" size={16} color={sunshineYellow} />
          <Text style={styles.tourismPassText}>Awaiting Verification</Text>
        </View>
      );
    }

    return (
      <View style={styles.tourismPassBadge}>
        <Ionicons name="checkmark-circle" size={16} color={lushGreen} />
        <Text style={[styles.tourismPassText, { color: lushGreen }]}>
          Tourism Verified
        </Text>
      </View>
    );
  };

  const StatsCard = ({ icon, value, label, color }: any) => (
    <View style={[styles.statsCard, { borderColor: color }]}>
      <Ionicons name={icon} size={24} color={color} />
      <Text style={[styles.statsValue, { color: color }]}>{value}</Text>
      <Text style={styles.statsLabel}>{label}</Text>
    </View>
  );

  const TourProgressModal = () => {
    const tourPackage = currentTourBooking?.tour_packages;

    return (
      <Modal
        visible={tourProgressModal}
        animationType="slide"
        transparent
        onRequestClose={() => setTourProgressModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>
                  {tourPackage?.title || "Tour Itinerary"}
                </Text>
                {tourPackage?.estimated_duration && (
                  <Text style={styles.tourDuration}>
                    Duration: {tourPackage.estimated_duration}
                  </Text>
                )}
              </View>
              <TouchableOpacity
                onPress={() => setTourProgressModal(false)}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={28} color={deepNavy} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.itineraryScroll}>
              {tourItinerary.map((item, index) => (
                <View key={item.id}>
                  <View
                    style={[
                      styles.itineraryItem,
                      index === currentItineraryIndex &&
                        styles.currentItineraryItem,
                      item.progress?.status === "completed" &&
                        styles.completedItineraryItem,
                    ]}
                  >
                    <View style={styles.itineraryHeader}>
                      <View style={styles.itineraryNumber}>
                        <Text style={styles.itineraryNumberText}>
                          {index + 1}
                        </Text>
                      </View>
                      <View style={styles.itineraryInfo}>
                        <Text style={styles.itineraryLocation}>
                          {item.location_name}
                        </Text>
                        <Text style={styles.itineraryDescription}>
                          {item.activity_description}
                        </Text>
                        <View style={styles.itineraryMeta}>
                          <View style={styles.metaItem}>
                            <Ionicons
                              name="time-outline"
                              size={14}
                              color="#64748B"
                            />
                            <Text style={styles.metaText}>
                              {item.duration_stay}
                            </Text>
                          </View>
                          {item.travel_time_from_prev && index > 0 && (
                            <View style={styles.metaItem}>
                              <Ionicons
                                name="car-outline"
                                size={14}
                                color="#64748B"
                              />
                              <Text style={styles.metaText}>
                                {item.travel_time_from_prev} travel
                              </Text>
                            </View>
                          )}
                        </View>
                      </View>
                    </View>

                    <View style={styles.itineraryActions}>
                      {item.progress?.status === "pending" &&
                        index === currentItineraryIndex && (
                          <TouchableOpacity
                            style={[
                              styles.itineraryActionButton,
                              styles.arriveButton,
                            ]}
                            onPress={() =>
                              updateTourProgress(item.id, "arrived")
                            }
                            disabled={updatingTourProgress}
                          >
                            <LinearGradient
                              colors={[tropicalTeal, oceanBlue]}
                              start={{ x: 0, y: 0 }}
                              end={{ x: 1, y: 0 }}
                              style={styles.itineraryActionGradient}
                            >
                              <Ionicons
                                name="location"
                                size={16}
                                color={white}
                              />
                              <Text style={styles.itineraryActionText}>
                                Mark Arrived
                              </Text>
                            </LinearGradient>
                          </TouchableOpacity>
                        )}

                      {item.progress?.status === "arrived" && (
                        <TouchableOpacity
                          style={[
                            styles.itineraryActionButton,
                            styles.completeButton,
                          ]}
                          onPress={() =>
                            updateTourProgress(item.id, "completed")
                          }
                          disabled={updatingTourProgress}
                        >
                          <LinearGradient
                            colors={[lushGreen, "#059669"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={styles.itineraryActionGradient}
                          >
                            <Ionicons
                              name="checkmark-circle"
                              size={16}
                              color={white}
                            />
                            <Text style={styles.itineraryActionText}>
                              Mark Completed
                            </Text>
                          </LinearGradient>
                        </TouchableOpacity>
                      )}

                      {item.progress?.status === "completed" && (
                        <View style={styles.completedBadge}>
                          <Ionicons
                            name="checkmark-circle"
                            size={18}
                            color={lushGreen}
                          />
                          <Text style={styles.completedText}>Completed</Text>
                        </View>
                      )}
                    </View>
                  </View>

                  {index < tourItinerary.length - 1 && (
                    <View style={styles.itineraryConnector}>
                      <Ionicons name="chevron-down" size={20} color="#E2E8F0" />
                    </View>
                  )}
                </View>
              ))}
            </ScrollView>

            <View style={styles.modalFooter}>
              <Text style={styles.progressText}>
                Progress: {currentItineraryIndex + 1} of {tourItinerary.length}
              </Text>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={white} />
        <Text style={styles.loadingText}>Loading trips...</Text>
      </View>
    );
  }

  const activeTrips = trips.filter(
    (t) =>
      t.status === "accepted" ||
      t.status === "arriving" ||
      t.status === "ongoing",
  );
  const completedTrips = trips.filter((t) => t.status === "completed");

  return (
    <>
      <LinearGradient
        colors={[oceanBlue, oceanDeep]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={styles.gradientBackground}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={white}
            />
          }
        >
          {/* Header Section */}
          <View style={styles.headerSection}>
            {/* Decorative Trip Icons */}
            <View style={styles.decorativeIcons}>
              <Ionicons
                name="car"
                size={30}
                color="rgba(255, 255, 255, 0.15)"
                style={styles.icon1}
              />
              <Ionicons
                name="map"
                size={25}
                color="rgba(255, 255, 255, 0.1)"
                style={styles.icon2}
              />
              <FontAwesome
                name="road"
                size={28}
                color="rgba(255, 255, 255, 0.12)"
                style={styles.icon3}
              />
              <Ionicons
                name="location"
                size={32}
                color="rgba(255, 255, 255, 0.08)"
                style={styles.icon4}
              />
              <Ionicons
                name="navigate"
                size={26}
                color="rgba(255, 255, 255, 0.1)"
                style={styles.icon5}
              />
              <FontAwesome
                name="compass"
                size={24}
                color="rgba(255, 255, 255, 0.12)"
                style={styles.icon6}
              />
            </View>

            <View style={styles.headerTextContainer}>
              <View style={styles.headerTitleRow}>
                <Text style={styles.greeting}>My Trips 🚗</Text>
                <TourismPassBadge />
              </View>
              <Text style={styles.subtitle}>
                Manage your rides and accept new bookings
              </Text>
            </View>

            {/* Quick Stats */}
            <View style={styles.statsContainer}>
              <StatsCard
                icon="checkmark-circle"
                value={activeTrips.length}
                label="Active"
                color={tropicalTeal}
              />
              <StatsCard
                icon="time"
                value={availableBookings.length}
                label="Available"
                color={sunshineYellow}
              />
              <StatsCard
                icon="trophy"
                value={completedTrips.length}
                label="Completed"
                color={lushGreen}
              />
            </View>
          </View>

          {/* Main Content */}
          <View style={styles.mainContent}>
            {/* Filters */}
            <View style={styles.filtersSection}>
              <Text style={styles.sectionTitle}>Filter</Text>
              <View style={styles.filtersRow}>
                <FilterButton
                  label="Available"
                  value="available"
                  active={selectedFilter === "available"}
                />
                <FilterButton
                  label="My Trips"
                  value="my-trips"
                  active={selectedFilter === "my-trips"}
                />
                <FilterButton
                  label="Completed"
                  value="completed"
                  active={selectedFilter === "completed"}
                />
              </View>
            </View>

            {/* Content based on filter */}
            <View style={styles.tripsSection}>
              {selectedFilter === "available" ? (
                /* Available Bookings Section */
                <>
                  <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Available Bookings</Text>
                    <Text style={styles.tripCount}>
                      {availableBookings.length} available
                    </Text>
                  </View>

                  {availableBookings.length > 0 ? (
                    availableBookings.map((booking) => (
                      <AvailableBookingCard
                        key={booking.id}
                        booking={booking}
                      />
                    ))
                  ) : (
                    <View style={styles.emptyState}>
                      <Ionicons
                        name="search-outline"
                        size={60}
                        color="#E2E8F0"
                      />
                      <Text style={styles.emptyTitle}>
                        No Available Bookings
                      </Text>
                      <Text style={styles.emptySubtitle}>
                        No pending bookings in your area at the moment.
                      </Text>
                      <TouchableOpacity
                        style={styles.refreshBtn}
                        onPress={() => {
                          fetchAvailableBookings();
                          fetchDriverTrips();
                        }}
                      >
                        <Ionicons name="refresh" size={18} color={oceanBlue} />
                        <Text style={styles.refreshText}>Refresh</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </>
              ) : (
                /* My Trips/Completed Section */
                <>
                  <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>
                      {selectedFilter === "my-trips"
                        ? "My Active Trips"
                        : "Completed Trips"}
                    </Text>
                    <Text style={styles.tripCount}>{trips.length} trips</Text>
                  </View>

                  {trips.length > 0 ? (
                    trips.map((trip) => <TripCard key={trip.id} trip={trip} />)
                  ) : (
                    <View style={styles.emptyState}>
                      <Ionicons
                        name={
                          selectedFilter === "my-trips"
                            ? "car-outline"
                            : "checkmark-done-circle-outline"
                        }
                        size={60}
                        color="#E2E8F0"
                      />
                      <Text style={styles.emptyTitle}>No Trips Found</Text>
                      <Text style={styles.emptySubtitle}>
                        {selectedFilter === "my-trips"
                          ? "You have no active trips at the moment."
                          : "No completed trips yet."}
                      </Text>
                      {selectedFilter === "my-trips" && (
                        <TouchableOpacity
                          style={styles.refreshBtn}
                          onPress={() => setSelectedFilter("available")}
                        >
                          <Ionicons
                            name="add-circle"
                            size={18}
                            color={oceanBlue}
                          />
                          <Text style={styles.refreshText}>
                            Check Available Bookings
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}
                </>
              )}
            </View>

            <View style={styles.spacer} />
          </View>
        </ScrollView>
      </LinearGradient>

      <TourProgressModal />
    </>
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
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  loadingText: {
    color: white,
    fontSize: 16,
    marginTop: 16,
    fontWeight: "600",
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
    alignItems: "flex-start",
    marginBottom: 20,
  },
  headerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    marginBottom: 8,
    backgroundColor: "transparent",
  },
  greeting: {
    fontSize: 36,
    fontWeight: "800",
    color: white,
    textShadowColor: "rgba(0, 0, 0, 0.2)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  tourismPassBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.3)",
  },
  tourismPassText: {
    fontSize: 12,
    fontWeight: "600",
    color: sunshineYellow,
    marginLeft: 6,
  },
  subtitle: {
    fontSize: 18,
    color: white,
    lineHeight: 24,
    opacity: 0.95,
    fontWeight: "500",
  },
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "transparent",
    gap: 12,
  },
  statsCard: {
    flex: 1,
    alignItems: "center",
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
  },
  statsValue: {
    fontSize: 24,
    fontWeight: "800",
    marginTop: 8,
    marginBottom: 4,
  },
  statsLabel: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "600",
    textAlign: "center",
  },
  mainContent: {
    backgroundColor: white,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    paddingTop: 30,
    paddingBottom: 20,
    minHeight: 800,
  },
  filtersSection: {
    paddingHorizontal: 20,
    marginBottom: 20,
    backgroundColor: "transparent",
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 15,
  },
  filtersRow: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: "transparent",
  },
  filterButton: {
    backgroundColor: lightGray,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  filterButtonActive: {
    backgroundColor: oceanBlue,
    borderColor: oceanBlue,
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: deepNavy,
  },
  filterButtonTextActive: {
    color: white,
  },
  tripsSection: {
    paddingHorizontal: 20,
    backgroundColor: "transparent",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
    backgroundColor: "transparent",
  },
  tripCount: {
    fontSize: 14,
    color: oceanBlue,
    fontWeight: "700",
  },
  // Available Booking Card Styles
  availableBookingCard: {
    backgroundColor: lightGray,
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: "#E2E8F0",
    borderStyle: "dashed",
  },
  disabledBookingCard: {
    opacity: 0.7,
    borderStyle: "solid",
    borderColor: sunshineYellow,
  },
  bookingHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    backgroundColor: "transparent",
  },
  bookingType: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  bookingTypeText: {
    fontSize: 14,
    fontWeight: "700",
    color: deepNavy,
    marginLeft: 6,
  },
  tourPackageInfo: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0, 180, 216, 0.1)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginBottom: 12,
    alignSelf: "flex-start",
  },
  tourPackageText: {
    fontSize: 12,
    fontWeight: "600",
    color: tropicalTeal,
    marginLeft: 6,
  },
  distanceBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(26, 115, 232, 0.1)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  distanceText: {
    fontSize: 12,
    fontWeight: "700",
    color: oceanBlue,
    marginLeft: 4,
  },
  tourismPassWarning: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 209, 102, 0.1)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: sunshineYellow,
  },
  tourismPassWarningText: {
    fontSize: 12,
    fontWeight: "600",
    color: sunshineYellow,
    marginLeft: 6,
  },
  bookingDetails: {
    backgroundColor: "transparent",
  },
  routeInfo: {
    marginVertical: 12,
    backgroundColor: "transparent",
  },
  routePoint: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 4,
    backgroundColor: "transparent",
  },
  pointIcon: {
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 8,
  },
  routeText: {
    flex: 1,
    fontSize: 13,
    color: deepNavy,
    fontWeight: "500",
  },
  routeDivider: {
    height: 15,
    width: 2,
    backgroundColor: "#E2E8F0",
    marginLeft: 9,
    marginVertical: 2,
  },
  bookingFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
    backgroundColor: "transparent",
  },
  fareInfo: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  fareText: {
    fontSize: 18,
    fontWeight: "800",
    color: deepNavy,
    marginLeft: 6,
  },
  acceptButton: {
    borderRadius: 12,
    overflow: "hidden",
  },
  disabledAcceptButton: {
    opacity: 0.5,
  },
  acceptButtonGradient: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    minWidth: 140,
  },
  acceptButtonText: {
    color: white,
    fontSize: 14,
    fontWeight: "700",
    marginLeft: 8,
  },
  // Trip Card Styles
  tripCard: {
    backgroundColor: lightGray,
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  tripHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    backgroundColor: "transparent",
  },
  tripType: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  tripTypeText: {
    fontSize: 14,
    fontWeight: "700",
    color: deepNavy,
    marginLeft: 6,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "700",
  },
  tripDetails: {
    marginBottom: 16,
    backgroundColor: "transparent",
  },
  customerInfo: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    backgroundColor: "transparent",
  },
  customerName: {
    fontSize: 16,
    fontWeight: "700",
    color: deepNavy,
    marginLeft: 8,
  },
  tripInfo: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "transparent",
  },
  infoItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  infoText: {
    fontSize: 13,
    color: "#64748B",
    marginLeft: 6,
  },
  actionButtons: {
    flexDirection: "row",
    gap: 12,
    marginTop: 12,
    backgroundColor: "transparent",
  },
  actionButton: {
    flex: 1,
    borderRadius: 12,
    overflow: "hidden",
  },
  arrivingButton: {
    overflow: "hidden",
  },
  actionButtonGradient: {
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: "700",
    marginLeft: 8,
    color: white,
  },
  startTripButton: {
    marginTop: 12,
    borderRadius: 12,
    overflow: "hidden",
  },
  startTripGradient: {
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  startTripText: {
    color: white,
    fontSize: 15,
    fontWeight: "700",
    marginLeft: 8,
  },
  viewTourButton: {
    marginTop: 12,
    borderRadius: 12,
    overflow: "hidden",
  },
  viewTourButtonGradient: {
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  viewTourButtonText: {
    color: white,
    fontSize: 15,
    fontWeight: "700",
    marginLeft: 8,
  },
  completeTripButton: {
    marginTop: 12,
    borderRadius: 12,
    overflow: "hidden",
  },
  completeTripGradient: {
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  completeTripText: {
    color: white,
    fontSize: 15,
    fontWeight: "700",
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
  emptyTitle: {
    fontSize: 24,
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
    backgroundColor: white,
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
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: white,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    maxHeight: "85%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: deepNavy,
  },
  tourDuration: {
    fontSize: 14,
    color: tropicalTeal,
    fontWeight: "600",
    marginTop: 4,
  },
  closeButton: {
    padding: 8,
  },
  itineraryScroll: {
    padding: 20,
  },
  itineraryItem: {
    backgroundColor: lightGray,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  currentItineraryItem: {
    borderColor: oceanBlue,
    backgroundColor: "rgba(26, 115, 232, 0.05)",
  },
  completedItineraryItem: {
    borderColor: lushGreen,
    backgroundColor: "rgba(6, 214, 160, 0.05)",
  },
  itineraryHeader: {
    flexDirection: "row",
    backgroundColor: "transparent",
  },
  itineraryNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: oceanBlue,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  itineraryNumberText: {
    color: white,
    fontSize: 16,
    fontWeight: "800",
  },
  itineraryInfo: {
    flex: 1,
    backgroundColor: "transparent",
  },
  itineraryLocation: {
    fontSize: 18,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 4,
  },
  itineraryDescription: {
    fontSize: 14,
    color: "#64748B",
    marginBottom: 8,
    lineHeight: 20,
  },
  itineraryMeta: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: "transparent",
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  metaText: {
    fontSize: 12,
    color: "#64748B",
    marginLeft: 4,
  },
  itineraryActions: {
    marginTop: 12,
    backgroundColor: "transparent",
  },
  itineraryActionButton: {
    borderRadius: 10,
    overflow: "hidden",
  },
  arriveButton: {
    alignSelf: "flex-start",
  },
  completeButton: {
    alignSelf: "flex-start",
  },
  itineraryActionGradient: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  itineraryActionText: {
    color: white,
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 8,
  },
  completedBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(6, 214, 160, 0.1)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    alignSelf: "flex-start",
  },
  completedText: {
    color: lushGreen,
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 6,
  },
  itineraryConnector: {
    alignItems: "center",
    marginTop: 12,
    marginBottom: 4,
    backgroundColor: "transparent",
  },
  modalFooter: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
  },
  progressText: {
    fontSize: 16,
    fontWeight: "700",
    color: deepNavy,
    textAlign: "center",
  },
});
