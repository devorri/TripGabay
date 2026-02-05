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
  Image,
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

const { width, height } = Dimensions.get("window");

// Types
interface TourPackage {
  id: number;
  title: string;
  estimated_duration: string;
  main_image_url: string;
  price?: number;
  description?: string;
}

interface TourItinerary {
  id: number;
  package_id: number;
  sequence_order: number;
  location_name: string;
  activity_description: string;
  duration_stay: string;
  travel_time_from_prev: string;
  image_url?: string;
  lat?: number;
  lng?: number;
}

export default function ToursScreen() {
  const [tours, setTours] = useState<TourPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedTour, setSelectedTour] = useState<TourPackage | null>(null);
  const [itinerary, setItinerary] = useState<TourItinerary[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [driversAvailable, setDriversAvailable] = useState<number>(0);
  const [userBalance, setUserBalance] = useState<number>(0);
  const [userWalletId, setUserWalletId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetchTours();
    checkTourDriverAvailability();
    getUserAndFetchBalance();
  }, []);

  useEffect(() => {
    if (modalVisible && selectedTour) {
      fetchItinerary(selectedTour.id);
    }
  }, [modalVisible, selectedTour]);

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    Promise.all([
      fetchTours(),
      checkTourDriverAvailability(),
      getUserAndFetchBalance(),
    ]).then(() => setRefreshing(false));
  }, []);

  async function getUserAndFetchBalance() {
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
          setUserBalance(0);
          setUserId(null);
          return;
        }

        currentUserId = userData.user.id;
        console.log("Using Supabase Auth user ID:", currentUserId);
      }

      if (!currentUserId) {
        console.log("No user ID found at all");
        setUserBalance(0);
        setUserId(null);
        return;
      }

      setUserId(currentUserId);

      // Now fetch wallet balance with this user ID
      await fetchWalletBalance(currentUserId);
    } catch (error) {
      console.error("Error getting user:", error);
      setUserBalance(0);
      setUserId(null);
    }
  }

  async function fetchWalletBalance(userId: string) {
    try {
      console.log("Fetching wallet for user ID:", userId);

      // Get ALL wallets first to debug
      const { data: allWallets, error: allWalletsError } = await supabase
        .from("wallets")
        .select("id, owner_id, balance")
        .order("updated_at", { ascending: false });

      if (allWalletsError) {
        console.error("Error fetching all wallets:", allWalletsError);
      } else {
        console.log("ALL WALLETS in database:", allWallets);

        // Look for wallet with this specific user ID
        const userWallet = allWallets.find(
          (wallet) => wallet.owner_id === userId,
        );

        if (userWallet) {
          console.log("Found user's wallet:", userWallet);
          const balance = Number(userWallet.balance) || 0;
          setUserBalance(balance);
          setUserWalletId(userWallet.id);
          console.log("Set balance to:", balance);
          return;
        }

        console.log("No wallet found with owner_id:", userId);
      }

      // If no wallet found, create one or find any wallet
      const { data: anyWallet, error: anyError } = await supabase
        .from("wallets")
        .select("id, owner_id, balance")
        .limit(1)
        .single();

      if (anyError) {
        console.log("No wallet found at all, creating one...");

        // Create new wallet
        const { data: newWallet, error: createError } = await supabase
          .from("wallets")
          .insert({
            owner_id: userId,
            balance: 0,
            updated_at: new Date().toISOString(),
          })
          .select()
          .single();

        if (createError) {
          console.error("Error creating wallet:", createError);
          setUserBalance(0);
          setUserWalletId(null);
        } else {
          console.log("New wallet created:", newWallet);
          const balance = Number(newWallet?.balance) || 0;
          setUserBalance(balance);
          setUserWalletId(newWallet?.id || null);
        }
      } else {
        console.log("Found a wallet:", anyWallet);

        // If this wallet has no owner or different owner, update it
        if (!anyWallet.owner_id || anyWallet.owner_id !== userId) {
          console.log("Updating wallet owner to:", userId);
          await supabase
            .from("wallets")
            .update({
              owner_id: userId,
              updated_at: new Date().toISOString(),
            })
            .eq("id", anyWallet.id);
        }

        const balance = Number(anyWallet?.balance) || 0;
        setUserBalance(balance);
        setUserWalletId(anyWallet?.id || null);
        console.log("Set balance to:", balance);
      }
    } catch (error) {
      console.error("Error in fetchWalletBalance:", error);
      setUserBalance(0);
      setUserWalletId(null);
    }
  }

  async function fetchTours() {
    try {
      const { data, error } = await supabase
        .from("tour_packages")
        .select("*")
        .order("id", { ascending: true });

      if (error) throw error;

      if (data) {
        setTours(data);
      }
    } catch (error) {
      console.error("Error fetching tours:", error);
      Alert.alert("Error", "Failed to load tours. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function fetchItinerary(packageId: number) {
    try {
      const { data, error } = await supabase
        .from("tour_itinerary")
        .select("*")
        .eq("package_id", packageId)
        .order("sequence_order", { ascending: true });

      if (error) throw error;
      setItinerary(data || []);
      return data || [];
    } catch (error) {
      console.error("Error fetching itinerary:", error);
      return [];
    }
  }

  async function checkTourDriverAvailability() {
    try {
      const { count, error } = await supabase
        .from("driver_details")
        .select("*", { count: "exact", head: false })
        .eq("is_available", true)
        .eq("tourism_pass", true)
        .eq("tourism_pass_verified", true);

      if (error) throw error;
      setDriversAvailable(count || 0);
    } catch (error) {
      console.error("Error checking driver availability:", error);
    }
  }

  async function handleViewTourDetails(tour: TourPackage) {
    setSelectedTour(tour);

    // Refresh user and balance
    await getUserAndFetchBalance();
    await fetchItinerary(tour.id);

    setModalVisible(true);
  }

  async function handleBookTour(tour: TourPackage) {
    setBookingLoading(true);

    try {
      // 1. Check authentication - check AsyncStorage FIRST
      let currentUserId: string | null = null;

      // Check AsyncStorage
      const storedUserId = await AsyncStorage.getItem("user_id");
      if (storedUserId) {
        currentUserId = storedUserId;
        console.log("Booking - Using AsyncStorage user ID:", currentUserId);
      } else {
        // Fall back to Supabase Auth
        const { data: userData, error: authError } =
          await supabase.auth.getUser();
        if (authError || !userData.user) {
          Alert.alert(
            "Authentication Required",
            "Please login to book a tour.",
          );
          router.push("/(auth)/login");
          return;
        }
        currentUserId = userData.user.id;
        console.log("Booking - Using Supabase Auth user ID:", currentUserId);
      }

      if (!currentUserId) {
        Alert.alert("Authentication Required", "Please login to book a tour.");
        router.push("/(auth)/login");
        return;
      }

      // 2. Get user profile - use the user ID we found
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id, full_name, phone_number")
        .eq("id", currentUserId)
        .single();

      if (profileError || !profileData) {
        Alert.alert("Profile Error", "Please complete your profile first.");
        return;
      }

      // 3. Get FRESH wallet data
      console.log("Getting fresh wallet data for booking...");

      let walletData: any = null;

      // First try to get wallet with this user's owner_id
      const { data: userWallet, error: walletError } = await supabase
        .from("wallets")
        .select("id, owner_id, balance")
        .eq("owner_id", currentUserId)
        .single();

      if (walletError && walletError.code === "PGRST116") {
        // Create new wallet
        console.log("Creating new wallet...");
        const { data: newWallet, error: createError } = await supabase
          .from("wallets")
          .insert({
            owner_id: currentUserId,
            balance: 0,
            updated_at: new Date().toISOString(),
          })
          .select()
          .single();

        if (createError) {
          console.error("Error creating wallet:", createError);
          Alert.alert("Wallet Error", "Unable to access your wallet.");
          return;
        }
        walletData = newWallet;
      } else if (walletError) {
        console.error("Error fetching wallet:", walletError);
        Alert.alert("Wallet Error", "Unable to access your wallet.");
        return;
      } else {
        walletData = userWallet;
      }

      const tourPrice = Number(tour.price) || 999;
      const currentBalance = Number(walletData?.balance) || 0;
      const walletId = walletData?.id;

      console.log("FINAL Booking Check:", {
        tourPrice,
        currentBalance,
        walletId,
        walletData,
        hasEnough: currentBalance >= tourPrice,
      });

      // 4. Check if user has sufficient wallet balance
      if (currentBalance < tourPrice) {
        Alert.alert(
          "Insufficient Balance",
          `You need ₱${tourPrice} to book this tour. Your current balance is ₱${currentBalance.toFixed(2)}.`,
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Add Funds",
              onPress: () => {
                setModalVisible(false);
                router.push("/(tabs)/wallet");
              },
            },
          ],
        );
        return;
      }

      // 5. Find available driver with tourism pass
      const { data: drivers, error: driverError } = await supabase
        .from("driver_details")
        .select(
          `
          id,
          is_available,
          tourism_pass,
          tourism_pass_verified,
          vehicle_type,
          plate_number
        `,
        )
        .eq("is_available", true)
        .eq("tourism_pass", true)
        .eq("tourism_pass_verified", true)
        .limit(1);

      if (driverError || !drivers || drivers.length === 0) {
        Alert.alert(
          "No Available Tour Drivers",
          "Currently no tour drivers are available. Please try again later.",
        );
        return;
      }

      const availableDriver = drivers[0];

      // 6. Get driver profile details
      const { data: driverProfile, error: driverProfileError } = await supabase
        .from("profiles")
        .select("full_name, phone_number")
        .eq("id", availableDriver.id)
        .single();

      if (driverProfileError) {
        console.error("Error fetching driver profile:", driverProfileError);
      }

      // 7. Create tour booking
      const { data: bookingData, error: bookingError } = await supabase
        .from("bookings")
        .insert({
          customer_id: profileData.id,
          driver_id: availableDriver.id,
          booking_type: "tour",
          tour_package_id: tour.id,
          status: "pending",
          total_fare: tourPrice,
          payment_status: "pending",
          created_at: new Date().toISOString(),
          pickup_address: "Tour Starting Point (To be confirmed)",
          dropoff_address: "Tour Ending Point (To be confirmed)",
          origin_toda: "Tour",
          destination_brgy: "Tour",
        })
        .select()
        .single();

      if (bookingError) throw bookingError;

      // 8. Get itinerary for this tour (if not already loaded)
      const itineraryData =
        itinerary.length > 0 ? itinerary : await fetchItinerary(tour.id);

      // 9. Create tour progress entries for each itinerary item
      if (itineraryData.length > 0 && bookingData) {
        const progressPromises = itineraryData.map((item: TourItinerary) =>
          supabase.from("tour_progress").insert({
            booking_id: bookingData.id,
            itinerary_id: item.id,
            status: "pending",
          }),
        );

        const results = await Promise.all(progressPromises);
        const errors = results.filter((r) => r.error);

        if (errors.length > 0) {
          console.error("Errors creating progress entries:", errors);
        }
      }

      // 10. Process payment from wallet
      if (walletId) {
        // Create transaction record
        const { error: transactionError } = await supabase
          .from("transactions")
          .insert({
            wallet_id: walletId,
            amount: -tourPrice,
            type: "payment",
            description: `Tour booking: ${tour.title}`,
          });

        if (transactionError) {
          console.error("Payment recording failed:", transactionError);
        }

        // Update wallet balance
        const newBalance = currentBalance - tourPrice;
        const { error: updateError } = await supabase
          .from("wallets")
          .update({
            balance: newBalance,
            updated_at: new Date().toISOString(),
          })
          .eq("id", walletId);

        if (updateError) {
          console.error("Wallet update failed:", updateError);
        }

        // Update local state
        setUserBalance(newBalance);
        console.log("Updated balance to:", newBalance);
      }

      // 11. Update driver availability
      await supabase
        .from("driver_details")
        .update({ is_available: false })
        .eq("id", availableDriver.id);

      // 12. Update driver count
      setDriversAvailable((prev) => Math.max(0, prev - 1));

      // 13. Success notification
      Alert.alert(
        "🎉 Tour Booked Successfully!",
        `Your "${tour.title}" tour has been confirmed!\n\n` +
          `Driver: ${driverProfile?.full_name || "Tour Guide"}\n` +
          `Vehicle: ${availableDriver.vehicle_type} (${availableDriver.plate_number})\n` +
          `Price: ₱${tourPrice}\n` +
          `Status: Pending driver confirmation\n\n` +
          `You will be notified when your driver accepts the booking.`,
        [
          {
            text: "Track Booking",
            onPress: () => {
              setModalVisible(false);
              router.push(`/(tabs)/history?booking=${bookingData.id}`);
            },
          },
          {
            text: "OK",
            onPress: () => {
              setModalVisible(false);
              router.push("/(tabs)/history");
            },
          },
        ],
      );

      setModalVisible(false);
    } catch (error: any) {
      console.error("Booking error:", error);
      Alert.alert(
        "Booking Failed",
        error.message || "Unable to book tour. Please try again.",
      );
    } finally {
      setBookingLoading(false);
    }
  }

  const renderTourCard = ({ item }: { item: TourPackage }) => (
    <TouchableOpacity
      style={styles.tourCard}
      activeOpacity={0.9}
      onPress={() => handleViewTourDetails(item)}
    >
      {item.main_image_url ? (
        <Image
          source={{ uri: item.main_image_url }}
          style={styles.tourImage}
          resizeMode="cover"
        />
      ) : (
        <LinearGradient
          colors={[tropicalTeal, oceanBlue]}
          style={styles.tourImagePlaceholder}
        >
          <Ionicons name="map-outline" size={40} color={white} />
        </LinearGradient>
      )}

      <LinearGradient
        colors={["rgba(0,0,0,0)", "rgba(0,0,0,0.8)"]}
        style={styles.tourImageOverlay}
      />

      <View style={styles.tourContent}>
        <Text style={styles.tourTitle} numberOfLines={2}>
          {item.title}
        </Text>
        <View style={styles.tourInfoRow}>
          <Ionicons name="time-outline" size={14} color="#94A3B8" />
          <Text style={styles.tourDuration}>
            {item.estimated_duration || "Full Day"}
          </Text>
        </View>

        <View style={styles.tourFooter}>
          <View style={{ backgroundColor: "transparent" }}>
            <Text style={styles.fromText}>Starting from</Text>
            <Text style={styles.tourPrice}>₱{item.price || "999"}</Text>
          </View>
          <TouchableOpacity
            style={styles.viewButton}
            onPress={() => handleViewTourDetails(item)}
          >
            <Text style={styles.viewButtonText}>View Details</Text>
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <LinearGradient
        colors={[oceanDeep, oceanBlue, tropicalTeal]}
        style={styles.loadingContainer}
      >
        <ActivityIndicator size="large" color={white} />
        <Text style={styles.loadingText}>Loading tours...</Text>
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
          <Text style={styles.headerTitle}>Explore Bustos</Text>
          <Text style={styles.headerSubtitle}>
            Discover amazing tours and experiences
          </Text>
        </View>

        {/* Main Content */}
        <View style={styles.mainContent}>
          {/* Stats Banner */}
          <LinearGradient
            colors={[tealLight, tropicalTeal]}
            style={styles.statsBanner}
          >
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{tours.length}</Text>
              <Text style={styles.statLabel}>Tour Packages</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{driversAvailable}</Text>
              <Text style={styles.statLabel}>Drivers Available</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>8hrs</Text>
              <Text style={styles.statLabel}>Avg. Duration</Text>
            </View>
          </LinearGradient>

          {/* Tours List */}
          <View style={styles.toursSection}>
            <Text style={styles.sectionTitle}>Available Tours</Text>
            <Text style={styles.sectionSubtitle}>
              Curated experiences showcasing the best of Bustos
            </Text>

            {tours.length > 0 ? (
              <FlatList
                data={tours}
                renderItem={renderTourCard}
                keyExtractor={(item) => item.id.toString()}
                scrollEnabled={false}
                contentContainerStyle={styles.toursList}
                showsVerticalScrollIndicator={false}
              />
            ) : (
              <View style={styles.emptyTours}>
                <Ionicons name="compass-outline" size={60} color="#E2E8F0" />
                <Text style={styles.emptyText}>No tours available</Text>
                <Text style={styles.emptySubtext}>
                  Check back soon for exciting tours!
                </Text>
                <TouchableOpacity
                  style={styles.refreshButton}
                  onPress={fetchTours}
                >
                  <Text style={styles.refreshButtonText}>Refresh</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Tour Categories */}
          <View style={styles.categoriesSection}>
            <Text style={styles.sectionTitle}>Tour Categories</Text>
            <View style={styles.categoriesGrid}>
              {[
                {
                  icon: "home-outline" as const,
                  label: "Cultural",
                  color: oceanBlue,
                },
                {
                  icon: "leaf-outline" as const,
                  label: "Nature",
                  color: lushGreen,
                },
                {
                  icon: "restaurant-outline" as const,
                  label: "Food",
                  color: sunshineYellow,
                },
                {
                  icon: "heart-outline" as const,
                  label: "Spiritual",
                  color: "#9C27B0",
                },
              ].map((category, index) => (
                <TouchableOpacity key={index} style={styles.categoryCard}>
                  <View
                    style={[
                      styles.categoryIcon,
                      { backgroundColor: `${category.color}15` },
                    ]}
                  >
                    <Ionicons
                      name={category.icon}
                      size={24}
                      color={category.color}
                    />
                  </View>
                  <Text style={styles.categoryLabel}>{category.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* What's Included */}
          <View style={styles.includedSection}>
            <Text style={styles.sectionTitle}>What's Included</Text>
            <View style={styles.includedList}>
              {[
                {
                  icon: "car-outline" as const,
                  text: "Comfortable transportation",
                },
                { icon: "person-outline" as const, text: "Expert local guide" },
                {
                  icon: "fast-food-outline" as const,
                  text: "Meals as per itinerary",
                },
                {
                  icon: "camera-outline" as const,
                  text: "Photo opportunities",
                },
                { icon: "shield-checkmark" as const, text: "Travel insurance" },
                { icon: "water-outline" as const, text: "Drinking water" },
              ].map((item, index) => (
                <View key={index} style={styles.includedItem}>
                  <Ionicons name={item.icon} size={20} color={tropicalTeal} />
                  <Text style={styles.includedText}>{item.text}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.spacer} />
        </View>
      </ScrollView>

      {/* Tour Details Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {selectedTour && (
              <>
                <ScrollView
                  style={styles.modalScrollView}
                  showsVerticalScrollIndicator={false}
                >
                  {/* Modal Header */}
                  <View style={styles.modalHeader}>
                    <TouchableOpacity
                      style={styles.modalCloseButton}
                      onPress={() => setModalVisible(false)}
                    >
                      <Ionicons name="close" size={24} color={deepNavy} />
                    </TouchableOpacity>
                    <Text style={styles.modalTitle}>{selectedTour.title}</Text>
                  </View>

                  {/* Tour Image */}
                  {selectedTour.main_image_url ? (
                    <Image
                      source={{ uri: selectedTour.main_image_url }}
                      style={styles.modalImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <LinearGradient
                      colors={[tropicalTeal, oceanBlue]}
                      style={styles.modalImagePlaceholder}
                    >
                      <Ionicons name="map-outline" size={50} color={white} />
                    </LinearGradient>
                  )}

                  {/* Tour Info */}
                  <View style={styles.modalInfo}>
                    <View style={styles.priceContainer}>
                      <Text style={styles.priceLabel}>Tour Price</Text>
                      <Text style={styles.modalPrice}>
                        ₱{selectedTour.price || "999"}
                      </Text>
                    </View>

                    <View style={styles.durationContainer}>
                      <Ionicons name="time-outline" size={20} color="#64748B" />
                      <Text style={styles.modalDuration}>
                        {selectedTour.estimated_duration}
                      </Text>
                    </View>
                  </View>

                  {/* Availability Status */}
                  <View style={styles.availabilitySection}>
                    <Ionicons
                      name="car-outline"
                      size={20}
                      color={tropicalTeal}
                    />
                    <Text style={styles.availabilityText}>
                      {driversAvailable > 0
                        ? `✓ ${driversAvailable} tour driver${driversAvailable > 1 ? "s" : ""} available`
                        : "⏳ Waiting for available tour drivers"}
                    </Text>
                  </View>

                  {/* Wallet Balance Check */}
                  <View style={styles.balanceSection}>
                    <Ionicons
                      name="wallet-outline"
                      size={20}
                      color={lushGreen}
                    />
                    <Text style={styles.balanceText}>
                      Your wallet balance: ₱{userBalance.toFixed(2)}
                    </Text>
                    {userBalance < (Number(selectedTour?.price) || 999) && (
                      <TouchableOpacity
                        style={styles.topUpButton}
                        onPress={() => {
                          setModalVisible(false);
                          router.push("/(tabs)/wallet");
                        }}
                      >
                        <Text style={styles.topUpButtonText}>Add Funds</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  {/* Description */}
                  <View style={styles.descriptionSection}>
                    <Text style={styles.sectionTitle}>About This Tour</Text>
                    <Text style={styles.descriptionText}>
                      {selectedTour.description ||
                        "Experience the best of Bustos with this curated tour package."}
                    </Text>
                  </View>

                  {/* Itinerary */}
                  {itinerary.length > 0 && (
                    <View style={styles.itinerarySection}>
                      <Text style={styles.sectionTitle}>Tour Itinerary</Text>
                      {itinerary.map((item, index) => (
                        <View key={item.id} style={styles.itineraryItem}>
                          <View style={styles.itineraryMarker}>
                            <Text style={styles.itineraryNumber}>
                              {index + 1}
                            </Text>
                          </View>
                          <View style={styles.itineraryContent}>
                            <Text style={styles.itineraryLocation}>
                              {item.location_name}
                            </Text>
                            <Text style={styles.itineraryActivity}>
                              {item.activity_description}
                            </Text>
                            <View style={styles.itineraryDetails}>
                              <Text style={styles.itineraryDuration}>
                                ⏱️ {item.duration_stay}
                              </Text>
                              {item.travel_time_from_prev !== "0 mins" && (
                                <Text style={styles.itineraryTravel}>
                                  🚗 {item.travel_time_from_prev} travel
                                </Text>
                              )}
                            </View>
                          </View>
                        </View>
                      ))}
                      <Text style={styles.itineraryNote}>
                        * Tour progress will be tracked at each itinerary point
                      </Text>
                    </View>
                  )}

                  {/* Booking Info */}
                  <View style={styles.bookingInfo}>
                    <Text style={styles.bookingTitle}>Ready to Explore?</Text>
                    <View style={styles.bookingPoints}>
                      <View style={styles.bookingPoint}>
                        <Ionicons
                          name="checkmark-circle"
                          size={20}
                          color={lushGreen}
                        />
                        <Text style={styles.bookingPointText}>
                          Instant confirmation
                        </Text>
                      </View>
                      <View style={styles.bookingPoint}>
                        <Ionicons
                          name="checkmark-circle"
                          size={20}
                          color={lushGreen}
                        />
                        <Text style={styles.bookingPointText}>
                          Free cancellation up to 24h
                        </Text>
                      </View>
                      <View style={styles.bookingPoint}>
                        <Ionicons
                          name="checkmark-circle"
                          size={20}
                          color={lushGreen}
                        />
                        <Text style={styles.bookingPointText}>
                          Tour progress tracking
                        </Text>
                      </View>
                      <View style={styles.bookingPoint}>
                        <Ionicons
                          name="checkmark-circle"
                          size={20}
                          color={lushGreen}
                        />
                        <Text style={styles.bookingPointText}>
                          Verified tourism drivers
                        </Text>
                      </View>
                    </View>
                  </View>
                </ScrollView>

                {/* Action Buttons */}
                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={[
                      styles.bookButton,
                      (driversAvailable === 0 ||
                        userBalance < (Number(selectedTour.price) || 999)) &&
                        styles.bookButtonDisabled,
                    ]}
                    onPress={() => handleBookTour(selectedTour)}
                    disabled={
                      bookingLoading ||
                      driversAvailable === 0 ||
                      userBalance < (Number(selectedTour.price) || 999)
                    }
                  >
                    {bookingLoading ? (
                      <ActivityIndicator color={white} size="small" />
                    ) : (
                      <>
                        <Ionicons
                          name="calendar-outline"
                          size={20}
                          color={white}
                        />
                        <Text style={styles.bookButtonText}>
                          Book This Tour
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                  {(driversAvailable === 0 ||
                    userBalance < (Number(selectedTour.price) || 999)) && (
                    <Text style={styles.disabledText}>
                      {driversAvailable === 0
                        ? "No drivers available"
                        : userBalance < (Number(selectedTour.price) || 999)
                          ? "Insufficient balance"
                          : ""}
                    </Text>
                  )}
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
}

// Styles remain the same...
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
  statsBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    marginHorizontal: 20,
    marginBottom: 30,
    padding: 20,
    borderRadius: 20,
    shadowColor: tropicalTeal,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 8,
  },
  statItem: {
    alignItems: "center",
    backgroundColor: "transparent",
  },
  statNumber: {
    fontSize: 28,
    fontWeight: "800",
    color: white,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.9)",
    fontWeight: "600",
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
  },
  toursSection: {
    paddingHorizontal: 20,
    marginBottom: 30,
    backgroundColor: "transparent",
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 8,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: "#64748B",
    marginBottom: 20,
    lineHeight: 20,
  },
  toursList: {
    paddingBottom: 10,
  },
  tourCard: {
    backgroundColor: white,
    borderRadius: 20,
    marginBottom: 16,
    overflow: "hidden",
    shadowColor: deepNavy,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 15,
    elevation: 5,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    position: "relative",
  },
  tourImage: {
    width: "100%",
    height: 180,
  },
  tourImagePlaceholder: {
    width: "100%",
    height: 180,
    alignItems: "center",
    justifyContent: "center",
  },
  tourImageOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 100,
  },
  tourContent: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
    backgroundColor: "transparent",
  },
  tourTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: white,
    marginBottom: 8,
  },
  tourInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    backgroundColor: "transparent",
  },
  tourDuration: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.9)",
    marginLeft: 6,
  },
  tourFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  fromText: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.8)",
    marginBottom: 2,
    backgroundColor: "transparent",
  },
  tourPrice: {
    fontSize: 24,
    fontWeight: "800",
    color: white,
    backgroundColor: "transparent",
  },
  viewButton: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.3)",
  },
  viewButtonText: {
    color: white,
    fontSize: 14,
    fontWeight: "600",
  },
  emptyTours: {
    alignItems: "center",
    paddingVertical: 60,
    backgroundColor: lightGray,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "#E2E8F0",
    borderStyle: "dashed",
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "700",
    color: deepNavy,
    marginTop: 20,
  },
  emptySubtext: {
    fontSize: 14,
    color: "#64748B",
    marginTop: 8,
    textAlign: "center",
    marginBottom: 20,
  },
  refreshButton: {
    backgroundColor: oceanBlue,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  refreshButtonText: {
    color: white,
    fontSize: 14,
    fontWeight: "600",
  },
  categoriesSection: {
    paddingHorizontal: 20,
    marginBottom: 30,
    backgroundColor: "transparent",
  },
  categoriesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    backgroundColor: "transparent",
  },
  categoryCard: {
    width: "48%",
    alignItems: "center",
    backgroundColor: lightGray,
    borderRadius: 16,
    padding: 20,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  categoryIcon: {
    width: 60,
    height: 60,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  categoryLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: deepNavy,
    textAlign: "center",
  },
  includedSection: {
    paddingHorizontal: 20,
    marginBottom: 30,
    backgroundColor: "transparent",
  },
  includedList: {
    backgroundColor: lightGray,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  includedItem: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    backgroundColor: "transparent",
  },
  includedText: {
    fontSize: 14,
    color: "#64748B",
    marginLeft: 12,
    flex: 1,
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
    maxHeight: height * 0.9,
  },
  modalScrollView: {
    maxHeight: height * 0.7,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    backgroundColor: "transparent",
  },
  modalCloseButton: {
    padding: 8,
  },
  modalTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: "700",
    color: deepNavy,
    marginLeft: 12,
  },
  modalImage: {
    width: "100%",
    height: 200,
  },
  modalImagePlaceholder: {
    width: "100%",
    height: 200,
    alignItems: "center",
    justifyContent: "center",
  },
  modalInfo: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    backgroundColor: "transparent",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  priceContainer: {
    backgroundColor: "transparent",
  },
  priceLabel: {
    fontSize: 12,
    color: "#64748B",
    marginBottom: 4,
  },
  modalPrice: {
    fontSize: 32,
    fontWeight: "800",
    color: oceanBlue,
  },
  durationContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: lightGray,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  modalDuration: {
    fontSize: 14,
    color: deepNavy,
    fontWeight: "600",
    marginLeft: 8,
  },
  availabilitySection: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: "#F0F9FF",
    marginHorizontal: 20,
    marginTop: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E0F2FE",
  },
  availabilityText: {
    fontSize: 14,
    color: deepNavy,
    fontWeight: "500",
    marginLeft: 10,
    flex: 1,
  },
  balanceSection: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: "#F0FDF4",
    marginHorizontal: 20,
    marginTop: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#DCFCE7",
  },
  balanceText: {
    fontSize: 14,
    color: deepNavy,
    fontWeight: "500",
    marginLeft: 10,
    flex: 1,
  },
  topUpButton: {
    backgroundColor: lushGreen,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  topUpButtonText: {
    color: white,
    fontSize: 12,
    fontWeight: "600",
  },
  descriptionSection: {
    padding: 20,
    backgroundColor: "transparent",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  descriptionText: {
    fontSize: 15,
    color: "#64748B",
    lineHeight: 22,
    marginTop: 8,
  },
  itinerarySection: {
    padding: 20,
    backgroundColor: "transparent",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  itineraryItem: {
    flexDirection: "row",
    marginBottom: 20,
    backgroundColor: "transparent",
  },
  itineraryMarker: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: oceanBlue,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
    marginTop: 4,
  },
  itineraryNumber: {
    color: white,
    fontSize: 14,
    fontWeight: "700",
  },
  itineraryContent: {
    flex: 1,
    backgroundColor: "transparent",
  },
  itineraryLocation: {
    fontSize: 16,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 4,
  },
  itineraryActivity: {
    fontSize: 14,
    color: "#64748B",
    marginBottom: 8,
    lineHeight: 20,
  },
  itineraryDetails: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  itineraryDuration: {
    fontSize: 12,
    color: oceanBlue,
    marginRight: 16,
    fontWeight: "500",
  },
  itineraryTravel: {
    fontSize: 12,
    color: tropicalTeal,
    fontWeight: "500",
  },
  itineraryNote: {
    fontSize: 12,
    color: "#94A3B8",
    fontStyle: "italic",
    marginTop: 10,
    textAlign: "center",
  },
  bookingInfo: {
    padding: 20,
    backgroundColor: "transparent",
  },
  bookingTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 16,
    textAlign: "center",
  },
  bookingPoints: {
    backgroundColor: "transparent",
  },
  bookingPoint: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    backgroundColor: "transparent",
  },
  bookingPointText: {
    fontSize: 14,
    color: "#64748B",
    marginLeft: 12,
    flex: 1,
  },
  modalActions: {
    padding: 20,
    backgroundColor: white,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
  },
  bookButton: {
    backgroundColor: oceanBlue,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 18,
    borderRadius: 16,
    shadowColor: oceanDeep,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  bookButtonDisabled: {
    backgroundColor: "#CBD5E1",
  },
  bookButtonText: {
    color: white,
    fontSize: 18,
    fontWeight: "700",
    marginLeft: 12,
  },
  disabledText: {
    fontSize: 12,
    color: "#EF4444",
    textAlign: "center",
    marginTop: 8,
    fontWeight: "500",
  },
});
