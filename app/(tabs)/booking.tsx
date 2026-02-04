import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  TouchableOpacity, 
  ScrollView, 
  TextInput, 
  ActivityIndicator, 
  Alert,
  Dimensions,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { Text, View } from '@/components/Themed';
import { supabase } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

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

export default function BookingScreen() {
  const [loading, setLoading] = useState(false);
  const [fares, setFares] = useState<any[]>([]);
  const [selectedDest, setSelectedDest] = useState<any>(null);
  const [searchText, setSearchText] = useState('');
  const router = useRouter();

  useEffect(() => {
    fetchFares();
  }, []);

  async function fetchFares() {
    const { data, error } = await supabase
      .from('fare_matrix')
      .select('*')
      .order('destination_brgy', { ascending: true });
    
    if (data) setFares(data);
    if (error) console.error('Error fetching fares:', error);
  }

  const filteredDestinations = fares.filter(fare => 
    fare.destination_brgy.toLowerCase().includes(searchText.toLowerCase()) ||
    fare.origin_toda.toLowerCase().includes(searchText.toLowerCase())
  );

  async function handleConfirmBooking() {
    if (!selectedDest) {
      Alert.alert("Selection Required", "Please select a destination.");
      return;
    }

    setLoading(true);
    
    try {
      // Get user ID from AsyncStorage (where login stores it)
      const userId = await AsyncStorage.getItem('user_id');
      
      console.log("User ID from AsyncStorage:", userId);
      
      if (!userId) {
        Alert.alert(
          "Login Required", 
          "Please login to book a ride.",
          [
            { 
              text: "Login", 
              onPress: () => router.push('/(auth)/login') 
            },
            { 
              text: "Cancel", 
              style: "cancel" 
            }
          ]
        );
        setLoading(false);
        return;
      }

      // Optional: Verify user exists in profiles table
      const { data: profileData } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', userId)
        .single();

      if (!profileData) {
        Alert.alert("Profile Error", "Please complete your profile first.");
        setLoading(false);
        return;
      }

      // Create booking record
      const bookingData = {
        customer_id: userId,
        origin: selectedDest.origin_toda,
        destination: selectedDest.destination_brgy,
        booking_type: 'standard',
        status: 'pending',
        total_fare: selectedDest.base_fare,
        distance_category: selectedDest.distance_category,
        created_at: new Date().toISOString()
      };

      console.log("Creating booking with data:", bookingData);

      const { data: newBooking, error: bookingError } = await supabase
        .from('bookings')
        .insert(bookingData)
        .select()
        .single();

      if (bookingError) {
        console.error('Booking error:', bookingError);
        Alert.alert("Booking Failed", "Unable to create booking. Please try again.");
        setLoading(false);
        return;
      }

      // Show success message
      setLoading(false);
      Alert.alert(
        "🚗 Ride Requested Successfully!",
        `From: ${selectedDest.origin_toda}\nTo: ${selectedDest.destination_brgy}\nFare: ₱${selectedDest.base_fare}`,
        [
          { 
            text: "Track Ride", 
            onPress: () => router.push('/(tabs)/map') 
          },
          { 
            text: "Book Another", 
            onPress: () => {
              setSelectedDest(null);
              setSearchText('');
            }
          }
        ]
      );
      
      // Reset selection
      setSelectedDest(null);
      setSearchText('');

    } catch (error) {
      console.error('Booking error:', error);
      Alert.alert("Error", "Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  return (
    <LinearGradient
      colors={[oceanDeep, oceanBlue, tropicalTeal]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.gradientBackground}
    >
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'} 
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
              Choose your destination and book instantly
            </Text>
          </View>

          {/* Main Form Card */}
          <View style={styles.formCard}>
            {/* Search Bar */}
            <View style={styles.inputWrapper}>
              <Text style={styles.inputLabel}>Find Destination</Text>
              <View style={styles.inputContainer}>
                <Ionicons name="search-outline" size={20} color="#94A3B8" style={styles.inputIcon} />
                <TextInput 
                  style={styles.input} 
                  placeholder="Search barangay or TODA..."
                  placeholderTextColor="#94A3B8"
                  value={searchText}
                  onChangeText={(text) => {
                    setSearchText(text);
                    if (selectedDest) setSelectedDest(null);
                  }}
                  editable={!loading}
                  returnKeyType="search"
                />
                {searchText && (
                  <TouchableOpacity onPress={() => setSearchText('')}>
                    <Ionicons name="close-circle" size={20} color="#94A3B8" />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Search Results */}
            {searchText.length > 0 && !selectedDest && (
              <View style={styles.resultsContainer}>
                <Text style={styles.resultsTitle}>Available Routes</Text>
                <ScrollView 
                  style={styles.resultsList}
                  nestedScrollEnabled={true}
                >
                  {filteredDestinations.length > 0 ? (
                    filteredDestinations.map((fare) => (
                      <TouchableOpacity 
                        key={fare.id} 
                        style={styles.resultItem}
                        onPress={() => {
                          setSelectedDest(fare);
                          setSearchText(`${fare.origin_toda} → ${fare.destination_brgy}`);
                        }}
                      >
                        <View style={styles.resultContent}>
                          <Text style={styles.routeText}>
                            {fare.origin_toda} → {fare.destination_brgy}
                          </Text>
                          <Text style={styles.distanceText}>{fare.distance_category}</Text>
                        </View>
                        <Text style={styles.farePrice}>₱{fare.base_fare}</Text>
                      </TouchableOpacity>
                    ))
                  ) : (
                    <View style={styles.noResults}>
                      <Text style={styles.noResultsText}>No routes found</Text>
                    </View>
                  )}
                </ScrollView>
              </View>
            )}

            {/* Selected Destination Card */}
            {selectedDest && (
              <View style={styles.selectedCard}>
                <LinearGradient
                  colors={[tealLight, tropicalTeal]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.selectedGradient}
                >
                  <View style={styles.selectedHeader}>
                    <Ionicons name="checkmark-circle" size={24} color={white} />
                    <Text style={styles.selectedTitle}>Selected Route</Text>
                  </View>
                  
                  <View style={styles.routeDetails}>
                    <View style={styles.routePoint}>
                      <Ionicons name="location" size={20} color={white} />
                      <View style={styles.routeTextContainer}>
                        <Text style={styles.routeLabel}>From</Text>
                        <Text style={styles.routeValue}>{selectedDest.origin_toda}</Text>
                      </View>
                    </View>
                    
                    <View style={styles.routeLine} />
                    
                    <View style={styles.routePoint}>
                      <Ionicons name="location" size={20} color={white} />
                      <View style={styles.routeTextContainer}>
                        <Text style={styles.routeLabel}>To</Text>
                        <Text style={styles.routeValue}>{selectedDest.destination_brgy}</Text>
                      </View>
                    </View>
                  </View>
                  
                  <View style={styles.fareDisplay}>
                    <Text style={styles.fareLabel}>Estimated Fare</Text>
                    <View style={styles.priceRow}>
                      <Text style={styles.currency}>₱</Text>
                      <Text style={styles.amount}>{selectedDest.base_fare}</Text>
                    </View>
                    <Text style={styles.distanceInfo}>{selectedDest.distance_category}</Text>
                  </View>
                </LinearGradient>
              </View>
            )}

            {/* Confirm Button */}
            <TouchableOpacity 
              style={[styles.confirmButton, (!selectedDest || loading) && styles.disabledButton]}
              onPress={handleConfirmBooking}
              disabled={loading || !selectedDest}
              activeOpacity={0.9}
            >
              <LinearGradient
                colors={[oceanDeep, oceanBlue]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.confirmGradient}
              >
                {loading ? (
                  <ActivityIndicator color={white} size="small" />
                ) : (
                  <>
                    <Ionicons name="car-sport-outline" size={22} color={white} />
                    <Text style={styles.confirmButtonText}>
                      {selectedDest ? 'Confirm Ride Request' : 'Select Destination'}
                    </Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>

            {/* Quick Navigation */}
            <View style={styles.quickNav}>
              <TouchableOpacity 
                style={styles.quickNavItem}
                onPress={() => router.push('/(tabs)/tours')}
              >
                <View style={[styles.quickNavIcon, { backgroundColor: 'rgba(0, 180, 216, 0.1)' }]}>
                  <Ionicons name="map-outline" size={20} color={tropicalTeal} />
                </View>
                <Text style={styles.quickNavText}>Book a Tour</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.quickNavItem}
                onPress={() => router.push('/(tabs)/history')}
              >
                <View style={[styles.quickNavIcon, { backgroundColor: 'rgba(255, 209, 102, 0.1)' }]}>
                  <Ionicons name="time-outline" size={20} color={sunshineYellow} />
                </View>
                <Text style={styles.quickNavText}>Ride History</Text>
              </TouchableOpacity>
            </View>

            {/* Features */}
            <View style={styles.featuresContainer}>
              <Text style={styles.featuresTitle}>Why Book with TripGabay?</Text>
              <View style={styles.featuresList}>
                <View style={styles.featureItem}>
                  <View style={[styles.featureIcon, { backgroundColor: 'rgba(6, 214, 160, 0.1)' }]}>
                    <Ionicons name="flash" size={20} color={lushGreen} />
                  </View>
                  <Text style={styles.featureText}>Quick pickup in 2-5 minutes</Text>
                </View>
                <View style={styles.featureItem}>
                  <View style={[styles.featureIcon, { backgroundColor: 'rgba(26, 115, 232, 0.1)' }]}>
                    <Ionicons name="shield-checkmark" size={20} color={oceanBlue} />
                  </View>
                  <Text style={styles.featureText}>Verified & safe drivers</Text>
                </View>
                <View style={styles.featureItem}>
                  <View style={[styles.featureIcon, { backgroundColor: 'rgba(255, 209, 102, 0.1)' }]}>
                    <Ionicons name="cash" size={20} color={sunshineYellow} />
                  </View>
                  <Text style={styles.featureText}>Fixed fares, no surprises</Text>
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
    backgroundColor: 'transparent',
    position: 'relative',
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
  inputWrapper: { 
    marginBottom: 25, 
    backgroundColor: 'transparent',
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: deepNavy,
    marginBottom: 12,
    marginLeft: 5,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: lightGray,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    paddingHorizontal: 18,
    minHeight: 60,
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
    backgroundColor: 'transparent',
  },
  resultsContainer: {
    backgroundColor: 'transparent',
    marginBottom: 25,
  },
  resultsTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: deepNavy,
    marginBottom: 12,
  },
  resultsList: {
    maxHeight: 200,
    backgroundColor: lightGray,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  resultContent: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  routeText: {
    fontSize: 15,
    fontWeight: '600',
    color: deepNavy,
    marginBottom: 4,
  },
  distanceText: {
    fontSize: 12,
    color: '#64748B',
  },
  farePrice: {
    fontSize: 18,
    fontWeight: '700',
    color: oceanBlue,
  },
  noResults: {
    alignItems: 'center',
    padding: 20,
    backgroundColor: 'transparent',
  },
  noResultsText: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 8,
  },
  selectedCard: {
    marginBottom: 25,
    borderRadius: 24,
    overflow: 'hidden',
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
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
    marginBottom: 20,
  },
  selectedTitle: {
    color: white,
    fontSize: 18,
    fontWeight: '700',
    marginLeft: 10,
  },
  routeDetails: {
    backgroundColor: 'transparent',
    marginBottom: 25,
  },
  routePoint: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
    marginBottom: 10,
  },
  routeTextContainer: {
    marginLeft: 12,
    backgroundColor: 'transparent',
  },
  routeLabel: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 12,
    marginBottom: 2,
  },
  routeValue: {
    color: white,
    fontSize: 16,
    fontWeight: '700',
  },
  routeLine: {
    height: 20,
    width: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    marginLeft: 9,
    marginVertical: 5,
  },
  fareDisplay: {
    backgroundColor: 'transparent',
    alignItems: 'center',
  },
  fareLabel: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 14,
    marginBottom: 8,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  currency: {
    fontSize: 24,
    fontWeight: '800',
    color: white,
    marginTop: 8,
    marginRight: 4,
  },
  amount: {
    fontSize: 48,
    fontWeight: '900',
    color: white,
  },
  distanceInfo: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 14,
    marginTop: 4,
  },
  confirmButton: {
    marginTop: 10,
    marginBottom: 25,
    borderRadius: 22,
    overflow: 'hidden',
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmButtonText: { 
    color: white, 
    fontSize: 18, 
    fontWeight: '700',
    marginLeft: 12,
    letterSpacing: 0.5,
  },
  quickNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 25,
    backgroundColor: 'transparent',
  },
  quickNavItem: {
    alignItems: 'center',
    backgroundColor: 'transparent',
    flex: 1,
    marginHorizontal: 5,
  },
  quickNavIcon: {
    width: 60,
    height: 60,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  quickNavText: {
    fontSize: 12,
    color: deepNavy,
    textAlign: 'center',
    fontWeight: '500',
  },
  featuresContainer: {
    backgroundColor: 'transparent',
    paddingTop: 25,
    borderTopWidth: 1.5,
    borderTopColor: '#F1F5F9',
  },
  featuresTitle: {
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '700',
    color: deepNavy,
    marginBottom: 20,
  },
  featuresList: {
    backgroundColor: 'transparent',
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
    marginBottom: 12,
  },
  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  featureText: {
    fontSize: 14,
    color: '#64748B',
    flex: 1,
  },
  footer: {
    alignItems: 'center',
    paddingHorizontal: 30,
    backgroundColor: 'transparent',
  },
  footerText: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 4,
    fontWeight: '600',
  },
  footerSubtext: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
});