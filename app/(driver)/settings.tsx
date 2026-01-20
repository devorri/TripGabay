import React, { useEffect, useState } from 'react';
import { 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Alert, 
  Switch,
  RefreshControl,
  Dimensions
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

export default function DriverSettings() {
  const [driverData, setDriverData] = useState<any>(null);
  const [settings, setSettings] = useState({
    notifications: true,
    autoAccept: false,
    locationSharing: true,
    soundEffects: true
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

      // Fetch driver profile
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (driverDetails && profile) {
        setDriverData({ ...driverDetails, ...profile });
      }

    } catch (error) {
      console.error('Error fetching driver data:', error);
    } finally {
      setLoading(false);
    }
  }

  const handleLogout = async () => {
    Alert.alert(
      "Logout",
      "Are you sure you want to logout from your driver account?",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Logout", 
          style: "destructive",
          onPress: async () => {
            try {
              // Clear stored user data
              await AsyncStorage.multiRemove([
                'user_id',
                'user_email',
                'user_name',
                'user_phone',
                'user_role'
              ]);
              
              // Set driver as offline when logging out
              if (driverData) {
                await supabase
                  .from('driver_details')
                  .update({ 
                    is_available: false,
                    last_updated: new Date().toISOString()
                  })
                  .eq('id', driverData.id);
              }
              
              router.replace('/(auth)/login');
            } catch (error) {
              console.error('Logout error:', error);
              Alert.alert("Error", "Could not log out. Try again.");
            }
          }
        }
      ]
    );
  };

  const toggleSetting = (setting: keyof typeof settings) => {
    setSettings(prev => ({
      ...prev,
      [setting]: !prev[setting]
    }));
  };

  const SettingItem = ({ 
    icon, 
    title, 
    subtitle, 
    type = 'toggle',
    value,
    onToggle,
    onPress,
    color = oceanBlue
  }: any) => (
    <TouchableOpacity 
      style={styles.settingItem}
      onPress={type === 'toggle' ? undefined : onPress}
      activeOpacity={type === 'toggle' ? 1 : 0.7}
    >
      <View style={[styles.settingIcon, { backgroundColor: `${color}15` }]}>
        <Ionicons name={icon} size={22} color={color} />
      </View>
      <View style={styles.settingText}>
        <Text style={styles.settingTitle}>{title}</Text>
        {subtitle && <Text style={styles.settingSubtitle}>{subtitle}</Text>}
      </View>
      {type === 'toggle' ? (
        <Switch
          value={value}
          onValueChange={onToggle}
          trackColor={{ false: '#E2E8F0', true: color }}
          thumbColor={white}
        />
      ) : (
        <Ionicons name="chevron-forward" size={22} color="#CBD5E1" />
      )}
    </TouchableOpacity>
  );

  const AccountSection = ({ title, items }: any) => (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>{title}</Text>
      {items.map((item: any, index: number) => (
        <SettingItem key={index} {...item} />
      ))}
    </View>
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
          {/* Decorative Settings Icons */}
          <View style={styles.decorativeIcons}>
            <Ionicons name="settings" size={40} color="rgba(255, 255, 255, 0.15)" style={styles.icon1} />
            <Ionicons name="construct" size={36} color="rgba(255, 255, 255, 0.12)" style={styles.icon2} />
            <Ionicons name="options" size={32} color="rgba(255, 255, 255, 0.15)" style={styles.icon3} />
            <Ionicons name="cog" size={38} color="rgba(255, 255, 255, 0.12)" style={styles.icon4} />
            <Ionicons name="hammer" size={34} color="rgba(255, 255, 255, 0.15)" style={styles.icon5} />
            <Ionicons name="build" size={30} color="rgba(255, 255, 255, 0.12)" style={styles.icon6} />
          </View>
          
          <View style={styles.headerTextContainer}>
            <Text style={styles.greeting}>Driver Settings ⚙️</Text>
            <Text style={styles.subtitle}>
              Manage your driver account and preferences
            </Text>
          </View>

          {/* Driver Info Card */}
          {driverData && (
            <View style={styles.driverInfoCard}>
              <View style={styles.driverInfo}>
                <Ionicons name="person-circle" size={40} color={white} />
                <View style={styles.driverText}>
                  <Text style={styles.driverName}>{driverData.full_name || 'Driver'}</Text>
                  <Text style={styles.driverToda}>
                    {driverData.current_toda || 'No TODA'} • {driverData.plate_number || 'No Plate'}
                  </Text>
                </View>
              </View>
            </View>
          )}
        </View>

        {/* Main Content */}
        <View style={styles.mainContent}>
          {/* Account Settings */}
          <AccountSection 
            title="Account Settings"
            items={[
              {
                icon: 'person-outline',
                title: 'Profile Information',
                subtitle: 'Update your personal details',
                type: 'link',
                onPress: () => router.push('/settings'),
                color: oceanBlue
              },
              {
                icon: 'car-outline',
                title: 'Vehicle Details',
                subtitle: 'Update your vehicle information',
                type: 'link',
                onPress: () => console.log('Vehicle details'),
                color: tropicalTeal
              },
              {
                icon: 'document-outline',
                title: 'Documents',
                subtitle: 'Upload license and clearance',
                type: 'link',
                onPress: () => console.log('Documents'),
                color: sunshineYellow
              }
            ]}
          />

          {/* App Preferences */}
          <AccountSection 
            title="App Preferences"
            items={[
              {
                icon: 'notifications-outline',
                title: 'Push Notifications',
                subtitle: 'Get booking alerts and updates',
                type: 'toggle',
                value: settings.notifications,
                onToggle: () => toggleSetting('notifications'),
                color: lushGreen
              },
              {
                icon: 'flash-outline',
                title: 'Auto-Accept Rides',
                subtitle: 'Automatically accept nearby bookings',
                type: 'toggle',
                value: settings.autoAccept,
                onToggle: () => toggleSetting('autoAccept'),
                color: tropicalTeal
              },
              {
                icon: 'location-outline',
                title: 'Location Sharing',
                subtitle: 'Share your location with passengers',
                type: 'toggle',
                value: settings.locationSharing,
                onToggle: () => toggleSetting('locationSharing'),
                color: oceanBlue
              },
              {
                icon: 'volume-high-outline',
                title: 'Sound Effects',
                subtitle: 'Play sounds for new bookings',
                type: 'toggle',
                value: settings.soundEffects,
                onToggle: () => toggleSetting('soundEffects'),
                color: sunshineYellow
              }
            ]}
          />

          {/* Support & Legal */}
          <AccountSection 
            title="Support & Legal"
            items={[
              {
                icon: 'help-circle-outline',
                title: 'Help & Support',
                subtitle: 'Get help with driver features',
                type: 'link',
                onPress: () => console.log('Help'),
                color: oceanBlue
              },
              {
                icon: 'information-circle-outline',
                title: 'About TripGabay',
                subtitle: 'Learn about our driver program',
                type: 'link',
                onPress: () => console.log('About'),
                color: tropicalTeal
              },
              {
                icon: 'shield-checkmark-outline',
                title: 'Privacy Policy',
                subtitle: 'How we protect your data',
                type: 'link',
                onPress: () => console.log('Privacy'),
                color: lushGreen
              }
            ]}
          />

          {/* Logout Button */}
          <TouchableOpacity 
            style={styles.logoutButton}
            onPress={handleLogout}
            activeOpacity={0.8}
          >
            <View style={styles.logoutIcon}>
              <Ionicons name="log-out-outline" size={24} color="#EF4444" />
            </View>
            <View style={styles.logoutTextContainer}>
              <Text style={styles.logoutTitle}>Logout Account</Text>
              <Text style={styles.logoutSubtitle}>Sign out from your driver account</Text>
            </View>
          </TouchableOpacity>

          {/* App Version */}
          <View style={styles.versionContainer}>
            <Text style={styles.versionText}>TripGabay Driver v1.0.0</Text>
            <Text style={styles.copyrightText}>© 2024 TripGabay. For Drivers</Text>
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
  driverInfoCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  driverInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  driverText: {
    marginLeft: 16,
    backgroundColor: 'transparent',
  },
  driverName: {
    fontSize: 18,
    fontWeight: '700',
    color: white,
    marginBottom: 4,
  },
  driverToda: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  mainContent: {
    backgroundColor: white,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    paddingTop: 30,
    paddingBottom: 20,
    minHeight: 800,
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
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    backgroundColor: 'transparent',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  settingIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  settingText: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: deepNavy,
    marginBottom: 2,
  },
  settingSubtitle: {
    fontSize: 13,
    color: '#94A3B8',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    marginHorizontal: 20,
    padding: 20,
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
  logoutTextContainer: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  logoutTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#EF4444',
    marginBottom: 2,
  },
  logoutSubtitle: {
    fontSize: 13,
    color: '#FCA5A5',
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