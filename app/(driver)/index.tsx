import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  TouchableOpacity, 
  Alert, 
  ScrollView, 
  RefreshControl,
  Dimensions
} from 'react-native';
import { Text, View } from '@/components/Themed';
import { supabase } from '@/lib/supabase';
import * as Location from 'expo-location';
import { FontAwesome, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';

// Ocean-inspired blue theme
const oceanBlue = '#1A73E8';
const oceanDeep = '#0D47A1';
const tropicalTeal = '#00B4D8';
const tealLight = '#4CC9F0';
const sunshineYellow = '#FFD166';
const lushGreen = '#06D6A0';
const deepNavy = '#0A2463';
const lightGray = '#F8F9FA';
const white = '#FFFFFF';

const { width } = Dimensions.get('window');

export default function DriverDashboard() {
  const [isOnline, setIsOnline] = useState(false);
  const [driverData, setDriverData] = useState<any>(null);
  const [driverStats, setDriverStats] = useState({
    tripsToday: 0,
    todaysEarnings: 0,
    totalEarnings: 0,
    rating: 0,
    totalTrips: 0
  });
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    fetchDriverData();
  }, []);

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    fetchDriverData().then(() => setRefreshing(false));
  }, []);

  async function fetchDriverData() {
    try {
      setLoading(true);
      
      // Get driver ID from AsyncStorage
      const userId = await AsyncStorage.getItem('user_id');
      
      if (!userId) {
        console.error('No driver ID found');
        Alert.alert('Session Error', 'Please login again');
        router.replace('/(auth)/login');
        return;
      }

      // Fetch driver details
      const { data: driverDetails } = await supabase
        .from('driver_details')
        .select('*')
        .eq('id', userId)
        .single();

      if (driverDetails) {
        setDriverData(driverDetails);
        setIsOnline(driverDetails.is_available || false);
      }

      // Fetch driver profile
      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name, profile_photo_url')
        .eq('id', userId)
        .single();

      // Calculate driver stats
      await calculateDriverStats(userId);

    } catch (error) {
      console.error('Error fetching driver data:', error);
      Alert.alert('Error', 'Failed to load driver data');
    } finally {
      setLoading(false);
    }
  }

  async function calculateDriverStats(driverId: string) {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // Fetch all completed bookings for this driver
      const { data: bookings } = await supabase
        .from('bookings')
        .select('total_fare, created_at, status')
        .eq('driver_id', driverId)
        .eq('status', 'completed');

      if (!bookings) return;

      // Calculate stats
      let tripsToday = 0;
      let todaysEarnings = 0;
      let totalEarnings = 0;
      let totalTrips = bookings.length;

      bookings.forEach(booking => {
        const bookingDate = new Date(booking.created_at);
        const fare = booking.total_fare || 0;

        totalEarnings += fare;

        if (bookingDate >= today) {
          tripsToday += 1;
          todaysEarnings += fare;
        }
      });

      setDriverStats({
        tripsToday,
        todaysEarnings,
        totalEarnings,
        rating: 4.8, // This would come from reviews table in real app
        totalTrips
      });

    } catch (error) {
      console.error('Error calculating driver stats:', error);
    }
  }

  async function toggleDuty() {
    const newStatus = !isOnline;
    
    // If going online, we need location permissions
    if (newStatus) {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          "Location Permission Required",
          "TripGabay needs your location to match you with nearby passengers.",
          [
            { text: "Cancel", style: "cancel" },
            { text: "Open Settings", onPress: () => Location.getForegroundPermissionsAsync() }
          ]
        );
        return;
      }

      // Get current location
      try {
        let location = await Location.getCurrentPositionAsync({});
        
        // Update driver location in database
        await supabase
          .from('driver_details')
          .update({ 
            is_available: newStatus,
            last_lat: location.coords.latitude,
            last_lng: location.coords.longitude,
            last_updated: new Date().toISOString()
          })
          .eq('id', driverData.id);

        Alert.alert(
          "You're Online! 🎉",
          "You are now visible to passengers in Bustos. Ready to accept rides!"
        );
      } catch (locationError) {
        Alert.alert("Location Error", "Could not get your current location.");
        return;
      }
    } else {
      // Going offline
      await supabase
        .from('driver_details')
        .update({ 
          is_available: newStatus,
          last_updated: new Date().toISOString()
        })
        .eq('id', driverData.id);

      Alert.alert("You're Offline", "You are no longer visible to passengers.");
    }

    setIsOnline(newStatus);
  }

  const StatCard = ({ icon, value, label, color }: any) => (
    <View style={[styles.statCard, { backgroundColor: `${color}15`, borderColor: `${color}30` }]}>
      <FontAwesome name={icon} size={20} color={color} />
      <Text style={[styles.statCardValue, { color }]}>{value}</Text>
      <Text style={styles.statCardLabel}>{label}</Text>
    </View>
  );

  const QuickAction = ({ icon, title, onPress, color }: any) => (
    <TouchableOpacity 
      style={styles.quickAction}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View style={[styles.quickActionIcon, { backgroundColor: `${color}15` }]}>
        <Ionicons name={icon} size={24} color={color} />
      </View>
      <Text style={styles.quickActionTitle}>{title}</Text>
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
          {/* Decorative Driver Icons */}
          <View style={styles.decorativeIcons}>
            <Ionicons name="car-sport" size={40} color="rgba(255, 255, 255, 0.15)" style={styles.icon1} />
            <Ionicons name="navigate" size={36} color="rgba(255, 255, 255, 0.12)" style={styles.icon2} />
            <Ionicons name="speedometer" size={32} color="rgba(255, 255, 255, 0.15)" style={styles.icon3} />
            <Ionicons name="map" size={38} color="rgba(255, 255, 255, 0.12)" style={styles.icon4} />
            <Ionicons name="compass" size={34} color="rgba(255, 255, 255, 0.15)" style={styles.icon5} />
            <Ionicons name="locate" size={30} color="rgba(255, 255, 255, 0.12)" style={styles.icon6} />
          </View>
          
          <View style={styles.headerTextContainer}>
            <Text style={styles.greeting}>Drive with TripGabay 🚗</Text>
            <Text style={styles.subtitle}>
              {driverData?.current_toda ? `${driverData.current_toda} TODA` : 'Loading...'}
            </Text>
          </View>

          {/* Status Badge */}
          <View style={styles.statusCard}>
            <View style={styles.statusContent}>
              <View style={[
                styles.statusIndicator, 
                { backgroundColor: isOnline ? `${lushGreen}20` : `${sunshineYellow}20` }
              ]}>
                <View style={[
                  styles.statusDot, 
                  { backgroundColor: isOnline ? lushGreen : sunshineYellow }
                ]} />
                <Text style={[
                  styles.statusText,
                  { color: isOnline ? lushGreen : sunshineYellow }
                ]}>
                  {isOnline ? 'ONLINE' : 'OFFLINE'}
                </Text>
              </View>
              <Text style={styles.statusMessage}>
                {isOnline 
                  ? 'You are visible to passengers' 
                  : 'Go online to receive bookings'
                }
              </Text>
            </View>
          </View>
        </View>

        {/* Main Content */}
        <View style={styles.mainContent}>
          {/* Duty Toggle Button */}
          <TouchableOpacity 
            style={styles.dutyButton}
            onPress={toggleDuty}
            activeOpacity={0.9}
          >
            <LinearGradient
              colors={isOnline ? [sunshineYellow, '#FFB347'] : [lushGreen, '#00C853']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.dutyGradient}
            >
              <View style={styles.dutyIconContainer}>
                <Ionicons 
                  name={isOnline ? "power" : "power-outline"} 
                  size={60} 
                  color={white} 
                />
              </View>
              <Text style={styles.dutyButtonText}>
                {isOnline ? 'GO OFFLINE' : 'GO ONLINE'}
              </Text>
              <Text style={styles.dutyButtonSubtext}>
                {isOnline ? 'Stop receiving bookings' : 'Start accepting rides'}
              </Text>
            </LinearGradient>
          </TouchableOpacity>

          {/* Quick Stats */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Today's Performance</Text>
            <View style={styles.statsGrid}>
              <StatCard 
                icon="road"
                value={driverStats.tripsToday}
                label="Trips Today"
                color={oceanBlue}
              />
              <StatCard 
                icon="money"
                value={`₱${driverStats.todaysEarnings}`}
                label="Today's Earnings"
                color={lushGreen}
              />
              <StatCard 
                icon="star"
                value={driverStats.rating}
                label="Rating"
                color={sunshineYellow}
              />
              <StatCard 
                icon="trophy"
                value={driverStats.totalTrips}
                label="Total Trips"
                color={tropicalTeal}
              />
            </View>
          </View>

          {/* Quick Actions */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Quick Actions</Text>
            <View style={styles.quickActionsGrid}>
              <QuickAction 
                icon="cash-outline"
                title="Earnings"
                color={lushGreen}
                onPress={() => router.push('/earnings')}
              />
              <QuickAction 
                icon="time-outline"
                title="Trip History"
                color={tropicalTeal}
                onPress={() => router.push('/history')}
              />
              <QuickAction 
                icon="wallet-outline"
                title="Wallet"
                color={sunshineYellow}
                onPress={() => router.push('/wallet')}
              />
              <QuickAction 
                icon="person-outline"
                title="Profile"
                color={oceanBlue}
                onPress={() => router.push('/profile')}
              />
            </View>
          </View>

          {/* Vehicle Info */}
          {driverData && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Vehicle Information</Text>
              <View style={styles.vehicleCard}>
                <View style={styles.vehicleInfo}>
                  <Ionicons name="car-sport" size={24} color={oceanBlue} style={styles.vehicleIcon} />
                  <View style={styles.vehicleDetails}>
                    <Text style={styles.vehicleType}>
                      {driverData.vehicle_type || 'TRICYCLE'}
                    </Text>
                    <Text style={styles.vehiclePlate}>
                      {driverData.plate_number || 'No plate'}
                    </Text>
                  </View>
                </View>
                <View style={styles.licenseInfo}>
                  <Ionicons name="id-card" size={16} color="#94A3B8" />
                  <Text style={styles.licenseText}>
                    License: {driverData.license_number || 'Not set'}
                  </Text>
                </View>
              </View>
            </View>
          )}

          {/* Active Bookings (if any) */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Active Bookings</Text>
              <TouchableOpacity>
                <Text style={styles.viewAll}>View All →</Text>
              </TouchableOpacity>
            </View>
            
            <View style={styles.emptyBookings}>
              <Ionicons name="receipt-outline" size={50} color={lightGray} />
              <Text style={styles.emptyTitle}>No Active Bookings</Text>
              <Text style={styles.emptySubtitle}>
                {isOnline 
                  ? 'Your active bookings will appear here'
                  : 'Go online to receive booking requests'
                }
              </Text>
            </View>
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
  headerSection: {
    paddingTop: 50,
    paddingBottom: 40,
    paddingHorizontal: 24,
    backgroundColor: 'transparent',
  },
  decorativeIcons: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 200,
    backgroundColor: 'transparent',
  },
  icon1: { position: 'absolute', left: 30, top: 40 },
  icon2: { position: 'absolute', right: 40, top: 30 },
  icon3: { position: 'absolute', left: width * 0.3, top: 80 },
  icon4: { position: 'absolute', right: width * 0.25, top: 100 },
  icon5: { position: 'absolute', left: 20, top: 130 },
  icon6: { position: 'absolute', right: 20, top: 140 },
  headerTextContainer: {
    backgroundColor: 'transparent',
    alignItems: 'center',
    marginBottom: 20,
  },
  greeting: {
    fontSize: 32,
    fontWeight: '800',
    color: white,
    marginBottom: 8,
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.2)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  subtitle: {
    fontSize: 18,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '600',
  },
  statusCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  statusContent: {
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  statusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1,
  },
  statusMessage: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 14,
    textAlign: 'center',
  },
  mainContent: {
    backgroundColor: white,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    paddingTop: 30,
    paddingBottom: 20,
    minHeight: 800,
  },
  dutyButton: {
    marginHorizontal: 20,
    marginBottom: 30,
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: oceanDeep,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 15,
  },
  dutyGradient: {
    padding: 40,
    alignItems: 'center',
    borderRadius: 24,
  },
  dutyIconContainer: {
    marginBottom: 20,
  },
  dutyButtonText: {
    color: white,
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 8,
  },
  dutyButtonSubtext: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 14,
    fontWeight: '600',
  },
  section: {
    paddingHorizontal: 20,
    marginBottom: 25,
    backgroundColor: 'transparent',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: deepNavy,
    marginBottom: 15,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
    backgroundColor: 'transparent',
  },
  viewAll: {
    color: oceanBlue,
    fontSize: 14,
    fontWeight: '600',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    backgroundColor: 'transparent',
    gap: 12,
  },
  statCard: {
    width: '48%',
    alignItems: 'center',
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
  },
  statCardValue: {
    fontSize: 20,
    fontWeight: '800',
    marginTop: 8,
    marginBottom: 4,
  },
  statCardLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
    textAlign: 'center',
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    backgroundColor: 'transparent',
    gap: 12,
  },
  quickAction: {
    width: '48%',
    alignItems: 'center',
    backgroundColor: lightGray,
    borderRadius: 16,
    padding: 20,
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  quickActionIcon: {
    width: 60,
    height: 60,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  quickActionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: deepNavy,
    textAlign: 'center',
  },
  vehicleCard: {
    backgroundColor: lightGray,
    borderRadius: 20,
    padding: 20,
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  vehicleInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    backgroundColor: 'transparent',
  },
  vehicleIcon: {
    marginRight: 16,
  },
  vehicleDetails: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  vehicleType: {
    fontSize: 18,
    fontWeight: '700',
    color: deepNavy,
    marginBottom: 4,
  },
  vehiclePlate: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  licenseInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(26, 115, 232, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  licenseText: {
    fontSize: 12,
    color: deepNavy,
    fontWeight: '600',
    marginLeft: 6,
  },
  emptyBookings: {
    alignItems: 'center',
    paddingVertical: 40,
    backgroundColor: lightGray,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: deepNavy,
    marginTop: 20,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
  },
  spacer: {
    height: 40,
    backgroundColor: 'transparent',
  },
});