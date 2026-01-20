import React, { useEffect, useState } from 'react';
import { 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  RefreshControl,
  Dimensions,
  ActivityIndicator
} from 'react-native';
import { Text, View } from '@/components/Themed';
import { supabase } from '@/lib/supabase';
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

export default function DriverTripsScreen() {
  const [trips, setTrips] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<'active' | 'completed' | 'all'>('active');
  const router = useRouter();

  useEffect(() => {
    fetchDriverTrips();
  }, [selectedFilter]);

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    fetchDriverTrips().then(() => setRefreshing(false));
  }, [selectedFilter]);

  async function fetchDriverTrips() {
    try {
      setLoading(true);
      
      // Get driver ID from AsyncStorage
      const userId = await AsyncStorage.getItem('user_id');
      
      if (!userId) {
        console.error('No driver ID found');
        return;
      }

      let query = supabase
        .from('bookings')
        .select(`
          id,
          customer_id,
          booking_type,
          status,
          total_fare,
          created_at,
          profiles!bookings_customer_id_fkey (
            full_name,
            phone_number
          )
        `)
        .eq('driver_id', userId)
        .order('created_at', { ascending: false });

      // Apply filter
      if (selectedFilter === 'active') {
        query = query.in('status', ['accepted', 'ongoing']);
      } else if (selectedFilter === 'completed') {
        query = query.eq('status', 'completed');
      }

      const { data, error } = await query;

      if (error) {
        console.error('Error fetching trips:', error);
      } else {
        setTrips(data || []);
      }
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  }

  async function updateTripStatus(tripId: string, newStatus: 'accepted' | 'ongoing' | 'completed' | 'cancelled') {
    try {
      const { error } = await supabase
        .from('bookings')
        .update({ status: newStatus })
        .eq('id', tripId);

      if (!error) {
        fetchDriverTrips();
      }
    } catch (error) {
      console.error('Error updating trip status:', error);
    }
  }

  const FilterButton = ({ label, value, active }: any) => (
    <TouchableOpacity 
      style={[styles.filterButton, active && styles.filterButtonActive]}
      onPress={() => setSelectedFilter(value)}
    >
      <Text style={[styles.filterButtonText, active && styles.filterButtonTextActive]}>
        {label}
      </Text>
    </TouchableOpacity>
  );

  const TripCard = ({ trip }: { trip: any }) => {
    const getStatusColor = (status: string) => {
      switch(status) {
        case 'pending': return sunshineYellow;
        case 'accepted': return tropicalTeal;
        case 'ongoing': return oceanBlue;
        case 'completed': return lushGreen;
        case 'cancelled': return '#EF4444';
        default: return deepNavy;
      }
    };

    const getStatusText = (status: string) => {
      switch(status) {
        case 'pending': return 'Pending';
        case 'accepted': return 'Accepted';
        case 'ongoing': return 'Ongoing';
        case 'completed': return 'Completed';
        case 'cancelled': return 'Cancelled';
        default: return status;
      }
    };

    const formatDate = (dateString: string) => {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-PH', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    };

    return (
      <View style={styles.tripCard}>
        <View style={styles.tripHeader}>
          <View style={styles.tripType}>
            <FontAwesome 
              name={trip.booking_type === 'tour' ? "map-marker" : "car"} 
              size={16} 
              color={oceanBlue} 
            />
            <Text style={styles.tripTypeText}>
              {trip.booking_type === 'tour' ? 'Tour Package' : 'Standard Ride'}
            </Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: `${getStatusColor(trip.status)}15` }]}>
            <View style={[styles.statusDot, { backgroundColor: getStatusColor(trip.status) }]} />
            <Text style={[styles.statusText, { color: getStatusColor(trip.status) }]}>
              {getStatusText(trip.status)}
            </Text>
          </View>
        </View>

        <View style={styles.tripDetails}>
          <View style={styles.customerInfo}>
            <FontAwesome name="user" size={14} color="#94A3B8" />
            <Text style={styles.customerName}>
              {trip.profiles?.full_name || 'Customer'}
            </Text>
          </View>
          
          <View style={styles.tripInfo}>
            <View style={styles.infoItem}>
              <FontAwesome name="calendar" size={12} color="#94A3B8" />
              <Text style={styles.infoText}>{formatDate(trip.created_at)}</Text>
            </View>
            <View style={styles.infoItem}>
              <FontAwesome name="money" size={12} color="#94A3B8" />
              <Text style={styles.infoText}>₱{trip.total_fare || '0'}</Text>
            </View>
          </View>
        </View>

        {trip.status === 'pending' && (
          <View style={styles.actionButtons}>
            <TouchableOpacity 
              style={[styles.actionButton, styles.acceptButton]}
              onPress={() => updateTripStatus(trip.id, 'accepted')}
            >
              <LinearGradient
                colors={[lushGreen, '#00C853']}
                style={styles.actionButtonGradient}
              >
                <FontAwesome name="check" size={14} color={white} />
                <Text style={styles.actionButtonText}>Accept</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.actionButton, styles.rejectButton]}
              onPress={() => updateTripStatus(trip.id, 'cancelled')}
            >
              <Text style={[styles.actionButtonText, { color: '#EF4444' }]}>Reject</Text>
            </TouchableOpacity>
          </View>
        )}

        {trip.status === 'accepted' && (
          <TouchableOpacity 
            style={styles.startTripButton}
            onPress={() => updateTripStatus(trip.id, 'ongoing')}
          >
            <LinearGradient
              colors={[oceanDeep, oceanBlue]}
              style={styles.startTripGradient}
            >
              <FontAwesome name="play" size={14} color={white} />
              <Text style={styles.startTripText}>Start Trip</Text>
            </LinearGradient>
          </TouchableOpacity>
        )}

        {trip.status === 'ongoing' && (
          <TouchableOpacity 
            style={styles.completeTripButton}
            onPress={() => updateTripStatus(trip.id, 'completed')}
          >
            <LinearGradient
              colors={[lushGreen, '#00C853']}
              style={styles.completeTripGradient}
            >
              <FontAwesome name="flag-checkered" size={14} color={white} />
              <Text style={styles.completeTripText}>Complete Trip</Text>
            </LinearGradient>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const StatsCard = ({ icon, value, label, color }: any) => (
    <View style={[styles.statsCard, { backgroundColor: `${color}15`, borderColor: `${color}30` }]}>
      <FontAwesome name={icon} size={20} color={color} />
      <Text style={[styles.statsValue, { color }]}>{value}</Text>
      <Text style={styles.statsLabel}>{label}</Text>
    </View>
  );

  if (loading) {
    return (
      <LinearGradient
        colors={[oceanDeep, oceanBlue]}
        style={styles.gradientBackground}
      >
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={white} />
          <Text style={styles.loadingText}>Loading trips...</Text>
        </View>
      </LinearGradient>
    );
  }

  const activeTrips = trips.filter(t => t.status === 'accepted' || t.status === 'ongoing');
  const completedTrips = trips.filter(t => t.status === 'completed');
  const pendingTrips = trips.filter(t => t.status === 'pending');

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
          {/* Decorative Trip Icons */}
          <View style={styles.decorativeIcons}>
            <FontAwesome name="road" size={40} color="rgba(255, 255, 255, 0.15)" style={styles.icon1} />
            <FontAwesome name="compass" size={36} color="rgba(255, 255, 255, 0.12)" style={styles.icon2} />
            <FontAwesome name="history" size={32} color="rgba(255, 255, 255, 0.15)" style={styles.icon3} />
            <FontAwesome name="map-o" size={38} color="rgba(255, 255, 255, 0.12)" style={styles.icon4} />
            <FontAwesome name="clock-o" size={34} color="rgba(255, 255, 255, 0.15)" style={styles.icon5} />
            <FontAwesome name="trophy" size={30} color="rgba(255, 255, 255, 0.12)" style={styles.icon6} />
          </View>
          
          <View style={styles.headerTextContainer}>
            <Text style={styles.greeting}>My Trips 🚗</Text>
            <Text style={styles.subtitle}>
              Manage your rides and tours
            </Text>
          </View>

          {/* Quick Stats */}
          <View style={styles.statsContainer}>
            <StatsCard 
              icon="clock-o"
              value={pendingTrips.length}
              label="Pending"
              color={sunshineYellow}
            />
            <StatsCard 
              icon="play"
              value={activeTrips.length}
              label="Active"
              color={oceanBlue}
            />
            <StatsCard 
              icon="check"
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
            <Text style={styles.sectionTitle}>Filter Trips</Text>
            <View style={styles.filtersRow}>
              <FilterButton 
                label="Active"
                value="active"
                active={selectedFilter === 'active'}
              />
              <FilterButton 
                label="Completed"
                value="completed"
                active={selectedFilter === 'completed'}
              />
              <FilterButton 
                label="All Trips"
                value="all"
                active={selectedFilter === 'all'}
              />
            </View>
          </View>

          {/* Trips List */}
          <View style={styles.tripsSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                {selectedFilter === 'active' ? 'Active Trips' : 
                 selectedFilter === 'completed' ? 'Completed Trips' : 
                 'All Trips'}
              </Text>
              <Text style={styles.tripCount}>{trips.length} trips</Text>
            </View>

            {trips.length > 0 ? (
              trips.map((trip) => (
                <TripCard key={trip.id} trip={trip} />
              ))
            ) : (
              <View style={styles.emptyState}>
                <FontAwesome name="road" size={70} color={lightGray} />
                <Text style={styles.emptyTitle}>No Trips Found</Text>
                <Text style={styles.emptySubtitle}>
                  {selectedFilter === 'active' 
                    ? 'No active trips at the moment.'
                    : selectedFilter === 'completed'
                    ? 'No completed trips yet.'
                    : 'You have no trips yet.'
                  }
                </Text>
                <TouchableOpacity 
                  style={styles.refreshBtn}
                  onPress={fetchDriverTrips}
                >
                  <FontAwesome name="refresh" size={16} color={oceanBlue} />
                  <Text style={styles.refreshText}>Refresh</Text>
                </TouchableOpacity>
              </View>
            )}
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  loadingText: {
    color: white,
    fontSize: 16,
    marginTop: 16,
    fontWeight: '600',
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
    fontSize: 36,
    fontWeight: '800',
    color: white,
    marginBottom: 12,
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.2)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  subtitle: {
    fontSize: 18,
    color: white,
    lineHeight: 24,
    textAlign: 'center',
    opacity: 0.95,
    fontWeight: '500',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: 'transparent',
    gap: 12,
  },
  statsCard: {
    flex: 1,
    alignItems: 'center',
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
  },
  statsValue: {
    fontSize: 24,
    fontWeight: '800',
    marginTop: 8,
    marginBottom: 4,
  },
  statsLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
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
  filtersSection: {
    paddingHorizontal: 20,
    marginBottom: 20,
    backgroundColor: 'transparent',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: deepNavy,
    marginBottom: 15,
  },
  filtersRow: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: 'transparent',
  },
  filterButton: {
    backgroundColor: lightGray,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  filterButtonActive: {
    backgroundColor: oceanBlue,
    borderColor: oceanBlue,
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: deepNavy,
  },
  filterButtonTextActive: {
    color: white,
  },
  tripsSection: {
    paddingHorizontal: 20,
    backgroundColor: 'transparent',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
    backgroundColor: 'transparent',
  },
  tripCount: {
    fontSize: 14,
    color: oceanBlue,
    fontWeight: '700',
  },
  tripCard: {
    backgroundColor: lightGray,
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  tripHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    backgroundColor: 'transparent',
  },
  tripType: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  tripTypeText: {
    fontSize: 14,
    fontWeight: '700',
    color: deepNavy,
    marginLeft: 6,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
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
    fontWeight: '700',
  },
  tripDetails: {
    marginBottom: 16,
    backgroundColor: 'transparent',
  },
  customerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    backgroundColor: 'transparent',
  },
  customerName: {
    fontSize: 16,
    fontWeight: '700',
    color: deepNavy,
    marginLeft: 8,
  },
  tripInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: 'transparent',
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  infoText: {
    fontSize: 13,
    color: '#64748B',
    marginLeft: 6,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
    backgroundColor: 'transparent',
  },
  actionButton: {
    flex: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  acceptButton: {
    overflow: 'hidden',
  },
  rejectButton: {
    backgroundColor: '#FEF2F2',
    borderWidth: 2,
    borderColor: '#FECACA',
    paddingVertical: 12,
    alignItems: 'center',
  },
  actionButtonGradient: {
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '700',
    marginLeft: 8,
    color: white,
  },
  startTripButton: {
    marginTop: 12,
    borderRadius: 12,
    overflow: 'hidden',
  },
  startTripGradient: {
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  startTripText: {
    color: white,
    fontSize: 15,
    fontWeight: '700',
    marginLeft: 8,
  },
  completeTripButton: {
    marginTop: 12,
    borderRadius: 12,
    overflow: 'hidden',
  },
  completeTripGradient: {
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  completeTripText: {
    color: white,
    fontSize: 15,
    fontWeight: '700',
    marginLeft: 8,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    backgroundColor: lightGray,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: deepNavy,
    marginTop: 20,
    marginBottom: 12,
  },
  emptySubtitle: {
    fontSize: 16,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: white,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  refreshText: {
    color: oceanBlue,
    fontSize: 14,
    fontWeight: '700',
    marginLeft: 8,
  },
  spacer: {
    height: 40,
    backgroundColor: 'transparent',
  },
});