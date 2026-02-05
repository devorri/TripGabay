import { Text, View } from "@/components/Themed";
import { supabase } from "@/lib/supabase";
import { FontAwesome, Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Dimensions,
    FlatList,
    Modal,
    RefreshControl,
    ScrollView,
    StyleSheet,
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
const tourismPurple = "#8B5CF6";
const errorRed = "#EF4444";

const { width } = Dimensions.get("window");

interface Driver {
  id: string;
  full_name: string;
  phone_number: string;
  email: string;
  is_verified: boolean;
  created_at: string;
  profile_photo_url?: string;
  driver_details: {
    license_number: string;
    vehicle_type: string;
    plate_number: string;
    vehicle_photo_url?: string;
    current_toda: string;
    is_available: boolean;
    last_lat?: number;
    last_lng?: number;
    last_updated?: string;
    license_photo_url?: string;
    nbi_clearance_url?: string;
    tourism_pass: boolean;
    tourism_pass_verified: boolean;
    tourism_pass_verified_at?: string;
    tourism_pass_photo_url?: string;
  };
  wallet: {
    balance: number;
  };
  stats?: {
    total_rides: number;
    total_earnings: number;
    avg_rating: number;
  };
}

// Type for FontAwesome icon names
type FontAwesomeName = React.ComponentProps<typeof FontAwesome>["name"];

export default function AdminDriversScreen() {
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [filteredDrivers, setFilteredDrivers] = useState<Driver[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "verified" | "unverified" | "available" | "unavailable"
  >("all");
  const [tourismFilter, setTourismFilter] = useState<"all" | "yes" | "no">(
    "all",
  );
  const [sortBy, setSortBy] = useState<"name" | "joined" | "toda" | "earnings">(
    "joined",
  );
  const [selectedDriver, setSelectedDriver] = useState<Driver | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editForm, setEditForm] = useState({
    full_name: "",
    phone_number: "",
    email: "",
    is_verified: false,
    current_toda: "",
    vehicle_type: "",
    plate_number: "",
    is_available: false,
    tourism_pass: false,
    tourism_pass_verified: false,
  });
  const [editing, setEditing] = useState(false);
  const router = useRouter();

  useEffect(() => {
    fetchDrivers();
  }, []);

  useEffect(() => {
    filterAndSortDrivers();
  }, [drivers, searchQuery, statusFilter, tourismFilter, sortBy]);

  async function fetchDrivers() {
    setLoading(true);
    try {
      // Fetch drivers with all related data - using the correct relationship
      const { data, error } = await supabase
        .from("profiles")
        .select(
          `
        id,
        full_name,
        phone_number,
        email,
        is_verified,
        created_at,
        profile_photo_url,
        driver_details!driver_details_id_fkey (
          license_number,
          vehicle_type,
          plate_number,
          vehicle_photo_url,
          current_toda,
          is_available,
          last_lat,
          last_lng,
          last_updated,
          license_photo_url,
          nbi_clearance_url,
          tourism_pass,
          tourism_pass_verified,
          tourism_pass_verified_at,
          tourism_pass_photo_url
        ),
        wallets (
          balance
        )
      `,
        )
        .eq("role", "driver")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching drivers:", error);
        Alert.alert("Error", "Failed to load drivers");
        return;
      }

      // Format the drivers data
      const formattedDrivers: Driver[] = (data || []).map((driver: any) => {
        const driverDetail = driver.driver_details || {};
        const wallet = driver.wallets?.[0] || { balance: 0 };

        return {
          id: driver.id,
          full_name: driver.full_name,
          phone_number: driver.phone_number,
          email: driver.email || "",
          is_verified: driver.is_verified,
          created_at: driver.created_at,
          profile_photo_url: driver.profile_photo_url,
          driver_details: {
            license_number: driverDetail.license_number || "N/A",
            vehicle_type: driverDetail.vehicle_type || "TRICYCLE",
            plate_number: driverDetail.plate_number || "N/A",
            vehicle_photo_url: driverDetail.vehicle_photo_url,
            current_toda: driverDetail.current_toda || "Not specified",
            is_available: driverDetail.is_available || false,
            last_lat: driverDetail.last_lat,
            last_lng: driverDetail.last_lng,
            last_updated: driverDetail.last_updated,
            license_photo_url: driverDetail.license_photo_url,
            nbi_clearance_url: driverDetail.nbi_clearance_url,
            tourism_pass: driverDetail.tourism_pass || false,
            tourism_pass_verified: driverDetail.tourism_pass_verified || false,
            tourism_pass_verified_at: driverDetail.tourism_pass_verified_at,
            tourism_pass_photo_url: driverDetail.tourism_pass_photo_url,
          },
          wallet: {
            balance: wallet.balance || 0,
          },
          stats: {
            total_rides: Math.floor(Math.random() * 100), // Placeholder
            total_earnings: Math.floor(Math.random() * 50000), // Placeholder
            avg_rating: parseFloat((Math.random() * 2 + 3).toFixed(1)), // Placeholder 3-5 stars
          },
        };
      });

      setDrivers(formattedDrivers);
    } catch (error) {
      console.error("Error:", error);
      Alert.alert("Error", "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  function filterAndSortDrivers() {
    let filtered = [...drivers];

    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (driver) =>
          driver.full_name.toLowerCase().includes(query) ||
          driver.phone_number.includes(query) ||
          driver.email.toLowerCase().includes(query) ||
          driver.driver_details.plate_number.toLowerCase().includes(query) ||
          driver.driver_details.license_number.toLowerCase().includes(query),
      );
    }

    // Apply status filter
    if (statusFilter !== "all") {
      switch (statusFilter) {
        case "verified":
          filtered = filtered.filter((d) => d.is_verified);
          break;
        case "unverified":
          filtered = filtered.filter((d) => !d.is_verified);
          break;
        case "available":
          filtered = filtered.filter((d) => d.driver_details.is_available);
          break;
        case "unavailable":
          filtered = filtered.filter((d) => !d.driver_details.is_available);
          break;
      }
    }

    // Apply tourism filter
    if (tourismFilter !== "all") {
      if (tourismFilter === "yes") {
        filtered = filtered.filter((d) => d.driver_details.tourism_pass);
      } else {
        filtered = filtered.filter((d) => !d.driver_details.tourism_pass);
      }
    }

    // Apply sorting
    filtered.sort((a, b) => {
      switch (sortBy) {
        case "name":
          return a.full_name.localeCompare(b.full_name);
        case "joined":
          return (
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          );
        case "toda":
          return a.driver_details.current_toda.localeCompare(
            b.driver_details.current_toda,
          );
        case "earnings":
          return (
            (b.stats?.total_earnings || 0) - (a.stats?.total_earnings || 0)
          );
        default:
          return 0;
      }
    });

    setFilteredDrivers(filtered);
  }

  function openDriverDetails(driver: Driver) {
    setSelectedDriver(driver);
    setModalVisible(true);
  }

  function openEditDriver(driver: Driver) {
    setSelectedDriver(driver);
    setEditForm({
      full_name: driver.full_name,
      phone_number: driver.phone_number,
      email: driver.email,
      is_verified: driver.is_verified,
      current_toda: driver.driver_details.current_toda,
      vehicle_type: driver.driver_details.vehicle_type,
      plate_number: driver.driver_details.plate_number,
      is_available: driver.driver_details.is_available,
      tourism_pass: driver.driver_details.tourism_pass,
      tourism_pass_verified: driver.driver_details.tourism_pass_verified,
    });
    setEditModalVisible(true);
  }

  async function updateDriver() {
    if (!selectedDriver) return;

    setEditing(true);
    try {
      // Update profile
      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          full_name: editForm.full_name,
          email: editForm.email,
          phone_number: editForm.phone_number,
          is_verified: editForm.is_verified,
        })
        .eq("id", selectedDriver.id);

      if (profileError) throw profileError;

      // Update driver details
      const { error: driverError } = await supabase
        .from("driver_details")
        .update({
          current_toda: editForm.current_toda,
          vehicle_type: editForm.vehicle_type,
          plate_number: editForm.plate_number,
          is_available: editForm.is_available,
          tourism_pass: editForm.tourism_pass,
          tourism_pass_verified: editForm.tourism_pass_verified,
        })
        .eq("id", selectedDriver.id);

      if (driverError) throw driverError;

      Alert.alert("Success", "Driver updated successfully!", [
        {
          text: "OK",
          onPress: () => {
            setEditModalVisible(false);
            fetchDrivers();
          },
        },
      ]);
    } catch (error) {
      console.error("Error updating driver:", error);
      Alert.alert("Error", "Failed to update driver");
    } finally {
      setEditing(false);
    }
  }

  async function toggleVerification(driver: Driver) {
    Alert.alert(
      driver.is_verified ? "Unverify Driver" : "Verify Driver",
      `Are you sure you want to ${driver.is_verified ? "unverify" : "verify"} ${driver.full_name}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: driver.is_verified ? "Unverify" : "Verify",
          style: driver.is_verified ? "destructive" : "default",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("profiles")
                .update({ is_verified: !driver.is_verified })
                .eq("id", driver.id);

              if (error) throw error;

              Alert.alert(
                "Success",
                `Driver ${driver.is_verified ? "unverified" : "verified"}!`,
                [{ text: "OK", onPress: () => fetchDrivers() }],
              );
            } catch (error) {
              console.error("Error updating verification:", error);
              Alert.alert("Error", "Failed to update verification");
            }
          },
        },
      ],
    );
  }

  async function toggleAvailability(driver: Driver) {
    Alert.alert(
      driver.driver_details.is_available
        ? "Deactivate Driver"
        : "Activate Driver",
      `Are you sure you want to ${driver.driver_details.is_available ? "deactivate" : "activate"} ${driver.full_name}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: driver.driver_details.is_available ? "Deactivate" : "Activate",
          style: "default",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("driver_details")
                .update({
                  is_available: !driver.driver_details.is_available,
                })
                .eq("id", driver.id);

              if (error) throw error;

              Alert.alert(
                "Success",
                `Driver ${driver.driver_details.is_available ? "deactivated" : "activated"}!`,
                [{ text: "OK", onPress: () => fetchDrivers() }],
              );
            } catch (error) {
              console.error("Error updating availability:", error);
              Alert.alert("Error", "Failed to update availability");
            }
          },
        },
      ],
    );
  }

  async function toggleTourismPass(driver: Driver) {
    const currentStatus = driver.driver_details.tourism_pass_verified;
    Alert.alert(
      currentStatus ? "Revoke Tourism Pass" : "Verify Tourism Pass",
      `Are you sure you want to ${currentStatus ? "revoke" : "verify"} tourism pass for ${driver.full_name}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: currentStatus ? "Revoke" : "Verify",
          style: currentStatus ? "destructive" : "default",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("driver_details")
                .update({
                  tourism_pass_verified: !currentStatus,
                  tourism_pass_verified_at: !currentStatus
                    ? new Date().toISOString()
                    : null,
                })
                .eq("id", driver.id);

              if (error) throw error;

              Alert.alert(
                "Success",
                `Tourism pass ${currentStatus ? "revoked" : "verified"}!`,
                [{ text: "OK", onPress: () => fetchDrivers() }],
              );
            } catch (error) {
              console.error("Error updating tourism pass:", error);
              Alert.alert("Error", "Failed to update tourism pass");
            }
          },
        },
      ],
    );
  }

  async function deleteDriver(driver: Driver) {
    Alert.alert(
      "Delete Driver",
      `Are you sure you want to delete ${driver.full_name}? This will also remove all their driver details and cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              // Delete driver details first
              await supabase
                .from("driver_details")
                .delete()
                .eq("id", driver.id);

              // Delete wallet
              await supabase.from("wallets").delete().eq("owner_id", driver.id);

              // Update profile to customer (or delete if you want)
              const { error } = await supabase
                .from("profiles")
                .update({ role: "customer" })
                .eq("id", driver.id);

              if (error) throw error;

              Alert.alert("Success", "Driver converted to customer!", [
                { text: "OK", onPress: () => fetchDrivers() },
              ]);
            } catch (error) {
              console.error("Error deleting driver:", error);
              Alert.alert("Error", "Failed to delete driver");
            }
          },
        },
      ],
    );
  }

  function getStats() {
    const totalDrivers = drivers.length;
    const verified = drivers.filter((d) => d.is_verified).length;
    const available = drivers.filter(
      (d) => d.driver_details.is_available,
    ).length;
    const tourism = drivers.filter((d) => d.driver_details.tourism_pass).length;
    const tourismVerified = drivers.filter(
      (d) => d.driver_details.tourism_pass_verified,
    ).length;

    return { totalDrivers, verified, available, tourism, tourismVerified };
  }

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    fetchDrivers().then(() => setRefreshing(false));
  }, []);

  const stats = getStats();

  const FilterButton = ({ label, value, active }: any) => (
    <TouchableOpacity
      style={[styles.filterButton, active && styles.filterButtonActive]}
      onPress={() => {
        if (label.includes("Status")) setStatusFilter(value);
        else if (label.includes("Tourism")) setTourismFilter(value);
        else if (label.includes("Sort")) setSortBy(value);
      }}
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

  const StatCard = ({ icon, value, label, color }: any) => (
    <View
      style={[
        styles.statCard,
        { backgroundColor: `${color}15`, borderColor: `${color}30` },
      ]}
    >
      <FontAwesome name={icon as FontAwesomeName} size={20} color={color} />
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );

  const DriverCard = ({ driver }: { driver: Driver }) => (
    <TouchableOpacity
      style={styles.driverCard}
      onPress={() => openDriverDetails(driver)}
      activeOpacity={0.7}
    >
      <View style={styles.driverHeader}>
        <View style={styles.driverAvatar}>
          {driver.profile_photo_url ? (
            <View
              style={[styles.avatarIcon, { backgroundColor: tropicalTeal }]}
            >
              <FontAwesome name="user" size={20} color={white} />
            </View>
          ) : (
            <FontAwesome name="car" size={24} color={tropicalTeal} />
          )}
          {driver.driver_details.is_available && (
            <View style={styles.onlineBadge} />
          )}
        </View>
        <View style={styles.driverInfo}>
          <Text style={styles.driverName} numberOfLines={1}>
            {driver.full_name}
          </Text>
          <Text style={styles.driverContact} numberOfLines={1}>
            {driver.phone_number} {driver.email ? `• ${driver.email}` : ""}
          </Text>
          <View style={styles.driverMeta}>
            <View style={styles.vehicleBadge}>
              <Ionicons name="car" size={10} color={oceanBlue} />
              <Text style={styles.vehicleText}>
                {driver.driver_details.vehicle_type}
              </Text>
            </View>
            <View
              style={[styles.todaBadge, { backgroundColor: `${oceanBlue}15` }]}
            >
              <Text style={[styles.todaText, { color: oceanBlue }]}>
                {driver.driver_details.current_toda}
              </Text>
            </View>
            {!driver.is_verified && (
              <View style={styles.unverifiedBadge}>
                <Ionicons name="warning" size={10} color={sunshineYellow} />
                <Text style={styles.unverifiedText}>Unverified</Text>
              </View>
            )}
            {driver.driver_details.tourism_pass && (
              <View
                style={[
                  styles.tourismBadge,
                  {
                    backgroundColor: driver.driver_details.tourism_pass_verified
                      ? tourismPurple
                      : `${tourismPurple}15`,
                  },
                ]}
              >
                <FontAwesome
                  name="star"
                  size={10}
                  color={
                    driver.driver_details.tourism_pass_verified
                      ? white
                      : tourismPurple
                  }
                />
                <Text
                  style={[
                    styles.tourismText,
                    {
                      color: driver.driver_details.tourism_pass_verified
                        ? white
                        : tourismPurple,
                    },
                  ]}
                >
                  {driver.driver_details.tourism_pass_verified
                    ? "Tour Guide ✓"
                    : "Tourism"}
                </Text>
              </View>
            )}
          </View>
        </View>
        <View style={styles.driverStats}>
          <Text style={styles.balanceLabel}>Balance</Text>
          <Text style={styles.balanceAmount}>
            ₱{driver.wallet.balance.toFixed(2)}
          </Text>
          <View style={styles.ratingContainer}>
            <Ionicons name="star" size={12} color={sunshineYellow} />
            <Text style={styles.ratingText}>
              {driver.stats?.avg_rating.toFixed(1) || "5.0"}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.driverFooter}>
        <View style={styles.plateContainer}>
          <Ionicons name="document-text" size={12} color="#64748B" />
          <Text style={styles.plateText}>
            {driver.driver_details.license_number} •{" "}
            {driver.driver_details.plate_number}
          </Text>
        </View>
        <Text style={styles.joinedDate}>
          Joined: {new Date(driver.created_at).toLocaleDateString()}
        </Text>
        <View style={styles.driverActions}>
          <TouchableOpacity
            style={[
              styles.actionButton,
              { backgroundColor: `${tropicalTeal}15` },
            ]}
            onPress={(e) => {
              e.stopPropagation();
              toggleAvailability(driver);
            }}
          >
            <Ionicons
              name={
                driver.driver_details.is_available ? "toggle" : "toggle-outline"
              }
              size={16}
              color={tropicalTeal}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: `${lushGreen}15` }]}
            onPress={(e) => {
              e.stopPropagation();
              toggleVerification(driver);
            }}
          >
            <Ionicons
              name={driver.is_verified ? "checkmark-circle" : "close-circle"}
              size={16}
              color={driver.is_verified ? lushGreen : sunshineYellow}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: `${oceanBlue}15` }]}
            onPress={(e) => {
              e.stopPropagation();
              openEditDriver(driver);
            }}
          >
            <Ionicons name="create" size={16} color={oceanBlue} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: `${errorRed}15` }]}
            onPress={(e) => {
              e.stopPropagation();
              deleteDriver(driver);
            }}
          >
            <Ionicons name="trash" size={16} color={errorRed} />
          </TouchableOpacity>
        </View>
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
          <View style={styles.headerTextContainer}>
            <Text style={styles.greeting}>Driver Management 🚗</Text>
            <Text style={styles.subtitle}>
              Manage all drivers, verify documents, and control availability
            </Text>
          </View>

          {/* Quick Stats */}
          <View style={styles.statsContainer}>
            <StatCard
              icon="car"
              value={stats.totalDrivers}
              label="Total"
              color={oceanBlue}
            />
            <StatCard
              icon="check-circle"
              value={stats.verified}
              label="Verified"
              color={lushGreen}
            />
            <StatCard
              icon="wifi"
              value={stats.available}
              label="Online"
              color={tropicalTeal}
            />
            <StatCard
              icon="star"
              value={stats.tourism}
              label="Tourism"
              color={tourismPurple}
            />
          </View>
        </View>

        {/* Main Content */}
        <View style={styles.mainContent}>
          {/* Search and Filters */}
          <View style={styles.filtersSection}>
            <View style={styles.searchContainer}>
              <Ionicons
                name="search"
                size={20}
                color="#94A3B8"
                style={styles.searchIcon}
              />
              <TextInput
                style={styles.searchInput}
                placeholder="Search drivers by name, phone, plate, or license..."
                placeholderTextColor="#94A3B8"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery ? (
                <TouchableOpacity onPress={() => setSearchQuery("")}>
                  <Ionicons name="close-circle" size={20} color="#94A3B8" />
                </TouchableOpacity>
              ) : null}
            </View>

            {/* Status Filter */}
            <View style={styles.filterRow}>
              <Text style={styles.filterLabel}>Status:</Text>
              <FilterButton
                label="All"
                value="all"
                active={statusFilter === "all"}
              />
              <FilterButton
                label="Verified"
                value="verified"
                active={statusFilter === "verified"}
              />
              <FilterButton
                label="Unverified"
                value="unverified"
                active={statusFilter === "unverified"}
              />
              <FilterButton
                label="Available"
                value="available"
                active={statusFilter === "available"}
              />
            </View>

            {/* Tourism Filter */}
            <View style={styles.filterRow}>
              <Text style={styles.filterLabel}>Tourism:</Text>
              <FilterButton
                label="All"
                value="all"
                active={tourismFilter === "all"}
              />
              <FilterButton
                label="Has Pass"
                value="yes"
                active={tourismFilter === "yes"}
              />
              <FilterButton
                label="No Pass"
                value="no"
                active={tourismFilter === "no"}
              />
            </View>

            {/* Sort Filter */}
            <View style={styles.filterRow}>
              <Text style={styles.filterLabel}>Sort by:</Text>
              <FilterButton
                label="Name"
                value="name"
                active={sortBy === "name"}
              />
              <FilterButton
                label="Joined"
                value="joined"
                active={sortBy === "joined"}
              />
              <FilterButton
                label="TODA"
                value="toda"
                active={sortBy === "toda"}
              />
              <FilterButton
                label="Earnings"
                value="earnings"
                active={sortBy === "earnings"}
              />
            </View>
          </View>

          {/* Drivers List */}
          <View style={styles.driversSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                {filteredDrivers.length} Drivers
              </Text>
              <TouchableOpacity
                style={styles.refreshBtn}
                onPress={fetchDrivers}
              >
                <FontAwesome name="refresh" size={14} color={oceanBlue} />
                <Text style={styles.refreshText}>Refresh</Text>
              </TouchableOpacity>
            </View>

            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={oceanBlue} />
                <Text style={styles.loadingText}>Loading drivers...</Text>
              </View>
            ) : filteredDrivers.length > 0 ? (
              <FlatList
                data={filteredDrivers}
                renderItem={({ item }) => <DriverCard driver={item} />}
                keyExtractor={(item) => item.id}
                scrollEnabled={false}
                showsVerticalScrollIndicator={false}
              />
            ) : (
              <View style={styles.emptyState}>
                <FontAwesome name="car" size={70} color={lightGray} />
                <Text style={styles.emptyTitle}>No Drivers Found</Text>
                <Text style={styles.emptySubtitle}>
                  {searchQuery
                    ? "No drivers match your search criteria"
                    : "No drivers found with the selected filters"}
                </Text>
                <TouchableOpacity
                  style={styles.clearFilterBtn}
                  onPress={() => {
                    setSearchQuery("");
                    setStatusFilter("all");
                    setTourismFilter("all");
                  }}
                >
                  <Ionicons name="filter" size={16} color={oceanBlue} />
                  <Text style={styles.clearFilterText}>Clear Filters</Text>
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.spacer} />
          </View>
        </View>
      </ScrollView>

      {/* Driver Details Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            {selectedDriver && (
              <>
                <View style={styles.modalHeader}>
                  <View style={styles.modalAvatar}>
                    <FontAwesome name="car" size={40} color={white} />
                  </View>
                  <Text style={styles.modalDriverName}>
                    {selectedDriver.full_name}
                  </Text>
                  <View style={styles.modalStats}>
                    <View style={styles.modalStatItem}>
                      <Text style={styles.modalStatValue}>
                        {selectedDriver.stats?.total_rides || 0}
                      </Text>
                      <Text style={styles.modalStatLabel}>Rides</Text>
                    </View>
                    <View style={styles.modalStatDivider} />
                    <View style={styles.modalStatItem}>
                      <Text style={styles.modalStatValue}>
                        ₱
                        {(
                          selectedDriver.stats?.total_earnings || 0
                        ).toLocaleString()}
                      </Text>
                      <Text style={styles.modalStatLabel}>Earnings</Text>
                    </View>
                    <View style={styles.modalStatDivider} />
                    <View style={styles.modalStatItem}>
                      <View style={styles.modalRating}>
                        <Ionicons
                          name="star"
                          size={14}
                          color={sunshineYellow}
                        />
                        <Text style={styles.modalRatingValue}>
                          {selectedDriver.stats?.avg_rating.toFixed(1) || "5.0"}
                        </Text>
                      </View>
                      <Text style={styles.modalStatLabel}>Rating</Text>
                    </View>
                  </View>
                </View>

                <ScrollView style={styles.modalDetails}>
                  <View style={styles.detailSection}>
                    <Text style={styles.sectionTitle}>Personal Info</Text>
                    <View style={styles.detailRow}>
                      <Ionicons name="call" size={16} color="#64748B" />
                      <Text style={styles.detailLabel}>Phone:</Text>
                      <Text style={styles.detailValue}>
                        {selectedDriver.phone_number}
                      </Text>
                    </View>
                    {selectedDriver.email && (
                      <View style={styles.detailRow}>
                        <Ionicons name="mail" size={16} color="#64748B" />
                        <Text style={styles.detailLabel}>Email:</Text>
                        <Text style={styles.detailValue}>
                          {selectedDriver.email}
                        </Text>
                      </View>
                    )}
                    <View style={styles.detailRow}>
                      <Ionicons name="calendar" size={16} color="#64748B" />
                      <Text style={styles.detailLabel}>Joined:</Text>
                      <Text style={styles.detailValue}>
                        {new Date(
                          selectedDriver.created_at,
                        ).toLocaleDateString()}
                      </Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Ionicons name="wallet" size={16} color="#64748B" />
                      <Text style={styles.detailLabel}>Balance:</Text>
                      <Text
                        style={[
                          styles.detailValue,
                          { color: lushGreen, fontWeight: "700" },
                        ]}
                      >
                        ₱{selectedDriver.wallet.balance.toFixed(2)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.detailSection}>
                    <Text style={styles.sectionTitle}>Driver Info</Text>
                    <View style={styles.detailRow}>
                      <Ionicons
                        name="document-text"
                        size={16}
                        color="#64748B"
                      />
                      <Text style={styles.detailLabel}>License:</Text>
                      <Text style={styles.detailValue}>
                        {selectedDriver.driver_details.license_number}
                      </Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Ionicons name="car" size={16} color="#64748B" />
                      <Text style={styles.detailLabel}>Vehicle:</Text>
                      <Text style={styles.detailValue}>
                        {selectedDriver.driver_details.vehicle_type} •{" "}
                        {selectedDriver.driver_details.plate_number}
                      </Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Ionicons name="location" size={16} color="#64748B" />
                      <Text style={styles.detailLabel}>TODA:</Text>
                      <Text style={styles.detailValue}>
                        {selectedDriver.driver_details.current_toda}
                      </Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Ionicons
                        name="shield-checkmark"
                        size={16}
                        color="#64748B"
                      />
                      <Text style={styles.detailLabel}>Status:</Text>
                      <View style={styles.statusRow}>
                        <View
                          style={[
                            styles.statusBadge,
                            {
                              backgroundColor: selectedDriver.is_verified
                                ? `${lushGreen}20`
                                : `${sunshineYellow}20`,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusText,
                              {
                                color: selectedDriver.is_verified
                                  ? lushGreen
                                  : sunshineYellow,
                              },
                            ]}
                          >
                            {selectedDriver.is_verified
                              ? "Verified"
                              : "Unverified"}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.statusBadge,
                            {
                              backgroundColor: selectedDriver.driver_details
                                .is_available
                                ? `${tropicalTeal}20`
                                : `${errorRed}20`,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusText,
                              {
                                color: selectedDriver.driver_details
                                  .is_available
                                  ? tropicalTeal
                                  : errorRed,
                              },
                            ]}
                          >
                            {selectedDriver.driver_details.is_available
                              ? "Available"
                              : "Unavailable"}
                          </Text>
                        </View>
                      </View>
                    </View>
                    {selectedDriver.driver_details.tourism_pass && (
                      <View style={styles.detailRow}>
                        <Ionicons name="star" size={16} color="#64748B" />
                        <Text style={styles.detailLabel}>Tourism Pass:</Text>
                        <View
                          style={[
                            styles.statusBadge,
                            {
                              backgroundColor: selectedDriver.driver_details
                                .tourism_pass_verified
                                ? `${tourismPurple}20`
                                : `${sunshineYellow}20`,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusText,
                              {
                                color: selectedDriver.driver_details
                                  .tourism_pass_verified
                                  ? tourismPurple
                                  : sunshineYellow,
                              },
                            ]}
                          >
                            {selectedDriver.driver_details.tourism_pass_verified
                              ? "Verified ✓"
                              : "Pending"}
                          </Text>
                        </View>
                      </View>
                    )}
                  </View>
                </ScrollView>

                <View style={styles.modalButtons}>
                  <TouchableOpacity
                    style={[styles.modalButton, styles.editButton]}
                    onPress={() => {
                      setModalVisible(false);
                      openEditDriver(selectedDriver);
                    }}
                  >
                    <Ionicons name="create" size={18} color={oceanBlue} />
                    <Text style={styles.editButtonText}>Edit Driver</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.modalButton, styles.closeButton]}
                    onPress={() => setModalVisible(false)}
                  >
                    <Text style={styles.closeButtonText}>Close</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* Edit Driver Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={editModalVisible}
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <ScrollView style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Edit Driver</Text>

            <View style={styles.editForm}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Full Name</Text>
                <TextInput
                  style={styles.textInput}
                  value={editForm.full_name}
                  onChangeText={(text) =>
                    setEditForm({ ...editForm, full_name: text })
                  }
                  placeholder="Enter full name"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Email</Text>
                <TextInput
                  style={styles.textInput}
                  value={editForm.email}
                  onChangeText={(text) =>
                    setEditForm({ ...editForm, email: text })
                  }
                  placeholder="Enter email address"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Phone Number</Text>
                <TextInput
                  style={styles.textInput}
                  value={editForm.phone_number}
                  onChangeText={(text) =>
                    setEditForm({ ...editForm, phone_number: text })
                  }
                  placeholder="Enter phone number"
                  keyboardType="phone-pad"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>TODA</Text>
                <View style={styles.optionRow}>
                  {["Tibagan", "Malamig", "Poblacion"].map((toda) => (
                    <TouchableOpacity
                      key={toda}
                      style={[
                        styles.optionButton,
                        editForm.current_toda === toda && {
                          backgroundColor: oceanBlue,
                          borderColor: oceanBlue,
                        },
                      ]}
                      onPress={() =>
                        setEditForm({ ...editForm, current_toda: toda })
                      }
                    >
                      <Text
                        style={[
                          styles.optionButtonText,
                          editForm.current_toda === toda && { color: white },
                        ]}
                      >
                        {toda}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Vehicle Type</Text>
                <View style={styles.optionRow}>
                  {["TRICYCLE", "MOTORCYCLE", "CAR"].map((vehicle) => (
                    <TouchableOpacity
                      key={vehicle}
                      style={[
                        styles.optionButton,
                        editForm.vehicle_type === vehicle && {
                          backgroundColor: tropicalTeal,
                          borderColor: tropicalTeal,
                        },
                      ]}
                      onPress={() =>
                        setEditForm({ ...editForm, vehicle_type: vehicle })
                      }
                    >
                      <Text
                        style={[
                          styles.optionButtonText,
                          editForm.vehicle_type === vehicle && { color: white },
                        ]}
                      >
                        {vehicle}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Plate Number</Text>
                <TextInput
                  style={styles.textInput}
                  value={editForm.plate_number}
                  onChangeText={(text) =>
                    setEditForm({ ...editForm, plate_number: text })
                  }
                  placeholder="Enter plate number"
                  autoCapitalize="characters"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Status</Text>
                <View style={styles.switchRow}>
                  <View style={styles.switchContainer}>
                    <Text style={styles.switchLabel}>Verified</Text>
                    <TouchableOpacity
                      style={[
                        styles.switch,
                        editForm.is_verified && { backgroundColor: lushGreen },
                      ]}
                      onPress={() =>
                        setEditForm({
                          ...editForm,
                          is_verified: !editForm.is_verified,
                        })
                      }
                    >
                      <View
                        style={[
                          styles.switchKnob,
                          editForm.is_verified && {
                            transform: [{ translateX: 20 }],
                          },
                        ]}
                      />
                    </TouchableOpacity>
                  </View>
                  <View style={styles.switchContainer}>
                    <Text style={styles.switchLabel}>Available</Text>
                    <TouchableOpacity
                      style={[
                        styles.switch,
                        editForm.is_available && {
                          backgroundColor: tropicalTeal,
                        },
                      ]}
                      onPress={() =>
                        setEditForm({
                          ...editForm,
                          is_available: !editForm.is_available,
                        })
                      }
                    >
                      <View
                        style={[
                          styles.switchKnob,
                          editForm.is_available && {
                            transform: [{ translateX: 20 }],
                          },
                        ]}
                      />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Tourism Pass</Text>
                <View style={styles.switchRow}>
                  <View style={styles.switchContainer}>
                    <Text style={styles.switchLabel}>Has Tourism Pass</Text>
                    <TouchableOpacity
                      style={[
                        styles.switch,
                        editForm.tourism_pass && {
                          backgroundColor: tourismPurple,
                        },
                      ]}
                      onPress={() =>
                        setEditForm({
                          ...editForm,
                          tourism_pass: !editForm.tourism_pass,
                        })
                      }
                    >
                      <View
                        style={[
                          styles.switchKnob,
                          editForm.tourism_pass && {
                            transform: [{ translateX: 20 }],
                          },
                        ]}
                      />
                    </TouchableOpacity>
                  </View>
                  <View style={styles.switchContainer}>
                    <Text style={styles.switchLabel}>Pass Verified</Text>
                    <TouchableOpacity
                      style={[
                        styles.switch,
                        editForm.tourism_pass_verified && {
                          backgroundColor: tourismPurple,
                        },
                      ]}
                      onPress={() =>
                        setEditForm({
                          ...editForm,
                          tourism_pass_verified:
                            !editForm.tourism_pass_verified,
                        })
                      }
                    >
                      <View
                        style={[
                          styles.switchKnob,
                          editForm.tourism_pass_verified && {
                            transform: [{ translateX: 20 }],
                          },
                        ]}
                      />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setEditModalVisible(false)}
                disabled={editing}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.saveButton]}
                onPress={updateDriver}
                disabled={editing}
              >
                {editing ? (
                  <ActivityIndicator size="small" color={white} />
                ) : (
                  <>
                    <Ionicons name="checkmark" size={18} color={white} />
                    <Text style={styles.saveButtonText}>Save Changes</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>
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
    paddingBottom: 40,
    paddingHorizontal: 24,
    backgroundColor: "transparent",
  },
  headerTextContainer: {
    backgroundColor: "transparent",
    alignItems: "center",
    marginBottom: 30,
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
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "transparent",
    gap: 12,
  },
  statCard: {
    flex: 1,
    alignItems: "center",
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
  },
  statValue: {
    fontSize: 20,
    fontWeight: "800",
    marginTop: 8,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: white,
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
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: lightGray,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: deepNavy,
    padding: 0,
  },
  filterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
    backgroundColor: "transparent",
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: deepNavy,
    minWidth: 60,
  },
  filterButton: {
    backgroundColor: lightGray,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  filterButtonActive: {
    backgroundColor: oceanBlue,
    borderColor: oceanBlue,
  },
  filterButtonText: {
    fontSize: 12,
    fontWeight: "600",
    color: deepNavy,
  },
  filterButtonTextActive: {
    color: white,
  },
  driversSection: {
    paddingHorizontal: 20,
    backgroundColor: "transparent",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
    backgroundColor: "transparent",
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: deepNavy,
  },
  refreshBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: lightGray,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#E2E8F0",
    gap: 6,
  },
  refreshText: {
    color: oceanBlue,
    fontSize: 12,
    fontWeight: "700",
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
  driverCard: {
    backgroundColor: lightGray,
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  driverHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    backgroundColor: "transparent",
  },
  driverAvatar: {
    position: "relative",
    marginRight: 16,
  },
  avatarIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
  },
  onlineBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: lushGreen,
    borderWidth: 2,
    borderColor: white,
  },
  driverInfo: {
    flex: 1,
    backgroundColor: "transparent",
  },
  driverName: {
    fontSize: 18,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 4,
  },
  driverContact: {
    fontSize: 14,
    color: "#64748B",
    marginBottom: 8,
  },
  driverMeta: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    backgroundColor: "transparent",
  },
  vehicleBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: `${oceanBlue}15`,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  vehicleText: {
    color: oceanBlue,
    fontSize: 11,
    fontWeight: "700",
  },
  todaBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  todaText: {
    fontSize: 11,
    fontWeight: "700",
  },
  unverifiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: `${sunshineYellow}20`,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  unverifiedText: {
    color: sunshineYellow,
    fontSize: 11,
    fontWeight: "700",
  },
  tourismBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  tourismText: {
    fontSize: 11,
    fontWeight: "700",
  },
  driverStats: {
    alignItems: "flex-end",
    backgroundColor: "transparent",
  },
  balanceLabel: {
    fontSize: 12,
    color: "#64748B",
    marginBottom: 4,
  },
  balanceAmount: {
    fontSize: 18,
    fontWeight: "800",
    color: lushGreen,
    marginBottom: 8,
  },
  ratingContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: `${sunshineYellow}15`,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  ratingText: {
    color: sunshineYellow,
    fontSize: 12,
    fontWeight: "700",
  },
  driverFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  plateContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
    flex: 1,
    marginRight: 12,
  },
  plateText: {
    fontSize: 12,
    color: "#64748B",
    marginLeft: 6,
  },
  joinedDate: {
    fontSize: 12,
    color: "#94A3B8",
    marginRight: 12,
  },
  driverActions: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: "transparent",
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 60,
    backgroundColor: "transparent",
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
  clearFilterBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: lightGray,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#E2E8F0",
    gap: 8,
  },
  clearFilterText: {
    color: oceanBlue,
    fontSize: 14,
    fontWeight: "700",
  },
  spacer: {
    height: 40,
    backgroundColor: "transparent",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContainer: {
    backgroundColor: white,
    borderRadius: 24,
    padding: 24,
    width: "100%",
    maxWidth: 500,
    maxHeight: "80%",
  },
  modalHeader: {
    alignItems: "center",
    marginBottom: 24,
    backgroundColor: "transparent",
  },
  modalAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: tropicalTeal,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  modalDriverName: {
    fontSize: 24,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 16,
    textAlign: "center",
  },
  modalStats: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: lightGray,
    borderRadius: 16,
    padding: 16,
    width: "100%",
  },
  modalStatItem: {
    flex: 1,
    alignItems: "center",
    backgroundColor: "transparent",
  },
  modalStatValue: {
    fontSize: 20,
    fontWeight: "800",
    color: deepNavy,
    marginBottom: 4,
  },
  modalStatLabel: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "600",
  },
  modalStatDivider: {
    width: 1,
    height: 40,
    backgroundColor: "#E2E8F0",
  },
  modalRating: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  modalRatingValue: {
    fontSize: 20,
    fontWeight: "800",
    color: deepNavy,
  },
  modalDetails: {
    backgroundColor: "transparent",
    marginBottom: 24,
  },
  detailSection: {
    marginBottom: 24,
    backgroundColor: "transparent",
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    backgroundColor: "transparent",
  },
  detailLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#64748B",
    marginLeft: 12,
    marginRight: 8,
    minWidth: 70,
  },
  detailValue: {
    flex: 1,
    fontSize: 14,
    color: deepNavy,
    fontWeight: "500",
  },
  statusRow: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: "transparent",
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "700",
  },
  modalButtons: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: "transparent",
  },
  modalButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  editButton: {
    backgroundColor: `${oceanBlue}15`,
    borderWidth: 2,
    borderColor: oceanBlue,
  },
  editButtonText: {
    color: oceanBlue,
    fontSize: 16,
    fontWeight: "700",
  },
  closeButton: {
    backgroundColor: lightGray,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  closeButtonText: {
    color: deepNavy,
    fontSize: 16,
    fontWeight: "700",
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 24,
    textAlign: "center",
  },
  editForm: {
    backgroundColor: "transparent",
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 20,
    backgroundColor: "transparent",
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: deepNavy,
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: lightGray,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#E2E8F0",
    padding: 16,
    fontSize: 16,
    color: deepNavy,
  },
  optionRow: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: "transparent",
  },
  optionButton: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  optionButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: deepNavy,
  },
  switchRow: {
    flexDirection: "row",
    gap: 20,
    backgroundColor: "transparent",
  },
  switchContainer: {
    flex: 1,
    backgroundColor: "transparent",
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: deepNavy,
    marginBottom: 8,
  },
  switch: {
    width: 52,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#E2E8F0",
    padding: 2,
    justifyContent: "center",
  },
  switchKnob: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: white,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  cancelButton: {
    backgroundColor: lightGray,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  cancelButtonText: {
    color: deepNavy,
    fontSize: 16,
    fontWeight: "700",
  },
  saveButton: {
    backgroundColor: lushGreen,
    borderWidth: 2,
    borderColor: lushGreen,
  },
  saveButtonText: {
    color: white,
    fontSize: 16,
    fontWeight: "700",
  },
});
