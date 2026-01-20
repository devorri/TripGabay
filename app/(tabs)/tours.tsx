import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  TouchableOpacity, 
  ScrollView, 
  Image, 
  Dimensions,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Modal,
  View as RNView,
  FlatList
} from 'react-native';
import { Text, View } from '@/components/Themed';
import { supabase } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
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

const { width, height } = Dimensions.get('window');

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
}

export default function ToursScreen() {
  const [tours, setTours] = useState<TourPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedTour, setSelectedTour] = useState<TourPackage | null>(null);
  const [itinerary, setItinerary] = useState<TourItinerary[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    fetchTours();
  }, []);

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    fetchTours().then(() => setRefreshing(false));
  }, []);

  async function fetchTours() {
    try {
      const { data, error } = await supabase
        .from('tour_packages')
        .select('*')
        .order('id', { ascending: true });
      
      if (error) throw error;
      
      if (data) {
        setTours(data);
      }
    } catch (error) {
      console.error('Error fetching tours:', error);
      Alert.alert('Error', 'Failed to load tours. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function fetchItinerary(packageId: number) {
    try {
      const { data, error } = await supabase
        .from('tour_itinerary')
        .select('*')
        .eq('package_id', packageId)
        .order('sequence_order', { ascending: true });
      
      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching itinerary:', error);
      return [];
    }
  }

  async function handleViewTourDetails(tour: TourPackage) {
    setSelectedTour(tour);
    const itineraryData = await fetchItinerary(tour.id);
    setItinerary(itineraryData);
    setModalVisible(true);
  }

  async function handleBookTour(tour: TourPackage) {
    setBookingLoading(true);
    
    try {
      // Check if user is authenticated
      const { data: userData } = await supabase.auth.getUser();
      
      if (!userData.user) {
        Alert.alert("Authentication Required", "Please login to book a tour.");
        router.push('/(auth)/login');
        return;
      }

      // Get user profile
      const { data: profileData } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', userData.user.id)
        .single();

      if (!profileData) {
        Alert.alert("Profile Error", "Please complete your profile first.");
        return;
      }

      // Create tour booking
      const { error: bookingError } = await supabase
        .from('bookings')
        .insert({
          customer_id: profileData.id,
          booking_type: 'tour',
          tour_package_id: tour.id,
          status: 'pending',
          total_fare: tour.price || 0,
          created_at: new Date().toISOString()
        });

      if (bookingError) throw bookingError;

      Alert.alert(
        "Tour Booked Successfully!",
        `Your "${tour.title}" tour has been booked.\n\nOur team will contact you soon for confirmation.`,
        [
          { 
            text: "View My Bookings", 
            onPress: () => router.push('/(tabs)/history') 
          },
          { 
            text: "OK", 
            style: "cancel" 
          }
        ]
      );

      setModalVisible(false);
      
    } catch (error) {
      console.error('Booking error:', error);
      Alert.alert("Booking Failed", "Unable to book tour. Please try again.");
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
        colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.8)']}
        style={styles.tourImageOverlay}
      />
      
      <View style={styles.tourContent}>
        <Text style={styles.tourTitle} numberOfLines={2}>{item.title}</Text>
        <View style={styles.tourInfoRow}>
          <Ionicons name="time-outline" size={14} color="#94A3B8" />
          <Text style={styles.tourDuration}>{item.estimated_duration || 'Full Day'}</Text>
        </View>
        
        <View style={styles.tourFooter}>
          <View style={{ backgroundColor: 'transparent' }}>
            <Text style={styles.fromText}>Starting from</Text>
            <Text style={styles.tourPrice}>₱{item.price || '999'}</Text>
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
              <Text style={styles.statNumber}>5</Text>
              <Text style={styles.statLabel}>Tour Packages</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>14+</Text>
              <Text style={styles.statLabel}>Locations</Text>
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
                <Text style={styles.emptySubtext}>Check back soon for exciting tours!</Text>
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
                { icon: 'home-outline' as const, label: 'Cultural', color: oceanBlue },
                { icon: 'leaf-outline' as const, label: 'Nature', color: lushGreen },
                { icon: 'restaurant-outline' as const, label: 'Food', color: sunshineYellow },
                { icon: 'heart-outline' as const, label: 'Spiritual', color: '#9C27B0' },
              ].map((category, index) => (
                <TouchableOpacity key={index} style={styles.categoryCard}>
                  <View style={[styles.categoryIcon, { backgroundColor: `${category.color}15` }]}>
                    <Ionicons name={category.icon} size={24} color={category.color} />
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
                { icon: 'car-outline' as const, text: 'Comfortable transportation' },
                { icon: 'camera-outline' as const, text: 'Expert local guide' },
                { icon: 'fast-food-outline' as const, text: 'Meals as per itinerary' },
                { icon: 'camera-outline' as const, text: 'Photo opportunities' },
                { icon: 'shield-checkmark' as const, text: 'Travel insurance' },
                { icon: 'water-outline' as const, text: 'Drinking water' },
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
                <ScrollView style={styles.modalScrollView}>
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
                      <Text style={styles.modalPrice}>₱{selectedTour.price || '999'}</Text>
                    </View>
                    
                    <View style={styles.durationContainer}>
                      <Ionicons name="time-outline" size={20} color="#64748B" />
                      <Text style={styles.modalDuration}>{selectedTour.estimated_duration}</Text>
                    </View>
                  </View>

                  {/* Description */}
                  <View style={styles.descriptionSection}>
                    <Text style={styles.sectionTitle}>About This Tour</Text>
                    <Text style={styles.descriptionText}>
                      {selectedTour.description || 'Experience the best of Bustos with this curated tour package.'}
                    </Text>
                  </View>

                  {/* Itinerary */}
                  {itinerary.length > 0 && (
                    <View style={styles.itinerarySection}>
                      <Text style={styles.sectionTitle}>Tour Itinerary</Text>
                      {itinerary.map((item, index) => (
                        <View key={item.id} style={styles.itineraryItem}>
                          <View style={styles.itineraryMarker}>
                            <Text style={styles.itineraryNumber}>{index + 1}</Text>
                          </View>
                          <View style={styles.itineraryContent}>
                            <Text style={styles.itineraryLocation}>{item.location_name}</Text>
                            <Text style={styles.itineraryActivity}>{item.activity_description}</Text>
                            <View style={styles.itineraryDetails}>
                              <Text style={styles.itineraryDuration}>⏱️ {item.duration_stay}</Text>
                              {item.travel_time_from_prev !== '0 mins' && (
                                <Text style={styles.itineraryTravel}>🚗 {item.travel_time_from_prev} travel</Text>
                              )}
                            </View>
                          </View>
                        </View>
                      ))}
                    </View>
                  )}

                  {/* Booking Info */}
                  <View style={styles.bookingInfo}>
                    <Text style={styles.bookingTitle}>Ready to Explore?</Text>
                    <View style={styles.bookingPoints}>
                      <View style={styles.bookingPoint}>
                        <Ionicons name="checkmark-circle" size={20} color={lushGreen} />
                        <Text style={styles.bookingPointText}>Instant confirmation</Text>
                      </View>
                      <View style={styles.bookingPoint}>
                        <Ionicons name="checkmark-circle" size={20} color={lushGreen} />
                        <Text style={styles.bookingPointText}>Free cancellation up to 24h</Text>
                      </View>
                      <View style={styles.bookingPoint}>
                        <Ionicons name="checkmark-circle" size={20} color={lushGreen} />
                        <Text style={styles.bookingPointText}>Local expert guide included</Text>
                      </View>
                    </View>
                  </View>
                </ScrollView>

                {/* Action Buttons */}
                <View style={styles.modalActions}>
                  <TouchableOpacity 
                    style={styles.bookButton}
                    onPress={() => handleBookTour(selectedTour)}
                    disabled={bookingLoading}
                  >
                    {bookingLoading ? (
                      <ActivityIndicator color={white} size="small" />
                    ) : (
                      <>
                        <Ionicons name="calendar-outline" size={20} color={white} />
                        <Text style={styles.bookButtonText}>Book This Tour</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradientBackground: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
    backgroundColor: 'transparent',
  },
  backButton: {
    position: 'absolute',
    top: 60,
    left: 24,
    zIndex: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 12,
    padding: 8,
  },
  headerTitle: {
    fontSize: 34,
    fontWeight: '800',
    color: white,
    textAlign: 'center',
    marginBottom: 8,
    textShadowColor: 'rgba(0, 0, 0, 0.2)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  headerSubtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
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
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  statNumber: {
    fontSize: 28,
    fontWeight: '800',
    color: white,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '600',
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  toursSection: {
    paddingHorizontal: 20,
    marginBottom: 30,
    backgroundColor: 'transparent',
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: deepNavy,
    marginBottom: 8,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#64748B',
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
    overflow: 'hidden',
    shadowColor: deepNavy,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 15,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    position: 'relative',
  },
  tourImage: {
    width: '100%',
    height: 180,
  },
  tourImagePlaceholder: {
    width: '100%',
    height: 180,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tourImageOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 100,
  },
  tourContent: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
    backgroundColor: 'transparent',
  },
  tourTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: white,
    marginBottom: 8,
  },
  tourInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    backgroundColor: 'transparent',
  },
  tourDuration: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    marginLeft: 6,
  },
  tourFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  fromText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 2,
    backgroundColor: 'transparent',
  },
  tourPrice: {
    fontSize: 24,
    fontWeight: '800',
    color: white,
    backgroundColor: 'transparent',
  },
  viewButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  viewButtonText: {
    color: white,
    fontSize: 14,
    fontWeight: '600',
  },
  emptyTours: {
    alignItems: 'center',
    paddingVertical: 60,
    backgroundColor: lightGray,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '700',
    color: deepNavy,
    marginTop: 20,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#64748B',
    marginTop: 8,
    textAlign: 'center',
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
    fontWeight: '600',
  },
  categoriesSection: {
    paddingHorizontal: 20,
    marginBottom: 30,
    backgroundColor: 'transparent',
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    backgroundColor: 'transparent',
  },
  categoryCard: {
    width: '48%',
    alignItems: 'center',
    backgroundColor: lightGray,
    borderRadius: 16,
    padding: 20,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  categoryIcon: {
    width: 60,
    height: 60,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  categoryLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: deepNavy,
    textAlign: 'center',
  },
  includedSection: {
    paddingHorizontal: 20,
    marginBottom: 30,
    backgroundColor: 'transparent',
  },
  includedList: {
    backgroundColor: lightGray,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  includedItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    backgroundColor: 'transparent',
  },
  includedText: {
    fontSize: 14,
    color: '#64748B',
    marginLeft: 12,
    flex: 1,
  },
  spacer: {
    height: 40,
    backgroundColor: 'transparent',
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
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
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: 'transparent',
  },
  modalCloseButton: {
    padding: 8,
  },
  modalTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
    color: deepNavy,
    marginLeft: 12,
  },
  modalImage: {
    width: '100%',
    height: 200,
  },
  modalImagePlaceholder: {
    width: '100%',
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: 'transparent',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  priceContainer: {
    backgroundColor: 'transparent',
  },
  priceLabel: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 4,
  },
  modalPrice: {
    fontSize: 32,
    fontWeight: '800',
    color: oceanBlue,
  },
  durationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: lightGray,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  modalDuration: {
    fontSize: 14,
    color: deepNavy,
    fontWeight: '600',
    marginLeft: 8,
  },
  descriptionSection: {
    padding: 20,
    backgroundColor: 'transparent',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  descriptionText: {
    fontSize: 15,
    color: '#64748B',
    lineHeight: 22,
    marginTop: 8,
  },
  itinerarySection: {
    padding: 20,
    backgroundColor: 'transparent',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  itineraryItem: {
    flexDirection: 'row',
    marginBottom: 20,
    backgroundColor: 'transparent',
  },
  itineraryMarker: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: oceanBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 4,
  },
  itineraryNumber: {
    color: white,
    fontSize: 14,
    fontWeight: '700',
  },
  itineraryContent: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  itineraryLocation: {
    fontSize: 16,
    fontWeight: '700',
    color: deepNavy,
    marginBottom: 4,
  },
  itineraryActivity: {
    fontSize: 14,
    color: '#64748B',
    marginBottom: 8,
    lineHeight: 20,
  },
  itineraryDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  itineraryDuration: {
    fontSize: 12,
    color: oceanBlue,
    marginRight: 16,
    fontWeight: '500',
  },
  itineraryTravel: {
    fontSize: 12,
    color: tropicalTeal,
    fontWeight: '500',
  },
  bookingInfo: {
    padding: 20,
    backgroundColor: 'transparent',
  },
  bookingTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: deepNavy,
    marginBottom: 16,
    textAlign: 'center',
  },
  bookingPoints: {
    backgroundColor: 'transparent',
  },
  bookingPoint: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    backgroundColor: 'transparent',
  },
  bookingPointText: {
    fontSize: 14,
    color: '#64748B',
    marginLeft: 12,
    flex: 1,
  },
  modalActions: {
    padding: 20,
    backgroundColor: white,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  bookButton: {
    backgroundColor: oceanBlue,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    borderRadius: 16,
    shadowColor: oceanDeep,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  bookButtonText: {
    color: white,
    fontSize: 18,
    fontWeight: '700',
    marginLeft: 12,
  },
});