import { View } from "@/components/Themed";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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

// TypeScript interfaces
interface FareMatrix {
  id: number;
  origin_toda: string;
  destination_brgy: string;
  base_fare: number;
  distance_category: string;
}

interface PickupLocation {
  origin_toda: string;
  lat?: number;
  lng?: number;
}

interface Destination {
  destination_brgy: string;
  lat?: number;
  lng?: number;
}

// Constants
const ADMIN_USER_ID = "e209f8a9-a6a7-451b-8d55-1c668721c3ad";
const COMMISSION_RATE = 0.05; // 5% commission

// Coordinates for Bustos locations
const LOCATION_COORDINATES: Record<string, { lat: number; lng: number }> = {
  Tibagan: { lat: 14.955, lng: 120.922 },
  Malamig: { lat: 14.936, lng: 120.91 },
  Poblacion: { lat: 14.953, lng: 120.916 },
};

export default function BookingScreen() {
  const [loading, setLoading] = useState(false);
  const [fares, setFares] = useState<FareMatrix[]>([]);
  const [userLocation, setUserLocation] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [hasActiveBooking, setHasActiveBooking] = useState(false);
  const [activeBooking, setActiveBooking] = useState<any>(null);

  // Dual search state
  const [pickupSearch, setPickupSearch] = useState("");
  const [selectedPickup, setSelectedPickup] = useState<PickupLocation | null>(
    null,
  );
  const [destSearch, setDestSearch] = useState("");
  const [selectedDest, setSelectedDest] = useState<Destination | null>(null);
  const [calculatedFare, setCalculatedFare] = useState<FareMatrix | null>(null);

  const router = useRouter();

  useEffect(() => {
    fetchFares();
    checkUserSession();
    getUserLocation();
    checkActiveBooking();

    // Set up interval to check for active booking every 10 seconds
    const interval = setInterval(() => {
      checkActiveBooking();
    }, 10000);

    return () => clearInterval(interval);
  }, []);

  // Calculate fare when both pickup and destination are selected
  useEffect(() => {
    if (selectedPickup && selectedDest) {
      const match = fares.find(
        (f) =>
          f.origin_toda === selectedPickup.origin_toda &&
          f.destination_brgy === selectedDest.destination_brgy,
      );
      setCalculatedFare(match || null);
    } else {
      setCalculatedFare(null);
    }
  }, [selectedPickup, selectedDest, fares]);

  async function getUserLocation() {
    try {
      setIsGettingLocation(true);
      let { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== "granted") {
        Alert.alert(
          "Location permission needed",
          "Please enable location to book rides",
        );
        return;
      }

      let location = await Location.getCurrentPositionAsync({});
      setUserLocation({
        lat: location.coords.latitude,
        lng: location.coords.longitude,
      });
    } catch (error) {
      console.error("Error getting location:", error);
    } finally {
      setIsGettingLocation(false);
    }
  }

  async function checkUserSession() {
    try {
      const userId = await AsyncStorage.getItem("user_id");
      const userName = await AsyncStorage.getItem("user_name");
      const userRole = await AsyncStorage.getItem("user_role");
    } catch (error) {
      console.error("Error checking session:", error);
    }
  }

  // NEW: Check if user has an active booking
  async function checkActiveBooking() {
    try {
      const userId = await AsyncStorage.getItem("user_id");
      if (!userId) return;

      const { data, error } = await supabase
        .from("bookings")
        .select("*")
        .eq("customer_id", userId)
        .in("status", ["pending", "accepted", "arriving", "ongoing"])
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      if (error) {
        // No active booking found
        if (error.code === "PGRST116") {
          setHasActiveBooking(false);
          setActiveBooking(null);
          return;
        }
        console.error("Error checking active booking:", error);
        return;
      }

      if (data) {
        setHasActiveBooking(true);
        setActiveBooking(data);
      }
    } catch (error) {
      console.error("Error in checkActiveBooking:", error);
    }
  }

  async function fetchFares() {
    try {
      const { data, error } = await supabase
        .from("fare_matrix")
        .select("*")
        .order("destination_brgy", { ascending: true });

      if (error) throw error;
      if (data) setFares(data as FareMatrix[]);
    } catch (error) {
      console.error("Error fetching fares:", error);
    }
  }

  // Get unique pickup locations (TODAs) - FIXED
  const filteredPickups: PickupLocation[] = fares
    .map((f) => f.origin_toda)
    .filter((toda, index, self) => self.indexOf(toda) === index) // Get unique
    .filter(
      (toda) =>
        toda &&
        typeof toda === "string" &&
        toda.toLowerCase().includes(pickupSearch.toLowerCase()),
    )
    .map((toda) => ({
      origin_toda: toda,
      ...(LOCATION_COORDINATES[toda] || { lat: 0, lng: 0 }),
    }));

  // Get unique destinations (Barangays) - FIXED
  const filteredDestinations: Destination[] = fares
    .map((f) => f.destination_brgy)
    .filter((brgy, index, self) => self.indexOf(brgy) === index) // Get unique
    .filter(
      (brgy) =>
        brgy &&
        typeof brgy === "string" &&
        brgy.toLowerCase().includes(destSearch.toLowerCase()),
    )
    .map((brgy) => ({
      destination_brgy: brgy,
      ...(LOCATION_COORDINATES[brgy] || { lat: 0, lng: 0 }),
    }));

  async function handleConfirmBooking() {
    // NEW: Check if user already has an active booking
    if (hasActiveBooking) {
      Alert.alert(
        "Active Booking Found",
        `You already have a ${activeBooking?.status} booking. Please wait for it to be completed or cancelled before booking another ride.`,
        [
          {
            text: "View Booking",
            onPress: () =>
              router.push({
                pathname: "/(tabs)/map",
                params: { bookingId: activeBooking.id },
              }),
          },
          {
            text: "Cancel Booking",
            style: "destructive",
            onPress: () => showCancelBookingOptions(),
          },
          { text: "OK", style: "cancel" },
        ],
      );
      return;
    }

    if (!calculatedFare || !selectedPickup || !selectedDest) {
      Alert.alert(
        "Route Not Found",
        "We couldn't find a fare for this route. Please select both pickup and destination.",
      );
      return;
    }

    // Get user's current location for pickup tracking
    let customerLat = userLocation?.lat;
    let customerLng = userLocation?.lng;

    if (!customerLat || !customerLng) {
      try {
        let location = await Location.getCurrentPositionAsync({});
        customerLat = location.coords.latitude;
        customerLng = location.coords.longitude;
      } catch (error) {
        console.error("Failed to get current location:", error);
        customerLat = selectedPickup.lat || 14.958;
        customerLng = selectedPickup.lng || 120.918;
      }
    }

    setLoading(true);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const storageId = await AsyncStorage.getItem("user_id");
      const userId = session?.user?.id || storageId;

      if (!userId) {
        Alert.alert("Login Required", "Please login to book a ride.", [
          { text: "Login", onPress: () => router.push("/(auth)/login") },
          { text: "Cancel", style: "cancel" },
        ]);
        setLoading(false);
        return;
      }

      // Verify user exists in profiles table
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id, full_name, phone_number")
        .eq("id", userId)
        .single();

      if (profileError || !profileData) {
        console.error("Profile verification error:", profileError);
        Alert.alert("Session Expired", "Please login again.", [
          { text: "Login", onPress: () => router.push("/(auth)/login") },
        ]);
        setLoading(false);
        return;
      }

      // Check if user has sufficient wallet balance (JUST CHECK, don't charge)
      const { data: walletData } = await supabase
        .from("wallets")
        .select("balance, id")
        .eq("owner_id", userId)
        .single();

      const currentBalance = walletData?.balance || 0;
      const fare = calculatedFare.base_fare;

      if (currentBalance < fare) {
        Alert.alert(
          "Insufficient Balance",
          `You need ₱${fare} to book this ride. Your current balance is ₱${currentBalance}.`,
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Add Funds",
              onPress: () => router.push("/(tabs)/wallet"),
            },
          ],
        );
        setLoading(false);
        return;
      }

      // Create booking record with PENDING payment
      const bookingData = {
        customer_id: userId,
        pickup_address: selectedPickup.origin_toda,
        dropoff_address: selectedDest.destination_brgy,
        pickup_lat: selectedPickup.lat || 14.958,
        pickup_lng: selectedPickup.lng || 120.918,
        dropoff_lat: selectedDest.lat || 14.958,
        dropoff_lng: selectedDest.lng || 120.918,
        customer_lat: customerLat,
        customer_lng: customerLng,
        booking_type: "standard",
        status: "pending",
        total_fare: fare,
        payment_status: "pending", // Payment will be processed after ride completion
        created_at: new Date().toISOString(),
        origin_toda: selectedPickup.origin_toda,
        destination_brgy: selectedDest.destination_brgy,
      };

      const { data: newBooking, error: bookingError } = await supabase
        .from("bookings")
        .insert(bookingData)
        .select()
        .single();

      if (bookingError) {
        console.error("Booking error:", bookingError);
        Alert.alert(
          "Booking Failed",
          `Unable to create booking: ${bookingError.message}`,
        );
        setLoading(false);
        return;
      }

      // Update active booking state
      setHasActiveBooking(true);
      setActiveBooking(newBooking);

      // Start listening for driver assignment
      startDriverSearch(newBooking.id);

      setLoading(false);
      Alert.alert(
        "🚗 Ride Requested Successfully!",
        `From: ${selectedPickup.origin_toda}\nTo: ${selectedDest.destination_brgy}\nFare: ₱${fare} (will be charged after ride completion)\nYour balance: ₱${currentBalance}\n\nLooking for available drivers...`,
        [
          {
            text: "Track Ride",
            onPress: () =>
              router.push({
                pathname: "/(tabs)/map",
                params: { bookingId: newBooking.id },
              }),
          },
          {
            text: "Book Another",
            style: "cancel",
            onPress: () => {
              setSelectedPickup(null);
              setSelectedDest(null);
              setPickupSearch("");
              setDestSearch("");
            },
          },
        ],
      );

      // Reset selection
      setSelectedPickup(null);
      setSelectedDest(null);
      setPickupSearch("");
      setDestSearch("");
    } catch (error: any) {
      console.error("Booking error:", error);
      Alert.alert(
        "Error",
        `Something went wrong: ${error.message || "Please try again."}`,
      );
      setLoading(false);
    }
  }

  // NEW: Payment processing function (to be called when ride is completed)
  async function processRidePayment(bookingId: string) {
    try {
      console.log("🔵 Processing payment for booking:", bookingId);

      // 1. Get booking details
      const { data: booking, error: bookingError } = await supabase
        .from("bookings")
        .select(
          `
          id,
          customer_id,
          driver_id,
          total_fare,
          status,
          payment_status
        `,
        )
        .eq("id", bookingId)
        .single();

      if (bookingError) {
        console.error("❌ Error fetching booking:", bookingError);
        return false;
      }

      // 2. Validate booking can be paid
      if (
        booking.status !== "completed" ||
        booking.payment_status !== "pending"
      ) {
        console.log("⚠️ Booking not ready for payment:", {
          status: booking.status,
          payment_status: booking.payment_status,
        });
        return false;
      }

      const totalFare = booking.total_fare || 0;
      if (totalFare <= 0) {
        console.error("❌ Invalid fare amount:", totalFare);
        return false;
      }

      // 3. Calculate commission (5% admin, 95% driver)
      const commissionAmount = totalFare * COMMISSION_RATE;
      const driverEarning = totalFare - commissionAmount;

      console.log("💰 Payment breakdown:", {
        totalFare,
        commissionRate: COMMISSION_RATE,
        commissionAmount,
        driverEarning,
      });

      // 4. Get customer wallet
      const { data: customerWallet, error: customerWalletError } =
        await supabase
          .from("wallets")
          .select("id, balance")
          .eq("owner_id", booking.customer_id)
          .single();

      if (customerWalletError || !customerWallet) {
        console.error("❌ Customer wallet not found:", customerWalletError);

        // Mark payment as failed
        await supabase
          .from("bookings")
          .update({
            payment_status: "failed",
            status: "completed_unpaid",
          })
          .eq("id", bookingId);

        return false;
      }

      // 5. Check customer balance
      if (customerWallet.balance < totalFare) {
        console.error("❌ Insufficient customer balance:", {
          balance: customerWallet.balance,
          required: totalFare,
        });

        // Mark payment as failed
        await supabase
          .from("bookings")
          .update({
            payment_status: "failed",
            status: "completed_unpaid",
          })
          .eq("id", bookingId);

        return false;
      }

      // 6. Start transaction - deduct from customer
      const newCustomerBalance = customerWallet.balance - totalFare;

      // Update customer wallet
      const { error: customerUpdateError } = await supabase
        .from("wallets")
        .update({
          balance: newCustomerBalance,
          updated_at: new Date().toISOString(),
        })
        .eq("id", customerWallet.id);

      if (customerUpdateError) {
        console.error(
          "❌ Error updating customer wallet:",
          customerUpdateError,
        );
        return false;
      }

      // Record customer payment transaction
      await supabase.from("transactions").insert({
        wallet_id: customerWallet.id,
        amount: -totalFare,
        type: "payment",
        description: `Ride payment - Booking #${bookingId.substring(0, 8)}`,
      });

      console.log("✅ Customer payment processed");

      // 7. Get or create admin wallet
      let adminWallet = null;

      // Check if admin wallet exists
      const { data: existingAdminWallet } = await supabase
        .from("wallets")
        .select("id, balance")
        .eq("owner_id", ADMIN_USER_ID)
        .single();

      if (existingAdminWallet) {
        adminWallet = existingAdminWallet;
      } else {
        // Create admin wallet
        const { data: newAdminWallet, error: adminWalletError } = await supabase
          .from("wallets")
          .insert({
            owner_id: ADMIN_USER_ID,
            balance: 0,
            updated_at: new Date().toISOString(),
          })
          .select()
          .single();

        if (adminWalletError) {
          console.error("❌ Error creating admin wallet:", adminWalletError);
          // Continue anyway - we can track commission in commissions table
        } else {
          adminWallet = newAdminWallet;
        }
      }

      // 8. Add commission to admin wallet (if admin wallet exists)
      if (adminWallet) {
        const newAdminBalance = (adminWallet.balance || 0) + commissionAmount;

        await supabase
          .from("wallets")
          .update({
            balance: newAdminBalance,
            updated_at: new Date().toISOString(),
          })
          .eq("id", adminWallet.id);

        // Record admin commission transaction
        await supabase.from("transactions").insert({
          wallet_id: adminWallet.id,
          amount: commissionAmount,
          type: "earnings",
          description: `Commission from Booking #${bookingId.substring(0, 8)}`,
        });

        console.log("✅ Admin commission processed:", commissionAmount);
      }

      // 9. Pay driver
      if (booking.driver_id) {
        // Get driver wallet
        const { data: driverWallet, error: driverWalletError } = await supabase
          .from("wallets")
          .select("id, balance")
          .eq("owner_id", booking.driver_id)
          .single();

        if (!driverWallet) {
          // Create driver wallet if doesn't exist
          const { data: newDriverWallet } = await supabase
            .from("wallets")
            .insert({
              owner_id: booking.driver_id,
              balance: 0,
              updated_at: new Date().toISOString(),
            })
            .select()
            .single();

          if (newDriverWallet) {
            // Update with earnings
            await supabase
              .from("wallets")
              .update({
                balance: driverEarning,
                updated_at: new Date().toISOString(),
              })
              .eq("id", newDriverWallet.id);

            // Record driver earnings
            await supabase.from("transactions").insert({
              wallet_id: newDriverWallet.id,
              amount: driverEarning,
              type: "earnings",
              description: `Ride earnings - Booking #${bookingId.substring(0, 8)}`,
            });
          }
        } else {
          // Update existing driver wallet
          const newDriverBalance = (driverWallet.balance || 0) + driverEarning;

          await supabase
            .from("wallets")
            .update({
              balance: newDriverBalance,
              updated_at: new Date().toISOString(),
            })
            .eq("id", driverWallet.id);

          // Record driver earnings transaction
          await supabase.from("transactions").insert({
            wallet_id: driverWallet.id,
            amount: driverEarning,
            type: "earnings",
            description: `Ride earnings - Booking #${bookingId.substring(0, 8)}`,
          });
        }

        console.log("✅ Driver payment processed:", driverEarning);
      }

      // 10. Record commission in commissions table
      await supabase.from("commissions").insert({
        booking_id: bookingId,
        total_fare: totalFare,
        commission_rate: COMMISSION_RATE,
        commission_amount: commissionAmount,
        driver_earning: driverEarning,
        processed_at: new Date().toISOString(),
      });

      console.log("✅ Commission recorded");

      // 11. Update booking payment status
      await supabase
        .from("bookings")
        .update({
          payment_status: "paid",
          completed_at: new Date().toISOString(),
        })
        .eq("id", bookingId);

      console.log("✅ Booking payment status updated to PAID");

      return true;
    } catch (error) {
      console.error("❌ Error processing payment:", error);

      // Mark payment as failed on error
      await supabase
        .from("bookings")
        .update({ payment_status: "failed" })
        .eq("id", bookingId);

      return false;
    }
  }

  // NEW: Function to cancel active booking
  async function cancelActiveBooking() {
    if (!activeBooking) return;

    Alert.alert(
      "Cancel Booking",
      "Are you sure you want to cancel this booking?",
      [
        {
          text: "No, Keep It",
          style: "cancel",
        },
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
                  cancellation_reason: "User cancelled",
                })
                .eq("id", activeBooking.id);

              if (error) throw error;

              // If there was a driver assigned, make them available again
              if (activeBooking.driver_id) {
                await supabase
                  .from("driver_details")
                  .update({ is_available: true })
                  .eq("id", activeBooking.driver_id);
              }

              Alert.alert(
                "Booking Cancelled",
                "Your booking has been cancelled.",
              );

              // Update state
              setHasActiveBooking(false);
              setActiveBooking(null);

              // Refresh the screen
              checkActiveBooking();
            } catch (error) {
              console.error("Error cancelling booking:", error);
              Alert.alert(
                "Error",
                "Failed to cancel booking. Please try again.",
              );
            }
          },
        },
      ],
    );
  }

  // NEW: Show cancel booking options
  function showCancelBookingOptions() {
    if (!activeBooking) return;

    let message = "";
    if (activeBooking.status === "pending") {
      message = "Your booking is still pending. Cancel it to book a new ride.";
    } else if (activeBooking.status === "accepted") {
      message =
        "A driver has accepted your booking. Cancelling may affect your rating.";
    } else if (activeBooking.status === "arriving") {
      message =
        "Driver is arriving. Cancelling now may inconvenience the driver.";
    } else if (activeBooking.status === "ongoing") {
      message = "Trip is in progress. You cannot cancel an ongoing trip.";
      Alert.alert("Cannot Cancel", message, [{ text: "OK" }]);
      return;
    }

    Alert.alert("Cancel Booking", message, [
      {
        text: "View Booking Instead",
        onPress: () =>
          router.push({
            pathname: "/(tabs)/map",
            params: { bookingId: activeBooking.id },
          }),
      },
      {
        text: "Cancel Booking",
        style: "destructive",
        onPress: cancelActiveBooking,
      },
      { text: "Keep Booking", style: "cancel" },
    ]);
  }

  async function startDriverSearch(bookingId: string) {
    console.log(`Starting driver search for booking: ${bookingId}`);

    // Poll for available drivers
    setTimeout(async () => {
      const { data: drivers, error } = await supabase
        .from("driver_details")
        .select(
          "id, last_lat, last_lng, current_toda, profiles(full_name, phone_number)",
        )
        .eq("is_available", true)
        .limit(5);

      if (error) {
        console.error("Error fetching drivers:", error);
        return;
      }

      if (drivers && drivers.length > 0) {
        const assignedDriver = drivers[0];

        const { error: updateError } = await supabase
          .from("bookings")
          .update({
            driver_id: assignedDriver.id,
            status: "accepted",
            accepted_at: new Date().toISOString(),
          })
          .eq("id", bookingId);

        if (!updateError) {
          await supabase
            .from("driver_details")
            .update({ is_available: false })
            .eq("id", assignedDriver.id);
        }
      }
    }, 2000);
  }

  // NEW: Get status color for active booking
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
      default:
        return deepNavy;
    }
  };

  // NEW: Get status text
  const getStatusText = (status: string) => {
    switch (status) {
      case "pending":
        return "Waiting for Driver";
      case "accepted":
        return "Driver Assigned";
      case "arriving":
        return "Driver Arriving";
      case "ongoing":
        return "Trip in Progress";
      default:
        return status;
    }
  };

  return (
    <LinearGradient
      colors={[oceanDeep, oceanBlue, tropicalTeal]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.gradientBackground}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.container}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.back()}
            >
              <Ionicons name="arrow-back" size={24} color={white} />
            </TouchableOpacity>

            <Text style={styles.headerTitle}>Book a Ride</Text>
            <Text style={styles.headerSubtitle}>
              Choose your route and book instantly
            </Text>

            {/* Location Status */}
            <View style={styles.locationStatus}>
              <Ionicons
                name={userLocation ? "location" : "location-outline"}
                size={16}
                color={userLocation ? lushGreen : sunshineYellow}
              />
              <Text style={styles.locationStatusText}>
                {userLocation ? "Location enabled" : "Getting location..."}
              </Text>
            </View>
          </View>

          {/* Main Form Card */}
          <View style={styles.formCard}>
            {/* NEW: Active Booking Warning */}
            {hasActiveBooking && (
              <View style={styles.activeBookingWarning}>
                <View style={styles.warningHeader}>
                  <Ionicons
                    name="information-circle"
                    size={24}
                    color={sunshineYellow}
                  />
                  <Text style={styles.warningTitle}>Active Booking Found</Text>
                </View>
                <View style={styles.bookingInfo}>
                  <View style={styles.bookingStatusRow}>
                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor: `${getStatusColor(activeBooking?.status)}15`,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.statusDot,
                          {
                            backgroundColor: getStatusColor(
                              activeBooking?.status,
                            ),
                          },
                        ]}
                      />
                      <Text
                        style={[
                          styles.statusText,
                          { color: getStatusColor(activeBooking?.status) },
                        ]}
                      >
                        {getStatusText(activeBooking?.status)}
                      </Text>
                    </View>
                    <Text style={styles.bookingFare}>
                      ₱{activeBooking?.total_fare || "0"}
                    </Text>
                  </View>

                  <View style={styles.bookingRoute}>
                    <View style={styles.routePoint}>
                      <Ionicons name="location" size={14} color={oceanBlue} />
                      <Text style={styles.routeText} numberOfLines={1}>
                        {activeBooking?.pickup_address}
                      </Text>
                    </View>
                    <View style={styles.routeDivider} />
                    <View style={styles.routePoint}>
                      <Ionicons name="flag" size={14} color={lushGreen} />
                      <Text style={styles.routeText} numberOfLines={1}>
                        {activeBooking?.dropoff_address}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.bookingActions}>
                    <TouchableOpacity
                      style={styles.viewBookingButton}
                      onPress={() =>
                        router.push({
                          pathname: "/(tabs)/map",
                          params: { bookingId: activeBooking?.id },
                        })
                      }
                    >
                      <Ionicons name="eye" size={16} color={oceanBlue} />
                      <Text style={styles.viewBookingText}>View Booking</Text>
                    </TouchableOpacity>

                    {activeBooking?.status !== "ongoing" && (
                      <TouchableOpacity
                        style={styles.cancelBookingButton}
                        onPress={cancelActiveBooking}
                      >
                        <Ionicons
                          name="close-circle"
                          size={16}
                          color="#EF4444"
                        />
                        <Text style={styles.cancelBookingText}>Cancel</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
                <Text style={styles.warningNote}>
                  Complete or cancel this booking before creating a new one.
                </Text>
              </View>
            )}

            {/* PICKUP INPUT */}
            <View style={styles.inputWrapper}>
              <View style={styles.inputLabelRow}>
                <Text style={styles.inputLabel}>Starting Point (TODA)</Text>
                <TouchableOpacity
                  style={styles.useCurrentLocationBtn}
                  onPress={getUserLocation}
                  disabled={isGettingLocation || hasActiveBooking}
                >
                  <Ionicons name="navigate" size={16} color={oceanBlue} />
                  <Text style={styles.useLocationText}>
                    {isGettingLocation ? "Getting..." : "Use Current"}
                  </Text>
                </TouchableOpacity>
              </View>

              <View
                style={[
                  styles.inputContainer,
                  hasActiveBooking && styles.disabledInput,
                ]}
              >
                <Ionicons
                  name="radio-button-on"
                  size={20}
                  color={oceanBlue}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={[
                    styles.input,
                    hasActiveBooking && { color: "#94A3B8" },
                  ]}
                  placeholder="Where are you? (e.g., Tibagan, Malamig)"
                  placeholderTextColor="#94A3B8"
                  value={pickupSearch}
                  onChangeText={(text) => {
                    setPickupSearch(text);
                    setSelectedPickup(null);
                  }}
                  editable={!loading && !hasActiveBooking}
                  returnKeyType="search"
                />
                {pickupSearch && (
                  <TouchableOpacity
                    onPress={() => setPickupSearch("")}
                    disabled={hasActiveBooking}
                  >
                    <Ionicons name="close-circle" size={20} color="#94A3B8" />
                  </TouchableOpacity>
                )}
              </View>

              {/* Pickup Results Dropdown - SIMPLIFIED */}
              {pickupSearch.length > 0 &&
                !selectedPickup &&
                filteredPickups.length > 0 &&
                !hasActiveBooking && (
                  <View style={styles.resultsContainer}>
                    <Text style={styles.resultsTitle}>
                      Available Pickup Points
                    </Text>
                    <ScrollView style={styles.resultsList} nestedScrollEnabled>
                      {filteredPickups.map((item, i) => (
                        <TouchableOpacity
                          key={`pickup-${i}`}
                          style={styles.resultItem}
                          onPress={() => {
                            setSelectedPickup(item);
                            setPickupSearch(item.origin_toda);
                          }}
                        >
                          <Ionicons
                            name="location"
                            size={18}
                            color={oceanBlue}
                          />
                          <View style={{ flex: 1, marginLeft: 12 }}>
                            <Text style={styles.routeText}>
                              {item.origin_toda}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}
            </View>

            {/* DESTINATION INPUT */}
            <View style={styles.inputWrapper}>
              <Text style={styles.inputLabel}>Destination (Barangay)</Text>
              <View
                style={[
                  styles.inputContainer,
                  hasActiveBooking && styles.disabledInput,
                ]}
              >
                <Ionicons
                  name="location"
                  size={20}
                  color="#EF4444"
                  style={styles.inputIcon}
                />
                <TextInput
                  style={[
                    styles.input,
                    hasActiveBooking && { color: "#94A3B8" },
                  ]}
                  placeholder="Where to? (e.g., Poblacion, San Pedro)"
                  placeholderTextColor="#94A3B8"
                  value={destSearch}
                  onChangeText={(text) => {
                    setDestSearch(text);
                    setSelectedDest(null);
                  }}
                  editable={!loading && !hasActiveBooking}
                  returnKeyType="search"
                />
                {destSearch && (
                  <TouchableOpacity
                    onPress={() => setDestSearch("")}
                    disabled={hasActiveBooking}
                  >
                    <Ionicons name="close-circle" size={20} color="#94A3B8" />
                  </TouchableOpacity>
                )}
              </View>

              {/* Destination Results Dropdown - SIMPLIFIED */}
              {destSearch.length > 0 &&
                !selectedDest &&
                filteredDestinations.length > 0 &&
                !hasActiveBooking && (
                  <View style={styles.resultsContainer}>
                    <Text style={styles.resultsTitle}>
                      Available Destinations
                    </Text>
                    <ScrollView style={styles.resultsList} nestedScrollEnabled>
                      {filteredDestinations.map((item, i) => (
                        <TouchableOpacity
                          key={`dest-${i}`}
                          style={styles.resultItem}
                          onPress={() => {
                            setSelectedDest(item);
                            setDestSearch(item.destination_brgy);
                          }}
                        >
                          <Ionicons name="flag" size={18} color="#EF4444" />
                          <View style={{ flex: 1, marginLeft: 12 }}>
                            <Text style={styles.routeText}>
                              {item.destination_brgy}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}
            </View>

            {/* Selected Route & Fare Card - FIXED WHITE BACKGROUND */}
            {calculatedFare &&
              selectedPickup &&
              selectedDest &&
              !hasActiveBooking && (
                <View style={styles.selectedCard}>
                  <LinearGradient
                    colors={[oceanBlue, tropicalTeal]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.selectedGradient}
                  >
                    <View style={styles.selectedHeader}>
                      <Ionicons
                        name="checkmark-circle"
                        size={24}
                        color={white}
                      />
                      <Text
                        style={[
                          styles.selectedTitle,
                          { backgroundColor: "transparent" },
                        ]}
                      >
                        Selected Route
                      </Text>
                    </View>

                    <View style={styles.routeDetails}>
                      <View style={styles.routePoint}>
                        <Ionicons name="location" size={24} color={white} />
                        <View
                          style={{
                            marginLeft: 12,
                            backgroundColor: "transparent",
                          }}
                        >
                          <Text
                            style={[
                              styles.routeLabel,
                              { backgroundColor: "transparent" },
                            ]}
                          >
                            From
                          </Text>
                          <Text
                            style={[
                              styles.routeValue,
                              { backgroundColor: "transparent" },
                            ]}
                          >
                            {selectedPickup.origin_toda}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.routeLine} />

                      <View style={styles.routePoint}>
                        <Ionicons name="flag" size={24} color={white} />
                        <View
                          style={{
                            marginLeft: 12,
                            backgroundColor: "transparent",
                          }}
                        >
                          <Text
                            style={[
                              styles.routeLabel,
                              { backgroundColor: "transparent" },
                            ]}
                          >
                            To
                          </Text>
                          <Text
                            style={[
                              styles.routeValue,
                              { backgroundColor: "transparent" },
                            ]}
                          >
                            {selectedDest.destination_brgy}
                          </Text>
                        </View>
                      </View>
                    </View>

                    <View style={styles.fareDisplay}>
                      <Text
                        style={[
                          styles.fareLabel,
                          { backgroundColor: "transparent" },
                        ]}
                      >
                        Total Fare
                      </Text>
                      <View
                        style={[
                          styles.priceRow,
                          { backgroundColor: "transparent" },
                        ]}
                      >
                        <Text
                          style={[
                            styles.currency,
                            { backgroundColor: "transparent" },
                          ]}
                        >
                          ₱
                        </Text>
                        <Text
                          style={[
                            styles.amount,
                            { backgroundColor: "transparent" },
                          ]}
                        >
                          {calculatedFare.base_fare}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.distanceInfo,
                          { backgroundColor: "transparent" },
                        ]}
                      >
                        {calculatedFare.distance_category} Route
                      </Text>
                    </View>
                  </LinearGradient>
                </View>
              )}

            {/* Route Not Found Warning */}
            {selectedPickup &&
              selectedDest &&
              !calculatedFare &&
              !hasActiveBooking && (
                <View style={styles.warningCard}>
                  <Ionicons name="warning" size={24} color={sunshineYellow} />
                  <Text style={styles.warningText}>
                    No route found between {selectedPickup.origin_toda} and{" "}
                    {selectedDest.destination_brgy}
                  </Text>
                </View>
              )}

            {/* Confirm Button */}
            <TouchableOpacity
              style={[
                styles.confirmButton,
                ((!calculatedFare && !hasActiveBooking) ||
                  loading ||
                  hasActiveBooking) &&
                  styles.disabledButton,
              ]}
              onPress={
                hasActiveBooking
                  ? () => showCancelBookingOptions()
                  : handleConfirmBooking
              }
              disabled={(!calculatedFare && !hasActiveBooking) || loading}
              activeOpacity={0.9}
            >
              <LinearGradient
                colors={
                  hasActiveBooking
                    ? [sunshineYellow, "#F59E0B"]
                    : calculatedFare
                      ? [oceanDeep, oceanBlue]
                      : ["#94A3B8", "#64748B"]
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.confirmGradient}
              >
                {loading ? (
                  <ActivityIndicator color={white} size="small" />
                ) : hasActiveBooking ? (
                  <>
                    <Ionicons name="alert-circle" size={24} color={white} />
                    <Text style={styles.confirmButtonText}>
                      Active Booking - View/Cancel First
                    </Text>
                  </>
                ) : (
                  <>
                    <Ionicons name="car-sport" size={24} color={white} />
                    <Text style={styles.confirmButtonText}>
                      {calculatedFare ? "Confirm Ride Request" : "Select Route"}
                    </Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>

            {/* Quick Navigation */}
            <View style={styles.quickNav}>
              <TouchableOpacity
                style={styles.quickNavItem}
                onPress={() => router.push("/(tabs)/tours")}
              >
                <LinearGradient
                  colors={[tealLight, tropicalTeal]}
                  style={styles.quickNavIcon}
                >
                  <Ionicons name="compass" size={28} color={white} />
                </LinearGradient>
                <Text style={styles.quickNavText}>Book a Tour</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.quickNavItem}
                onPress={() => router.push("/(tabs)/history")}
              >
                <LinearGradient
                  colors={[sunshineYellow, lushGreen]}
                  style={styles.quickNavIcon}
                >
                  <Ionicons name="time" size={28} color={white} />
                </LinearGradient>
                <Text style={styles.quickNavText}>Ride History</Text>
              </TouchableOpacity>
            </View>

            {/* Features */}
            <View style={styles.featuresContainer}>
              <Text style={styles.featuresTitle}>Why Book with TripGabay?</Text>
              <View style={styles.featuresList}>
                <View style={styles.featureItem}>
                  <View
                    style={[
                      styles.featureIcon,
                      { backgroundColor: "rgba(26, 115, 232, 0.1)" },
                    ]}
                  >
                    <Ionicons name="flash" size={22} color={oceanBlue} />
                  </View>
                  <Text style={styles.featureText}>
                    Quick pickup in 2-5 minutes
                  </Text>
                </View>

                <View style={styles.featureItem}>
                  <View
                    style={[
                      styles.featureIcon,
                      { backgroundColor: "rgba(6, 214, 160, 0.1)" },
                    ]}
                  >
                    <Ionicons
                      name="shield-checkmark"
                      size={22}
                      color={lushGreen}
                    />
                  </View>
                  <Text style={styles.featureText}>
                    Verified & safe drivers
                  </Text>
                </View>

                <View style={styles.featureItem}>
                  <View
                    style={[
                      styles.featureIcon,
                      { backgroundColor: "rgba(255, 209, 102, 0.1)" },
                    ]}
                  >
                    <Ionicons name="cash" size={22} color={sunshineYellow} />
                  </View>
                  <Text style={styles.featureText}>
                    Fixed fares, no surprises
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              Serving all 14 barangays of Bustos
            </Text>
            <Text style={styles.footerSubtext}>
              Always wear your helmet and follow traffic rules
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradientBackground: {
    flex: 1,
  },
  container: {
    flex: 1,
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
    backgroundColor: "transparent",
  },
  headerSubtitle: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.9)",
    textAlign: "center",
    marginBottom: 20,
    backgroundColor: "transparent",
  },
  locationStatus: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    alignSelf: "center",
    marginTop: 10,
  },
  locationStatusText: {
    color: "rgba(255, 255, 255, 0.9)",
    fontSize: 14,
    marginLeft: 8,
    backgroundColor: "transparent",
  },
  formCard: {
    backgroundColor: white,
    marginHorizontal: 20,
    borderRadius: 32,
    padding: 30,
    shadowColor: deepNavy,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 25,
    elevation: 15,
    marginBottom: 20,
  },
  // NEW: Active booking warning styles
  activeBookingWarning: {
    backgroundColor: "rgba(255, 209, 102, 0.1)",
    borderRadius: 16,
    padding: 20,
    marginBottom: 25,
    borderWidth: 2,
    borderColor: "rgba(255, 209, 102, 0.3)",
  },
  warningHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 15,
    backgroundColor: "transparent",
  },
  warningTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: deepNavy,
    marginLeft: 10,
    backgroundColor: "transparent",
  },
  bookingInfo: {
    backgroundColor: "transparent",
  },
  bookingStatusRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
    backgroundColor: "transparent",
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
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
  bookingFare: {
    fontSize: 20,
    fontWeight: "800",
    color: deepNavy,
  },
  bookingRoute: {
    marginBottom: 15,
    backgroundColor: "transparent",
  },
  routePoint: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 4,
    backgroundColor: "transparent",
  },
  routeText: {
    flex: 1,
    fontSize: 14,
    color: deepNavy,
    fontWeight: "500",
    marginLeft: 8,
    backgroundColor: "transparent",
  },
  routeDivider: {
    height: 10,
    width: 2,
    backgroundColor: "#E2E8F0",
    marginLeft: 7,
    marginVertical: 2,
  },
  bookingActions: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: "transparent",
  },
  viewBookingButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(26, 115, 232, 0.1)",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  viewBookingText: {
    color: oceanBlue,
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 8,
  },
  cancelBookingButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(239, 68, 68, 0.1)",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  cancelBookingText: {
    color: "#EF4444",
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 8,
  },
  warningNote: {
    fontSize: 12,
    color: "#64748B",
    fontStyle: "italic",
    marginTop: 15,
    textAlign: "center",
    backgroundColor: "transparent",
  },
  inputWrapper: {
    marginBottom: 25,
    backgroundColor: "transparent",
  },
  inputLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    backgroundColor: "transparent",
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: deepNavy,
    marginLeft: 5,
    backgroundColor: "transparent",
  },
  useCurrentLocationBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(26, 115, 232, 0.1)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  useLocationText: {
    fontSize: 12,
    color: oceanBlue,
    fontWeight: "600",
    marginLeft: 4,
    backgroundColor: "transparent",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: lightGray,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: "#E2E8F0",
    paddingHorizontal: 18,
    minHeight: 60,
  },
  disabledInput: {
    backgroundColor: "#F1F5F9",
    borderColor: "#E2E8F0",
    opacity: 0.7,
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    paddingVertical: 18,
    paddingHorizontal: 0,
    fontSize: 16,
    color: deepNavy,
    backgroundColor: "transparent",
  },
  resultsContainer: {
    backgroundColor: "transparent",
    marginTop: 10,
  },
  resultsTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: deepNavy,
    marginBottom: 12,
    backgroundColor: "transparent",
  },
  resultsList: {
    maxHeight: 150,
    backgroundColor: lightGray,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  resultItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    backgroundColor: "transparent",
  },
  selectedCard: {
    marginBottom: 25,
    borderRadius: 24,
    overflow: "hidden",
    shadowColor: tropicalTeal,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 10,
  },
  selectedGradient: {
    padding: 24,
    borderRadius: 24,
  },
  selectedHeader: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
    marginBottom: 20,
  },
  selectedTitle: {
    color: white,
    fontSize: 18,
    fontWeight: "700",
    marginLeft: 10,
  },
  routeDetails: {
    backgroundColor: "transparent",
    marginBottom: 25,
  },

  routeLabel: {
    color: "rgba(255, 255, 255, 0.8)",
    fontSize: 12,
    marginBottom: 2,
  },
  routeValue: {
    color: white,
    fontSize: 16,
    fontWeight: "700",
  },
  routeLine: {
    height: 20,
    width: 2,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    marginLeft: 9,
    marginVertical: 5,
  },
  fareDisplay: {
    backgroundColor: "transparent",
    alignItems: "center",
  },
  fareLabel: {
    color: "rgba(255, 255, 255, 0.9)",
    fontSize: 14,
    marginBottom: 8,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  currency: {
    fontSize: 24,
    fontWeight: "800",
    color: white,
    marginTop: 8,
    marginRight: 4,
  },
  amount: {
    fontSize: 48,
    fontWeight: "900",
    color: white,
  },
  distanceInfo: {
    color: "rgba(255, 255, 255, 0.8)",
    fontSize: 14,
    marginTop: 4,
  },
  warningCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 209, 102, 0.1)",
    padding: 16,
    borderRadius: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "rgba(255, 209, 102, 0.3)",
  },
  warningText: {
    flex: 1,
    marginLeft: 12,
    fontSize: 14,
    color: deepNavy,
    fontWeight: "600",
    backgroundColor: "transparent",
  },
  confirmButton: {
    marginTop: 10,
    marginBottom: 25,
    borderRadius: 22,
    overflow: "hidden",
    shadowColor: oceanDeep,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  disabledButton: {
    opacity: 0.5,
  },
  confirmGradient: {
    padding: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  confirmButtonText: {
    color: white,
    fontSize: 18,
    fontWeight: "700",
    marginLeft: 12,
    letterSpacing: 0.5,
    backgroundColor: "transparent",
  },
  quickNav: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 25,
    backgroundColor: "transparent",
  },
  quickNavItem: {
    alignItems: "center",
    backgroundColor: "transparent",
    flex: 1,
    marginHorizontal: 5,
  },
  quickNavIcon: {
    width: 60,
    height: 60,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  quickNavText: {
    fontSize: 12,
    color: deepNavy,
    textAlign: "center",
    fontWeight: "500",
    backgroundColor: "transparent",
  },
  featuresContainer: {
    backgroundColor: "transparent",
    paddingTop: 25,
    borderTopWidth: 1.5,
    borderTopColor: "#F1F5F9",
  },
  featuresTitle: {
    textAlign: "center",
    fontSize: 18,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 20,
    backgroundColor: "transparent",
  },
  featuresList: {
    backgroundColor: "transparent",
  },
  featureItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
    marginBottom: 12,
  },
  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  featureText: {
    fontSize: 14,
    color: "#64748B",
    flex: 1,
    backgroundColor: "transparent",
  },
  footer: {
    alignItems: "center",
    paddingHorizontal: 30,
    backgroundColor: "transparent",
  },
  footerText: {
    color: "rgba(255, 255, 255, 0.9)",
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 4,
    fontWeight: "600",
    backgroundColor: "transparent",
  },
  footerSubtext: {
    color: "rgba(255, 255, 255, 0.7)",
    fontSize: 12,
    textAlign: "center",
    lineHeight: 18,
    backgroundColor: "transparent",
  },
});
