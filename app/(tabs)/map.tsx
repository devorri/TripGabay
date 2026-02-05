import { supabase } from "@/lib/supabase";
import { FontAwesome, Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from "react-native-maps";

const brandBlue = "#1D63B4";
const brandGold = "#EBC351";
const tourismPurple = "#8B5CF6";

interface DriverProfile {
  full_name: string;
  phone_number: string;
}

interface DriverDetails {
  id: string;
  last_lat: string;
  last_lng: string;
  current_toda: string;
  tourism_pass: boolean;
  tourism_pass_verified: boolean;
  profiles: DriverProfile | null;
}

interface Driver {
  id: string;
  last_lat: number;
  last_lng: number;
  current_toda: string;
  tourism_pass: boolean;
  tourism_pass_verified: boolean;
  full_name?: string;
  phone_number?: string;
}

interface Booking {
  id: string;
  customer_id: string;
  driver_id: string | null;
  pickup_lat: number;
  pickup_lng: number;
  dropoff_lat: number;
  dropoff_lng: number;
  customer_lat: number;
  customer_lng: number;
  driver_lat: number | null;
  driver_lng: number | null;
  status: string;
  pickup_address: string;
  dropoff_address: string;
  total_fare: number;
  created_at: string;
  booking_type: string;
}

export default function MapScreen() {
  const mapRef = useRef<MapView>(null);
  const [location, setLocation] = useState<any>(null);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [currentBooking, setCurrentBooking] = useState<Booking | null>(null);
  const [assignedDriver, setAssignedDriver] = useState<Driver | null>(null);
  const [loading, setLoading] = useState(true);
  const [trackingMode, setTrackingMode] = useState<"none" | "driver" | "route">(
    "none",
  );

  const params = useLocalSearchParams();
  const router = useRouter();
  const bookingId = params.bookingId as string;

  useEffect(() => {
    initializeMap();
  }, []);

  useEffect(() => {
    if (bookingId) {
      fetchBooking(bookingId);
    }
  }, [bookingId]);

  useEffect(() => {
    let subscription: any;
    let driverSubscription: any;

    if (bookingId) {
      subscription = supabase
        .channel(`booking-${bookingId}`)
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "bookings",
            filter: `id=eq.${bookingId}`,
          },
          async (payload) => {
            console.log("Booking updated:", payload.new);
            const updatedBooking = payload.new as Booking;
            setCurrentBooking(updatedBooking);
            updateTrackingMode(updatedBooking);

            if (updatedBooking.driver_id) {
              await fetchAssignedDriver(updatedBooking.driver_id);
            }
          },
        )
        .subscribe();
    }

    driverSubscription = supabase
      .channel("drivers-live")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "driver_details",
        },
        () => {
          fetchDrivers();
          if (assignedDriver) {
            fetchAssignedDriver(assignedDriver.id);
          }
        },
      )
      .subscribe();

    return () => {
      if (subscription) subscription.unsubscribe();
      if (driverSubscription) driverSubscription.unsubscribe();
    };
  }, [bookingId, assignedDriver]);

  async function initializeMap() {
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Location permission needed",
          "Please enable location to use the map",
        );
        return;
      }

      let userLocation = await Location.getCurrentPositionAsync({});
      setLocation(userLocation);

      await Promise.all([fetchDrivers(), fetchActiveBooking()]);

      setLoading(false);
    } catch (error) {
      console.error("Map initialization error:", error);
      setLoading(false);
    }
  }

  async function fetchActiveBooking() {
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
        if (error.code === "PGRST116") return;
        console.error("Error fetching active booking:", error);
        return;
      }

      if (data) {
        const booking = data as Booking;
        setCurrentBooking(booking);
        updateTrackingMode(booking);

        if (booking.driver_id) {
          await fetchAssignedDriver(booking.driver_id);
        }
      }
    } catch (error) {
      console.error("Error in fetchActiveBooking:", error);
    }
  }

  async function fetchAssignedDriver(driverId: string) {
    try {
      const { data, error } = await supabase
        .from("driver_details")
        .select(
          `
        id, 
        last_lat, 
        last_lng, 
        current_toda,
        tourism_pass,
        tourism_pass_verified,
        is_available,
        profiles:driver_details_id_fkey (
          full_name,
          phone_number
        )
        `,
        )
        .eq("id", driverId)
        .single();

      if (error) {
        console.error("Error fetching assigned driver:", error);
        return;
      }

      const driverData = data as any;
      const driver: Driver = {
        id: driverData.id,
        last_lat: parseFloat(driverData.last_lat) || 0,
        last_lng: parseFloat(driverData.last_lng) || 0,
        current_toda: driverData.current_toda,
        tourism_pass: driverData.tourism_pass || false,
        tourism_pass_verified: driverData.tourism_pass_verified || false,
        full_name: driverData.profiles?.full_name || "Driver",
        phone_number: driverData.profiles?.phone_number,
      };

      setAssignedDriver(driver);
    } catch (error) {
      console.error("Error in fetchAssignedDriver:", error);
    }
  }

  async function fetchBooking(id: string) {
    try {
      const { data, error } = await supabase
        .from("bookings")
        .select("*")
        .eq("id", id)
        .single();

      if (error) throw error;
      if (data) {
        const booking = data as Booking;
        setCurrentBooking(booking);
        updateTrackingMode(booking);

        if (booking.driver_id) {
          await fetchAssignedDriver(booking.driver_id);
        }

        if (mapRef.current) {
          const coordinates = [
            { latitude: booking.pickup_lat, longitude: booking.pickup_lng },
            { latitude: booking.dropoff_lat, longitude: booking.dropoff_lng },
            {
              latitude: booking.customer_lat,
              longitude: booking.customer_lng,
            },
          ];

          if (booking.driver_lat && booking.driver_lng) {
            coordinates.push({
              latitude: booking.driver_lat,
              longitude: booking.driver_lng,
            });
          }

          mapRef.current.fitToCoordinates(coordinates, {
            edgePadding: { top: 50, right: 50, bottom: 50, left: 50 },
            animated: true,
          });
        }
      }
    } catch (error) {
      console.error("Error fetching booking:", error);
    }
  }

  async function fetchDrivers() {
    try {
      const { data, error } = await supabase
        .from("driver_details")
        .select(
          `
        id, 
        last_lat, 
        last_lng, 
        current_toda,
        tourism_pass,
        tourism_pass_verified,
        is_available,
        profiles:driver_details_id_fkey (
          full_name,
          phone_number
        )
        `,
        )
        .eq("is_available", true);

      if (error) throw error;

      const driversWithProfiles: Driver[] = (data || []).map((driver: any) => {
        return {
          id: driver.id,
          last_lat: parseFloat(driver.last_lat) || 0,
          last_lng: parseFloat(driver.last_lng) || 0,
          current_toda: driver.current_toda,
          tourism_pass: driver.tourism_pass || false,
          tourism_pass_verified: driver.tourism_pass_verified || false,
          full_name: driver.profiles?.full_name || "Driver",
          phone_number: driver.profiles?.phone_number,
        };
      });

      setDrivers(driversWithProfiles);
    } catch (error) {
      console.error("Error fetching drivers:", error);
    }
  }

  function updateTrackingMode(booking: Booking) {
    if (booking.status === "accepted" || booking.status === "arriving") {
      setTrackingMode("driver");
    } else if (booking.status === "ongoing") {
      setTrackingMode("route");
    } else {
      setTrackingMode("none");
    }
  }

  function getDriverMarkerColor(driver: Driver) {
    if (driver.tourism_pass && driver.tourism_pass_verified) {
      return tourismPurple;
    }
    return brandBlue;
  }

  function getDriverType(driver: Driver) {
    if (driver.tourism_pass && driver.tourism_pass_verified) {
      return "Tour Guide";
    }
    return "Regular Driver";
  }

  function handleDriverPress(driver: Driver) {
    const driverType = getDriverType(driver);
    const tourismInfo = driver.tourism_pass ? `\nType: ${driverType}` : "";

    Alert.alert(
      driver.full_name || "Driver",
      `TODA: ${driver.current_toda}${tourismInfo}\nStatus: Available${driver.phone_number ? `\nPhone: ${driver.phone_number}` : ""}`,
      [
        { text: "Cancel", style: "cancel" },
        currentBooking?.status === "pending"
          ? { text: "Request Ride", onPress: () => requestDriver(driver.id) }
          : { text: "OK", style: "default" },
      ],
    );
  }

  async function requestDriver(driverId: string) {
    if (!currentBooking) {
      Alert.alert("No Active Booking", "Please book a ride first");
      return;
    }

    try {
      const { error } = await supabase
        .from("bookings")
        .update({
          driver_id: driverId,
          status: "accepted",
          accepted_at: new Date().toISOString(),
        })
        .eq("id", currentBooking.id);

      if (error) throw error;

      await supabase
        .from("driver_details")
        .update({ is_available: false })
        .eq("id", driverId);

      await fetchAssignedDriver(driverId);

      Alert.alert("Success", "Driver has been assigned to your ride!");
    } catch (error) {
      console.error("Error requesting driver:", error);
      Alert.alert("Error", "Failed to assign driver");
    }
  }

  function getBookingStatusColor(status: string) {
    switch (status) {
      case "pending":
        return "#F59E0B";
      case "accepted":
        return "#3B82F6";
      case "arriving":
        return "#8B5CF6";
      case "ongoing":
        return "#10B981";
      case "completed":
        return "#6B7280";
      case "cancelled":
        return "#EF4444";
      default:
        return "#6B7280";
    }
  }

  function formatBookingTime(timestamp: string) {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  function getBookingDuration(createdAt: string) {
    const created = new Date(createdAt);
    const now = new Date();
    const diffMs = now.getTime() - created.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins} min ago`;

    const diffHours = Math.floor(diffMins / 60);
    return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
  }

  function focusOnDriver() {
    if (assignedDriver && mapRef.current) {
      mapRef.current.animateToRegion(
        {
          latitude: assignedDriver.last_lat,
          longitude: assignedDriver.last_lng,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        },
        1000,
      );
    }
  }

  function focusOnRoute() {
    if (currentBooking && mapRef.current) {
      const coordinates = [
        {
          latitude: currentBooking.pickup_lat,
          longitude: currentBooking.pickup_lng,
        },
        {
          latitude: currentBooking.dropoff_lat,
          longitude: currentBooking.dropoff_lng,
        },
      ];

      if (currentBooking.driver_lat && currentBooking.driver_lng) {
        coordinates.push({
          latitude: currentBooking.driver_lat,
          longitude: currentBooking.driver_lng,
        });
      }

      mapRef.current.fitToCoordinates(coordinates, {
        edgePadding: { top: 50, right: 50, bottom: 100, left: 50 },
        animated: true,
      });
    }
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={brandBlue} />
        <Text style={styles.loadingText}>Loading map...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={styles.map}
        customMapStyle={[
          { elementType: "geometry", stylers: [{ color: "#f5f5f5" }] },
          { elementType: "labels.text.fill", stylers: [{ color: "#616161" }] },
          {
            featureType: "road",
            elementType: "geometry",
            stylers: [{ color: "#ffffff" }],
          },
          {
            featureType: "water",
            elementType: "geometry",
            stylers: [{ color: "#e9e9e9" }],
          },
        ]}
        initialRegion={{
          latitude: location?.coords?.latitude || 14.9513,
          longitude: location?.coords?.longitude || 120.9139,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        }}
        showsUserLocation={true}
        showsMyLocationButton={true}
        showsCompass={true}
        showsScale={true}
        followsUserLocation={false}
      >
        {/* Available Drivers Markers */}
        {!assignedDriver &&
          drivers.map((driver) => (
            <Marker
              key={driver.id}
              coordinate={{
                latitude: driver.last_lat,
                longitude: driver.last_lng,
              }}
              title={driver.full_name || "Driver"}
              description={`${driver.current_toda} • ${getDriverType(driver)}`}
              onPress={() => handleDriverPress(driver)}
              tracksViewChanges={false}
            >
              <View
                style={[
                  styles.driverMarker,
                  { backgroundColor: getDriverMarkerColor(driver) },
                ]}
              >
                <FontAwesome
                  name={driver.tourism_pass ? "star" : "motorcycle"}
                  size={driver.tourism_pass ? 14 : 18}
                  color="#FFFFFF"
                />
              </View>
            </Marker>
          ))}

        {/* Assigned Driver Marker */}
        {assignedDriver && (
          <Marker
            key={`assigned-${assignedDriver.id}`}
            coordinate={{
              latitude: assignedDriver.last_lat,
              longitude: assignedDriver.last_lng,
            }}
            title={`Your Driver: ${assignedDriver.full_name || "Driver"}`}
            description={`Heading to ${currentBooking?.status === "arriving" ? "pickup" : "destination"}`}
            tracksViewChanges={false}
          >
            <View
              style={[
                styles.assignedDriverMarker,
                { backgroundColor: getDriverMarkerColor(assignedDriver) },
              ]}
            >
              <FontAwesome name="car" size={20} color="#FFFFFF" />
            </View>
          </Marker>
        )}

        {/* Driver Location from Booking */}
        {currentBooking?.driver_lat &&
          currentBooking?.driver_lng &&
          !assignedDriver && (
            <Marker
              key="driver-location"
              coordinate={{
                latitude: currentBooking.driver_lat,
                longitude: currentBooking.driver_lng,
              }}
              title="Your Driver"
              description="En route to your location"
              tracksViewChanges={false}
            >
              <View style={styles.assignedDriverMarker}>
                <FontAwesome name="car" size={20} color="#FFFFFF" />
              </View>
            </Marker>
          )}

        {/* Driver to Pickup Route */}
        {currentBooking &&
          currentBooking.status === "arriving" &&
          currentBooking.driver_lat &&
          currentBooking.driver_lng && (
            <Polyline
              coordinates={[
                {
                  latitude: currentBooking.driver_lat,
                  longitude: currentBooking.driver_lng,
                },
                {
                  latitude: currentBooking.pickup_lat,
                  longitude: currentBooking.pickup_lng,
                },
              ]}
              strokeColor="#8B5CF6"
              strokeWidth={2}
              lineDashPattern={[5, 5]} // FIXED: Changed from strokeDasharray to lineDashPattern
            />
          )}

        {/* Booking Route */}
        {currentBooking && trackingMode === "route" && (
          <>
            <Marker
              coordinate={{
                latitude: currentBooking.pickup_lat,
                longitude: currentBooking.pickup_lng,
              }}
              title="Pickup Point"
              tracksViewChanges={false}
            >
              <View style={styles.pickupMarker}>
                <Ionicons name="location" size={24} color="#3B82F6" />
              </View>
            </Marker>

            <Marker
              coordinate={{
                latitude: currentBooking.dropoff_lat,
                longitude: currentBooking.dropoff_lng,
              }}
              title="Destination"
              tracksViewChanges={false}
            >
              <View style={styles.dropoffMarker}>
                <Ionicons name="flag" size={24} color="#10B981" />
              </View>
            </Marker>

            <Polyline
              coordinates={[
                {
                  latitude: currentBooking.pickup_lat,
                  longitude: currentBooking.pickup_lng,
                },
                {
                  latitude: currentBooking.dropoff_lat,
                  longitude: currentBooking.dropoff_lng,
                },
              ]}
              strokeColor={brandBlue}
              strokeWidth={3}
            />
          </>
        )}

        {/* Customer Location for Pending Booking */}
        {currentBooking && currentBooking.status === "pending" && (
          <Marker
            coordinate={{
              latitude: currentBooking.customer_lat,
              longitude: currentBooking.customer_lng,
            }}
            title="Waiting for Driver"
            tracksViewChanges={false}
          >
            <View style={styles.waitingMarker}>
              <Ionicons name="time" size={20} color="#FFFFFF" />
            </View>
          </Marker>
        )}
      </MapView>

      {/* Booking Info Card */}
      {currentBooking && (
        <View style={styles.bookingCard}>
          <View style={styles.bookingHeader}>
            <View style={styles.statusContainer}>
              <View
                style={[
                  styles.statusBadge,
                  {
                    backgroundColor: getBookingStatusColor(
                      currentBooking.status,
                    ),
                  },
                ]}
              >
                <Text style={styles.statusText}>
                  {currentBooking.status.toUpperCase()}
                </Text>
              </View>
              <Text style={styles.bookingTime}>
                {formatBookingTime(currentBooking.created_at)} •{" "}
                {getBookingDuration(currentBooking.created_at)}
              </Text>
            </View>
            <Text style={styles.fareText}>₱{currentBooking.total_fare}</Text>
          </View>

          <View style={styles.routeInfo}>
            <View style={styles.routePoint}>
              <View style={[styles.pointIcon, { backgroundColor: "#3B82F6" }]}>
                <Ionicons name="location" size={14} color="#FFF" />
              </View>
              <View style={styles.routeTextContainer}>
                <Text style={styles.routeLabel}>Pickup</Text>
                <Text style={styles.routeText} numberOfLines={2}>
                  {currentBooking.pickup_address}
                </Text>
              </View>
            </View>

            <View style={styles.routeDivider} />

            <View style={styles.routePoint}>
              <View style={[styles.pointIcon, { backgroundColor: "#10B981" }]}>
                <Ionicons name="flag" size={14} color="#FFF" />
              </View>
              <View style={styles.routeTextContainer}>
                <Text style={styles.routeLabel}>Destination</Text>
                <Text style={styles.routeText} numberOfLines={2}>
                  {currentBooking.dropoff_address}
                </Text>
              </View>
            </View>
          </View>

          {/* Assigned Driver Info */}
          {assignedDriver && (
            <View style={styles.driverInfo}>
              <View style={styles.driverHeader}>
                <FontAwesome
                  name={assignedDriver.tourism_pass ? "star" : "user"}
                  size={16}
                  color={getDriverMarkerColor(assignedDriver)}
                />
                <Text style={styles.driverName}>
                  {assignedDriver.full_name || "Driver"}
                  {assignedDriver.tourism_pass &&
                    assignedDriver.tourism_pass_verified && (
                      <Text style={styles.tourismBadge}> • Tour Guide</Text>
                    )}
                </Text>
              </View>
              <Text style={styles.driverPhone}>
                📱 {assignedDriver.phone_number || "No phone number"}
              </Text>
            </View>
          )}

          {currentBooking.status === "pending" && (
            <TouchableOpacity
              style={styles.findDriverButton}
              onPress={() => router.push("/(tabs)/booking")}
            >
              <Ionicons name="search" size={16} color={brandBlue} />
              <Text style={styles.findDriverText}>Find Available Drivers</Text>
            </TouchableOpacity>
          )}

          {(currentBooking.status === "accepted" ||
            currentBooking.status === "arriving") && (
            <TouchableOpacity
              style={styles.trackDriverButton}
              onPress={focusOnDriver}
            >
              <Ionicons name="navigate" size={16} color="#FFFFFF" />
              <Text style={styles.trackDriverText}>
                {currentBooking.status === "arriving"
                  ? "Track Driver Arriving"
                  : "Track Assigned Driver"}
              </Text>
            </TouchableOpacity>
          )}

          {currentBooking.status === "ongoing" && (
            <TouchableOpacity
              style={[styles.trackDriverButton, { backgroundColor: "#10B981" }]}
              onPress={focusOnRoute}
            >
              <Ionicons name="car" size={16} color="#FFFFFF" />
              <Text style={styles.trackDriverText}>View Trip Route</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Control Buttons */}
      <TouchableOpacity
        style={styles.recenterBtn}
        onPress={() => {
          if (location && mapRef.current) {
            mapRef.current.animateToRegion(
              {
                latitude: location.coords.latitude,
                longitude: location.coords.longitude,
                latitudeDelta: 0.01,
                longitudeDelta: 0.01,
              },
              1000,
            );
          }
        }}
      >
        <Ionicons name="locate" size={20} color="#FFFFFF" />
      </TouchableOpacity>

      {/* Focus on Driver Button */}
      {assignedDriver && (
        <TouchableOpacity style={styles.focusDriverBtn} onPress={focusOnDriver}>
          <Ionicons name="car" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      )}

      <TouchableOpacity
        style={styles.bookButton}
        onPress={() => router.push("/(tabs)/booking")}
      >
        <Ionicons name="car-sport" size={24} color="#FFFFFF" />
        <Text style={styles.bookButtonText}>
          {currentBooking ? "View Bookings" : "Book Ride"}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.refreshButton}
        onPress={() => {
          fetchDrivers();
          fetchActiveBooking();
          if (currentBooking?.driver_id) {
            fetchAssignedDriver(currentBooking.driver_id);
          }
        }}
      >
        <Ionicons name="refresh" size={20} color="#FFFFFF" />
      </TouchableOpacity>

      {/* Driver Count Badge */}
      {drivers.length > 0 && !assignedDriver && (
        <View style={styles.driverCountBadge}>
          <Ionicons name="people" size={14} color="#FFFFFF" />
          <Text style={styles.driverCountText}>
            {drivers.length} drivers nearby
          </Text>
        </View>
      )}

      {/* Tourism Pass Driver Count */}
      {drivers.length > 0 &&
        !assignedDriver &&
        drivers.filter((d) => d.tourism_pass).length > 0 && (
          <View style={[styles.driverCountBadge, styles.tourismBadgeContainer]}>
            <Ionicons name="star" size={14} color="#FFFFFF" />
            <Text style={styles.driverCountText}>
              {drivers.filter((d) => d.tourism_pass).length} tour guides
            </Text>
          </View>
        )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  map: {
    width: Dimensions.get("window").width,
    height: Dimensions.get("window").height,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
  },
  loadingText: {
    marginTop: 10,
    color: brandBlue,
    fontSize: 16,
  },
  driverMarker: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#FFFFFF",
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  assignedDriverMarker: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: "#FFFFFF",
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
  },
  pickupMarker: {
    backgroundColor: "#FFFFFF",
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: "#3B82F6",
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  dropoffMarker: {
    backgroundColor: "#FFFFFF",
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: "#10B981",
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  waitingMarker: {
    backgroundColor: "#F59E0B",
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#FFFFFF",
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  recenterBtn: {
    position: "absolute",
    bottom: 160,
    right: 20,
    backgroundColor: brandBlue,
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: "center",
    alignItems: "center",
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
  },
  focusDriverBtn: {
    position: "absolute",
    bottom: 220,
    right: 20,
    backgroundColor: tourismPurple,
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: "center",
    alignItems: "center",
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
  },
  refreshButton: {
    position: "absolute",
    bottom: 280,
    right: 20,
    backgroundColor: brandBlue,
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: "center",
    alignItems: "center",
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
  },
  bookButton: {
    position: "absolute",
    bottom: 30,
    left: 20,
    right: 20,
    backgroundColor: brandBlue,
    padding: 16,
    borderRadius: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
  },
  bookButtonText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "600",
    marginLeft: 10,
  },
  bookingCard: {
    position: "absolute",
    top: 50,
    left: 20,
    right: 20,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    elevation: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
  },
  bookingHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  statusContainer: {
    flex: 1,
    marginRight: 10,
  },
  statusBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 4,
  },
  statusText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  bookingTime: {
    fontSize: 11,
    color: "#6B7280",
    marginTop: 2,
  },
  fareText: {
    fontSize: 22,
    fontWeight: "800",
    color: "#1F2937",
  },
  routeInfo: {
    marginBottom: 16,
  },
  routePoint: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginVertical: 6,
  },
  pointIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
    marginTop: 2,
  },
  routeTextContainer: {
    flex: 1,
  },
  routeLabel: {
    fontSize: 11,
    color: "#6B7280",
    fontWeight: "600",
    marginBottom: 2,
  },
  routeText: {
    fontSize: 14,
    color: "#374151",
    fontWeight: "500",
    lineHeight: 18,
  },
  routeDivider: {
    height: 20,
    width: 2,
    backgroundColor: "#E5E7EB",
    marginLeft: 13,
  },
  driverInfo: {
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  driverHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  driverName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
    marginLeft: 8,
  },
  tourismBadge: {
    fontSize: 12,
    color: tourismPurple,
    fontWeight: "500",
  },
  driverPhone: {
    fontSize: 13,
    color: "#6B7280",
    marginLeft: 24,
  },
  findDriverButton: {
    backgroundColor: "#F3F4F6",
    padding: 12,
    borderRadius: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  findDriverText: {
    color: brandBlue,
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 8,
  },
  trackDriverButton: {
    backgroundColor: brandBlue,
    padding: 12,
    borderRadius: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  trackDriverText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 8,
  },
  driverCountBadge: {
    position: "absolute",
    top: 50,
    right: 20,
    backgroundColor: "rgba(29, 99, 180, 0.9)",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  tourismBadgeContainer: {
    backgroundColor: "rgba(139, 92, 246, 0.9)",
    top: 90,
  },
  driverCountText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
    marginLeft: 6,
  },
});
