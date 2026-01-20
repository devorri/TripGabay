import React, { useEffect, useState } from 'react';
import { 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Image, 
  Dimensions,
  RefreshControl,
  FlatList,
  View as RNView
} from 'react-native';
import { Text, View } from '@/components/Themed';
import { supabase } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { IoniconsName } from '@/types/icon-types';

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

// Helper function for icon type assertion
const getIconName = (name: string): IoniconsName => name as IoniconsName;

export default function HomeScreen() {
  const [tours, setTours] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [greeting, setGreeting] = useState('Good Morning');
  const router = useRouter();

  useEffect(() => {
    fetchTours();
    updateGreeting();
  }, []);

  const updateGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting('Good Morning');
    else if (hour < 18) setGreeting('Good Afternoon');
    else setGreeting('Good Evening');
  };

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    fetchTours().then(() => setRefreshing(false));
  }, []);

  async function fetchTours() {
    const { data, error } = await supabase.from('tour_packages').select('*');
    if (data) setTours(data);
    if (error) console.error(error);
  }

  const renderTourCard = ({ item }: { item: any }) => (
    <TouchableOpacity 
      style={styles.tourCard}
      activeOpacity={0.9}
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
          <Ionicons name={getIconName("map-outline")} size={40} color={white} />
        </LinearGradient>
      )}
      
      <View style={styles.tourContent}>
        <Text style={styles.tourTitle} numberOfLines={1}>{item.title}</Text>
        <View style={styles.tourInfoRow}>
          <Ionicons name={getIconName("time-outline")} size={14} color="#94A3B8" />
          <Text style={styles.tourDuration}>{item.estimated_duration || 'Half Day'}</Text>
        </View>
        
        <View style={styles.tourFooter}>
          <View>
            <Text style={styles.fromText}>From</Text>
            <Text style={styles.tourPrice}>₱{item.price || '999'}</Text>
          </View>
          <TouchableOpacity style={styles.bookButton}>
            <Text style={styles.bookButtonText}>Book</Text>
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
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Header Section - Simplified without logo */}
        <View style={styles.headerSection}>
          {/* Decorative Travel Icons */}
          <View style={styles.decorativeIcons}>
            <Ionicons name={getIconName("car-sport-outline")} size={40} color="rgba(255, 255, 255, 0.15)" style={styles.icon1} />
            <Ionicons name={getIconName("compass-outline")} size={36} color="rgba(255, 255, 255, 0.12)" style={styles.icon2} />
            <Ionicons name={getIconName("location-outline")} size={32} color="rgba(255, 255, 255, 0.15)" style={styles.icon3} />
            <Ionicons name={getIconName("map-outline")} size={38} color="rgba(255, 255, 255, 0.12)" style={styles.icon4} />
            <Ionicons name={getIconName("navigate-outline")} size={34} color="rgba(255, 255, 255, 0.15)" style={styles.icon5} />
            <Ionicons name={getIconName("bus-outline")} size={30} color="rgba(255, 255, 255, 0.12)" style={styles.icon6} />
          </View>
          
          <View style={styles.headerTextContainer}>
            <Text style={styles.greeting}>{greeting}! 👋</Text>
            <Text style={styles.subtitle}>
              Your next adventure in Bustos awaits
            </Text>
          </View>
        </View>

        {/* Main Content Card */}
        <View style={styles.mainContent}>
          {/* Main Booking Card */}
          <TouchableOpacity 
            style={styles.mainBookingCard}
            activeOpacity={0.9}
            onPress={() => router.push('/booking')}
          >
            <LinearGradient
              colors={[oceanDeep, oceanBlue]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.bookingGradient}
            >
              <View style={styles.bookingContent}>
                <View style={styles.bookingIcon}>
                  <Ionicons name={getIconName("car-sport-outline")} size={40} color={white} />
                </View>
                <View style={styles.bookingText}>
                  <Text style={styles.bookingTitle}>Ready to Ride?</Text>
                  <Text style={styles.bookingSubtitle}>
                    Book a tricycle ride across Bustos
                  </Text>
                </View>
                <Ionicons name={getIconName("arrow-forward")} size={24} color={white} />
              </View>
            </LinearGradient>
          </TouchableOpacity>

          {/* Quick Actions */}
          <View style={styles.actionsSection}>
            <Text style={styles.sectionTitle}>Quick Actions</Text>
            <View style={styles.actionsGrid}>
              {[
                { icon: 'car-sport-outline', title: 'Book Ride', color: oceanBlue, onPress: () => router.push('/booking') },
                { icon: 'map-outline', title: 'Tours', color: tropicalTeal, onPress: () => router.push('/tours') },
                { icon: 'calendar-outline', title: 'My Trips', color: lushGreen, onPress: () => router.push('/history') },
                { icon: 'wallet-outline', title: 'Wallet', color: sunshineYellow, onPress: () => router.push('/wallet') },
              ].map((action, index) => (
                <TouchableOpacity 
                  key={index} 
                  style={styles.quickAction}
                  activeOpacity={0.9}
                  onPress={action.onPress}
                >
                  <View style={[styles.actionIcon, { backgroundColor: `${action.color}15` }]}>
                    <Ionicons name={getIconName(action.icon)} size={24} color={action.color} />
                  </View>
                  <Text style={styles.actionTitle}>{action.title}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Stats */}
          <View style={styles.statsSection}>
            <Text style={styles.sectionTitle}>Your Travel Stats</Text>
            <View style={styles.statsGrid}>
              <View style={styles.statCard}>
                <Ionicons name={getIconName("checkmark-circle")} size={24} color={lushGreen} />
                <View style={styles.statContent}>
                  <Text style={styles.statNumber}>0</Text>
                  <Text style={styles.statLabel}>Completed Rides</Text>
                </View>
              </View>
              <View style={styles.statCard}>
                <Ionicons name={getIconName("star")} size={24} color={sunshineYellow} />
                <View style={styles.statContent}>
                  <Text style={styles.statNumber}>0</Text>
                  <Text style={styles.statLabel}>Rating</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Popular Tours */}
          <View style={styles.toursSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Explore Bustos</Text>
              <TouchableOpacity onPress={() => router.push('/tours')}>
                <Text style={styles.viewAll}>View All →</Text>
              </TouchableOpacity>
            </View>

            {tours.length > 0 ? (
              <FlatList
                data={tours.slice(0, 3)}
                renderItem={renderTourCard}
                keyExtractor={(item) => item.id.toString()}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.toursList}
              />
            ) : (
              <View style={styles.emptyTours}>
                <Ionicons name={getIconName("compass-outline")} size={50} color="#E2E8F0" />
                <Text style={styles.emptyText}>No tours available</Text>
                <Text style={styles.emptySubtext}>Check back soon for exciting tours!</Text>
              </View>
            )}
          </View>

          {/* Top Destinations */}
          <View style={styles.destinationsSection}>
            <Text style={styles.sectionTitle}>Top Destinations</Text>
            <View style={styles.destinationsGrid}>
              {[
                { name: 'Bustos Dam', icon: 'water-outline' },
                { name: 'San Rafael Church', icon: 'business-outline' },
                { name: 'Bustos Plaza', icon: 'location-outline' },
                { name: 'Local Markets', icon: 'cart-outline' },
              ].map((place, index) => (
                <TouchableOpacity key={index} style={styles.destinationCard}>
                  <View style={styles.destinationIcon}>
                    <Ionicons name={getIconName(place.icon)} size={24} color={oceanBlue} />
                  </View>
                  <Text style={styles.destinationName}>{place.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Safety Banner */}
          <View style={styles.safetyCard}>
            <View style={styles.safetyIcon}>
              <Ionicons name={getIconName("shield-checkmark")} size={28} color={lushGreen} />
            </View>
            <View style={styles.safetyContent}>
              <Text style={styles.safetyTitle}>Travel Safe with TripGabay</Text>
              <Text style={styles.safetyText}>
                All drivers verified • Vehicles inspected • 24/7 support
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
    paddingTop: 80,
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
  mainContent: {
    backgroundColor: white,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    paddingTop: 30,
    paddingBottom: 20,
    minHeight: height * 0.7,
  },
  mainBookingCard: {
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
  bookingGradient: {
    padding: 24,
    borderRadius: 24,
  },
  bookingContent: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  bookingIcon: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 14,
    padding: 12,
    marginRight: 16,
  },
  bookingText: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  bookingTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: white,
    marginBottom: 4,
  },
  bookingSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  actionsSection: {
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
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    backgroundColor: 'transparent',
  },
  quickAction: {
    width: '48%',
    alignItems: 'center',
    backgroundColor: lightGray,
    borderRadius: 16,
    padding: 20,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  actionIcon: {
    width: 60,
    height: 60,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  actionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: deepNavy,
  },
  statsSection: {
    paddingHorizontal: 20,
    marginBottom: 25,
    backgroundColor: 'transparent',
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: 'transparent',
  },
  statCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: lightGray,
    borderRadius: 16,
    padding: 20,
    marginHorizontal: 5,
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  statContent: {
    marginLeft: 15,
    backgroundColor: 'transparent',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '800',
    color: deepNavy,
  },
  statLabel: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
  },
  toursSection: {
    paddingHorizontal: 20,
    marginBottom: 25,
    backgroundColor: 'transparent',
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
  toursList: {
    paddingBottom: 10,
  },
  tourCard: {
    width: 280,
    backgroundColor: white,
    borderRadius: 20,
    marginRight: 16,
    overflow: 'hidden',
    shadowColor: deepNavy,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 15,
    elevation: 5,
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  tourImage: {
    width: '100%',
    height: 160,
  },
  tourImagePlaceholder: {
    width: '100%',
    height: 160,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tourContent: {
    padding: 16,
    backgroundColor: 'transparent',
  },
  tourTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: deepNavy,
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
    color: '#64748B',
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
    color: '#94A3B8',
    marginBottom: 2,
  },
  tourPrice: {
    fontSize: 22,
    fontWeight: '800',
    color: oceanBlue,
  },
  bookButton: {
    backgroundColor: oceanBlue,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
  },
  bookButtonText: {
    color: white,
    fontSize: 14,
    fontWeight: '700',
  },
  emptyTours: {
    alignItems: 'center',
    paddingVertical: 40,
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
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#64748B',
    marginTop: 8,
    textAlign: 'center',
  },
  destinationsSection: {
    paddingHorizontal: 20,
    marginBottom: 25,
    backgroundColor: 'transparent',
  },
  destinationsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    backgroundColor: 'transparent',
  },
  destinationCard: {
    width: '48%',
    alignItems: 'center',
    backgroundColor: lightGray,
    borderRadius: 16,
    padding: 20,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  destinationIcon: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: 'rgba(26, 115, 232, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  destinationName: {
    fontSize: 14,
    fontWeight: '600',
    color: deepNavy,
    textAlign: 'center',
  },
  safetyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: lightGray,
    marginHorizontal: 20,
    padding: 20,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  safetyIcon: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: 'rgba(6, 214, 160, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  safetyContent: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  safetyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: deepNavy,
    marginBottom: 4,
  },
  safetyText: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 18,
  },
  spacer: {
    height: 40,
    backgroundColor: 'transparent',
  },
});