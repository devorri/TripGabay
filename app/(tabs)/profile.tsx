import React, { useEffect, useState } from 'react';
import { 
  StyleSheet, 
  TouchableOpacity, 
  Image, 
  ScrollView,
  Dimensions,
  Alert,
  RefreshControl,
  View as RNView // Add this import
} from 'react-native';
import { Text, View } from '@/components/Themed';
import { supabase } from '@/lib/supabase';
import { FontAwesome, Ionicons } from '@expo/vector-icons';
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

export default function ProfileScreen() {
  const [profile, setProfile] = useState<any>(null);
  const [driverDetails, setDriverDetails] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [userStats, setUserStats] = useState({
    totalRides: 0,
    totalTours: 0,
    memberSince: ''
  });
  const router = useRouter();

  useEffect(() => {
    checkUserAndFetchProfile();
  }, []);

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    checkUserAndFetchProfile().then(() => setRefreshing(false));
  }, []);

  // Check if user is logged in via AsyncStorage
  const checkUserAndFetchProfile = async () => {
    try {
      // Get user ID from AsyncStorage (or your auth storage)
      const userId = await AsyncStorage.getItem('user_id');
      const userEmail = await AsyncStorage.getItem('user_email');
      const userName = await AsyncStorage.getItem('user_name');
      
      console.log('Stored user data:', { userId, userEmail, userName });

      if (!userId) {
        console.log('No user found in storage, redirecting to login');
        router.replace('/(auth)/login');
        return;
      }

      // Fetch profile data from database
      await fetchProfile(userId);
      
    } catch (error) {
      console.error('Error checking user:', error);
      Alert.alert('Session Error', 'Please login again');
      router.replace('/(auth)/login');
    }
  };

  async function fetchProfile(userId: string) {
    try {
      console.log('Fetching profile for user ID:', userId);
      
      // Fetch profile data from profiles table
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (profileError) {
        console.error('Error fetching profile:', profileError);
        // If profile doesn't exist, create a basic one from stored data
        const userEmail = await AsyncStorage.getItem('user_email');
        const userName = await AsyncStorage.getItem('user_name');
        const phoneNumber = await AsyncStorage.getItem('user_phone');
        
        const basicProfile = {
          id: userId,
          full_name: userName || 'User',
          email: userEmail || '',
          phone_number: phoneNumber || '',
          role: 'customer',
          is_verified: false,
          data_privacy_consent: false,
          created_at: new Date().toISOString()
        };
        
        console.log('Using basic profile from storage:', basicProfile);
        setProfile(basicProfile);
      } else if (profileData) {
        console.log('Profile data from database:', profileData);
        setProfile(profileData);

        // If user is a driver, fetch driver details
        if (profileData?.role === 'driver') {
          const { data: driverData, error: driverError } = await supabase
            .from('driver_details')
            .select('*')
            .eq('id', userId)
            .single();

          if (driverError) {
            console.log('Driver details error:', driverError.message);
            setDriverDetails(null);
          } else {
            console.log('Driver details:', driverData);
            setDriverDetails(driverData);
          }
        }

        // Get user stats from bookings table
        const { data: bookings, error: bookingsError } = await supabase
          .from('bookings')
          .select('booking_type, created_at, status')
          .eq('customer_id', userId);

        if (bookingsError) {
          console.error('Error fetching bookings:', bookingsError);
        } else {
          console.log('User bookings:', bookings);
          const completedBookings = bookings?.filter(b => b.status === 'completed') || [];
          const totalRides = completedBookings.filter(b => b.booking_type === 'standard').length;
          const totalTours = completedBookings.filter(b => b.booking_type === 'tour').length;
          
          const memberSince = profileData?.created_at 
            ? new Date(profileData.created_at).toLocaleDateString('en-PH', { 
                month: 'long', 
                year: 'numeric' 
              })
            : 'Recently';

          console.log('User stats:', { totalRides, totalTours, memberSince });
          setUserStats({ totalRides, totalTours, memberSince });
        }
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
      Alert.alert('Error', 'Failed to load profile data');
    }
  }

  const handleLogout = async () => {
    Alert.alert(
      "Logout",
      "Are you sure you want to logout?",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Logout", 
          style: "destructive",
          onPress: async () => {
            // Clear stored user data
            await AsyncStorage.multiRemove([
              'user_id',
              'user_email',
              'user_name',
              'user_phone'
            ]);
            router.replace('/(auth)/login');
          }
        }
      ]
    );
  };

  const MenuItem = ({ 
    icon, 
    title, 
    subtitle, 
    showBorder = true, 
    onPress,
    color = oceanBlue 
  }: any) => (
    <TouchableOpacity 
      style={[styles.menuItem, showBorder && styles.borderBottom]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <RNView style={[styles.iconContainer, { backgroundColor: `${color}15` }]}>
        <FontAwesome name={icon} size={20} color={color} />
      </RNView>
      <RNView style={styles.menuTextContainer}>
        <Text style={styles.menuTitle}>{title}</Text>
        {subtitle && <Text style={styles.menuSubtitle}>{subtitle}</Text>}
      </RNView>
      <Ionicons name="chevron-forward" size={22} color="#CBD5E1" />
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
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={24} color={white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>My Profile</Text>
          <Text style={styles.headerSubtitle}>Manage your account and settings</Text>
        </View>

        {/* Main Content */}
        <RNView style={styles.mainContent}>
          {/* Profile Header Card */}
          <RNView style={styles.profileCard}>
            <RNView style={styles.profileHeader}>
              <RNView style={styles.imageWrapper}>
                <Image 
                  source={{ 
                    uri: profile?.profile_photo_url || 
                    'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&auto=format&fit=crop' 
                  }} 
                  style={styles.profileImage} 
                />
                <TouchableOpacity style={styles.editImageBtn}>
                  <FontAwesome name="camera" size={14} color={white} />
                </TouchableOpacity>
              </RNView>
              
              <RNView style={styles.profileInfo}>
                <Text style={styles.userName}>{profile?.full_name || 'Loading...'}</Text>
                <Text style={styles.userEmail}>{profile?.email || profile?.phone_number || 'No contact info'}</Text>
                
                <RNView style={styles.badgeRow}>
                  <RNView style={[
                    styles.statusBadge, 
                    { backgroundColor: profile?.is_verified ? `${lushGreen}15` : `${sunshineYellow}15` }
                  ]}>
                    <FontAwesome 
                      name={profile?.is_verified ? "check-circle" : "clock-o"} 
                      size={12} 
                      color={profile?.is_verified ? lushGreen : sunshineYellow} 
                    />
                    <Text style={[
                      styles.statusText,
                      { color: profile?.is_verified ? lushGreen : sunshineYellow }
                    ]}>
                      {profile?.is_verified ? 'Verified' : 'Pending Verification'}
                    </Text>
                  </RNView>
                  
                  <RNView style={[
                    styles.roleBadge,
                    { backgroundColor: profile?.role === 'driver' ? `${oceanBlue}15` : `${tropicalTeal}15` }
                  ]}>
                    <FontAwesome 
                      name={profile?.role === 'driver' ? "car" : "user"} 
                      size={12} 
                      color={profile?.role === 'driver' ? oceanBlue : tropicalTeal} 
                    />
                    <Text style={[
                      styles.roleText,
                      { color: profile?.role === 'driver' ? oceanBlue : tropicalTeal }
                    ]}>
                      {profile?.role === 'driver' ? 'Driver' : 
                       profile?.role === 'admin' ? 'Admin' : 'Traveler'}
                    </Text>
                  </RNView>
                </RNView>
              </RNView>
            </RNView>

            {/* Stats Row - Fixed with proper spacing */}
            <RNView style={styles.statsRow}>
              <RNView style={styles.statItem}>
                <Text style={styles.statNumber}>{userStats.totalRides}</Text>
                <Text style={styles.statLabel}>Completed Rides</Text>
              </RNView>
              
              <RNView style={styles.statDivider} />
              
              <RNView style={styles.statItem}>
                <Text style={styles.statNumber}>{userStats.totalTours}</Text>
                <Text style={styles.statLabel}>Tours Booked</Text>
              </RNView>
              
              <RNView style={styles.statDivider} />
              
              <RNView style={styles.statItem}>
                <RNView style={styles.memberSinceContainer}>
                  
                  <Text style={styles.memberSinceText}>
                    Since {userStats.memberSince}
                  </Text>
                </RNView>
              </RNView>
            </RNView>
          </RNView>

          {/* Account Section */}
          <RNView style={styles.section}>
            <Text style={styles.sectionLabel}>Account</Text>
            <MenuItem 
              icon="user"
              title="Personal Information"
              subtitle={`${profile?.full_name || 'Name'}, ${profile?.phone_number || 'Phone'}`}
              onPress={() => console.log('Edit profile')}
            />
            <MenuItem 
              icon="lock"
              title="Security"
              subtitle="Change password and 2FA settings"
              onPress={() => console.log('Security settings')}
            />
            <MenuItem 
              icon="shield"
              title="Privacy & Data"
              subtitle={`Data consent: ${profile?.data_privacy_consent ? 'Granted' : 'Not granted'}`}
              onPress={() => console.log('Privacy settings')}
              showBorder={false}
            />
          </RNView>

          {/* Driver Details Section (only for drivers) */}
          {profile?.role === 'driver' && driverDetails && (
            <RNView style={styles.section}>
              <Text style={styles.sectionLabel}>Driver Information</Text>
              <MenuItem 
                icon="id-card"
                title="License & Documents"
                subtitle={`License: ${driverDetails?.license_number || 'Not set'}`}
                onPress={() => console.log('Driver documents')}
                color={lushGreen}
              />
              <MenuItem 
                icon="car"
                title="Vehicle Details"
                subtitle={`${driverDetails?.vehicle_type || 'Vehicle'} - ${driverDetails?.plate_number || 'Plate no.'}`}
                onPress={() => console.log('Vehicle details')}
                color={lushGreen}
              />
              <MenuItem 
                icon="map-marker"
                title="Service Area"
                subtitle={`TODA: ${driverDetails?.current_toda || 'Not assigned'}`}
                onPress={() => console.log('Service areas')}
                color={lushGreen}
                showBorder={false}
              />
            </RNView>
          )}

          {/* Services Section */}
          <RNView style={styles.section}>
            <Text style={styles.sectionLabel}>Services</Text>
            <MenuItem 
              icon="history"
              title="Booking History"
              subtitle="View all your rides and tours"
              onPress={() => router.push('/history')}
            />
            <MenuItem 
              icon="credit-card"
              title="Wallet & Payments"
              subtitle="Manage balance and payment methods"
              onPress={() => router.push('/wallet')}
              color={tropicalTeal}
            />
            <MenuItem 
              icon="star"
              title="Ratings & Reviews"
              subtitle="See your ratings and feedback"
              onPress={() => console.log('Ratings')}
              color={sunshineYellow}
              showBorder={false}
            />
          </RNView>

          {/* Support Section */}
          <RNView style={styles.section}>
            <Text style={styles.sectionLabel}>Support</Text>
            <MenuItem 
              icon="question-circle"
              title="Help Center"
              subtitle="FAQs and guides"
              onPress={() => console.log('Help center')}
            />
            <MenuItem 
              icon="headphones"
              title="Contact Support"
              subtitle="24/7 customer service"
              onPress={() => console.log('Contact support')}
            />
            <MenuItem 
              icon="info-circle"
              title="About TripGabay"
              subtitle="Learn more about our service"
              onPress={() => console.log('About')}
              showBorder={false}
            />
          </RNView>

          {/* Legal Section */}
          <RNView style={styles.section}>
            <Text style={styles.sectionLabel}>Legal</Text>
            <MenuItem 
              icon="file-text"
              title="Terms of Service"
              subtitle="Our terms and conditions"
              onPress={() => console.log('Terms')}
            />
            <MenuItem 
              icon="shield"
              title="Privacy Policy"
              subtitle="How we protect your data"
              onPress={() => console.log('Privacy policy')}
              showBorder={false}
            />
          </RNView>

          {/* Logout Button */}
          <TouchableOpacity 
            style={styles.logoutButton}
            onPress={handleLogout}
            activeOpacity={0.8}
          >
            <RNView style={styles.logoutIcon}>
              <FontAwesome name="sign-out" size={20} color="#EF4444" />
            </RNView>
            <Text style={styles.logoutText}>Logout Account</Text>
          </TouchableOpacity>

          {/* App Version */}
          <RNView style={styles.versionContainer}>
            <Text style={styles.versionText}>TripGabay v1.0.0</Text>
            <Text style={styles.copyrightText}>© 2024 TripGabay. All rights reserved.</Text>
          </RNView>

          <RNView style={styles.spacer} />
        </RNView>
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
  header: {
    paddingTop: 80,
    paddingHorizontal: 24,
    paddingBottom: 30,
    backgroundColor: 'transparent',
    alignItems: 'center',
  },
  backButton: {
    position: 'absolute',
    top: 80,
    left: 24,
    zIndex: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 12,
    padding: 8,
  },
  headerTitle: {
    fontSize: 36,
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
  },
  mainContent: {
    backgroundColor: white,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    paddingTop: 30,
    paddingBottom: 20,
    minHeight: 800,
  },
  profileCard: {
    backgroundColor: lightGray,
    marginHorizontal: 20,
    marginBottom: 25,
    padding: 25,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: deepNavy,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    backgroundColor: 'transparent',
  },
  imageWrapper: {
    position: 'relative',
    marginRight: 20,
  },
  profileImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 4,
    borderColor: white,
    backgroundColor: '#E2E8F0', // This gives the gray background fallback
  },
  editImageBtn: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: oceanBlue,
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: white,
    shadowColor: oceanBlue,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  profileInfo: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  userName: {
    fontSize: 24,
    fontWeight: '800',
    color: deepNavy,
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 14,
    color: '#64748B',
    marginBottom: 12,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
    flexWrap: 'wrap',
    gap: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 6,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  roleText: {
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 6,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: white,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '800',
    color: deepNavy,
    textAlign: 'center',
  },
  statLabel: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 4,
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: '#E2E8F0',
  },
  memberSinceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  memberSinceText: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '600',
    marginLeft: 6,
    textAlign: 'center',
  },
  section: {
    marginBottom: 25,
    backgroundColor: 'transparent',
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginLeft: 20,
    marginBottom: 12,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    backgroundColor: 'transparent',
  },
  borderBottom: {
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  menuTextContainer: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: deepNavy,
    marginBottom: 2,
  },
  menuSubtitle: {
    fontSize: 13,
    color: '#94A3B8',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    marginHorizontal: 20,
    padding: 18,
    borderRadius: 16,
    marginTop: 10,
    marginBottom: 25,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  logoutIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  logoutText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#EF4444',
  },
  versionContainer: {
    alignItems: 'center',
    marginTop: 10,
    backgroundColor: 'transparent',
  },
  versionText: {
    fontSize: 12,
    color: '#94A3B8',
    marginBottom: 4,
  },
  copyrightText: {
    fontSize: 11,
    color: '#CBD5E1',
  },
  spacer: {
    height: 40,
    backgroundColor: 'transparent',
  },
});