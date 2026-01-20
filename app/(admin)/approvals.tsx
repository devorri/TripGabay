import React, { useEffect, useState } from 'react';
import { 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Alert, 
  RefreshControl,
  Dimensions,
  ActivityIndicator
} from 'react-native';
import { Text, View } from '@/components/Themed';
import { supabase } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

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
const errorRed = '#EF4444';

const { width } = Dimensions.get('window');

export default function ApprovalsScreen() {
  const [pendingDrivers, setPendingDrivers] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPendingDrivers();
  }, []);

  async function fetchPendingDrivers() {
    setRefreshing(true);
    setLoading(true);
    try {
      // Fetch drivers who are NOT yet verified with their driver details
      const { data, error } = await supabase
        .from('profiles')
        .select(`
          id, 
          full_name, 
          phone_number,
          email,
          is_verified,
          created_at,
          driver_details!inner (
            license_number,
            vehicle_type,
            plate_number,
            current_toda,
            license_photo_url,
            nbi_clearance_url
          )
        `)
        .eq('role', 'driver')
        .eq('is_verified', false)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching pending drivers:', error);
        Alert.alert('Error', 'Failed to load pending drivers');
      } else {
        setPendingDrivers(data || []);
      }
    } catch (error) {
      console.error('Error:', error);
      Alert.alert('Error', 'Something went wrong');
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }

  async function approveDriver(driverId: string, name: string) {
    Alert.alert(
      "Approve Driver",
      `Are you sure you want to verify ${name} as a driver?`,
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Approve", 
          style: 'default',
          onPress: async () => {
            try {
              const { error } = await supabase
                .from('profiles')
                .update({ is_verified: true })
                .eq('id', driverId);

              if (error) {
                Alert.alert("Error", "Failed to approve driver");
              } else {
                Alert.alert("Success", `${name} has been verified as a driver.`, [
                  { text: "OK", onPress: () => fetchPendingDrivers() }
                ]);
              }
            } catch (error) {
              Alert.alert("Error", "Something went wrong");
            }
          } 
        }
      ]
    );
  }

  async function rejectDriver(driverId: string, name: string) {
    Alert.alert(
      "Reject Driver",
      `Are you sure you want to reject ${name}'s application?`,
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Reject", 
          style: 'destructive',
          onPress: async () => {
            try {
              // Delete driver details and update profile role back to customer
              const { error: driverDetailsError } = await supabase
                .from('driver_details')
                .delete()
                .eq('id', driverId);

              const { error: profileError } = await supabase
                .from('profiles')
                .update({ role: 'customer' })
                .eq('id', driverId);

              if (!driverDetailsError && !profileError) {
                Alert.alert("Rejected", `${name}'s driver application has been rejected.`, [
                  { text: "OK", onPress: () => fetchPendingDrivers() }
                ]);
              } else {
                Alert.alert("Error", "Failed to reject driver");
              }
            } catch (error) {
              Alert.alert("Error", "Something went wrong");
            }
          } 
        }
      ]
    );
  }

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    fetchPendingDrivers().then(() => setRefreshing(false));
  }, []);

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
        {/* Header Section */}
        <View style={styles.headerSection}>
          {/* Decorative Admin Icons */}
          <View style={styles.decorativeIcons}>
            <Ionicons name="shield-checkmark-outline" size={40} color="rgba(255, 255, 255, 0.15)" style={styles.icon1} />
            <Ionicons name="document-text-outline" size={36} color="rgba(255, 255, 255, 0.12)" style={styles.icon2} />
          
            <Ionicons name="clipboard-outline" size={38} color="rgba(255, 255, 255, 0.12)" style={styles.icon4} />
            <Ionicons name="car-sport-outline" size={34} color="rgba(255, 255, 255, 0.15)" style={styles.icon5} />
            <Ionicons name="thumbs-up-outline" size={30} color="rgba(255, 255, 255, 0.12)" style={styles.icon6} />
          </View>
          
          <View style={styles.headerTextContainer}>
            <Text style={styles.greeting}>Driver Approvals 👮‍♂️</Text>
            <Text style={styles.subtitle}>
              Review and verify driver applications
            </Text>
          </View>

          {/* Stats Card */}
          <View style={styles.statsCard}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{pendingDrivers.length}</Text>
              <Text style={styles.statLabel}>Pending</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Ionicons name="time-outline" size={24} color={sunshineYellow} />
              <Text style={styles.statLabel}>Awaiting Review</Text>
            </View>
          </View>
        </View>

        {/* Main Content Card */}
        <View style={styles.mainContent}>
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={oceanBlue} />
              <Text style={styles.loadingText}>Loading driver applications...</Text>
            </View>
          ) : pendingDrivers.length > 0 ? (
            <>
              {pendingDrivers.map((driver) => (
                <View key={driver.id} style={styles.driverCard}>
                  <View style={styles.driverHeader}>
                    <View style={styles.avatarContainer}>
                      <Ionicons name="person-circle-outline" size={40} color={oceanBlue} />
                    </View>
                    <View style={styles.driverBasicInfo}>
                      <Text style={styles.driverName}>{driver.full_name}</Text>
                      <Text style={styles.driverContact}>
                        {driver.phone_number || driver.email || 'No contact info'}
                      </Text>
                      <View style={styles.todaBadge}>
                        <Ionicons name="location-outline" size={12} color={white} />
                        <Text style={styles.todaText}>
                          {driver.driver_details?.current_toda || 'No TODA'}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.statusBadge}>
                      <Text style={styles.statusText}>PENDING</Text>
                    </View>
                  </View>

                  <View style={styles.divider} />

                  <View style={styles.driverDetails}>
                    <View style={styles.detailRow}>
                      <View style={styles.detailItem}>
                        <Ionicons name="id-card-outline" size={16} color={deepNavy} />
                        <Text style={styles.detailLabel}>License:</Text>
                        <Text style={styles.detailValue} numberOfLines={1}>
                          {driver.driver_details?.license_number || 'N/A'}
                        </Text>
                      </View>
                      <View style={styles.detailItem}>
                        <Ionicons name="car-outline" size={16} color={deepNavy} />
                        <Text style={styles.detailLabel}>Vehicle:</Text>
                        <Text style={styles.detailValue} numberOfLines={1}>
                          {driver.driver_details?.vehicle_type || 'TRICYCLE'}
                        </Text>
                      </View>
                    </View>
                    
                    <View style={styles.detailRow}>
                      <View style={styles.detailItem}>
                        <Ionicons name="keypad-outline" size={16} color={deepNavy} />
                        <Text style={styles.detailLabel}>Plate:</Text>
                        <Text style={styles.detailValue} numberOfLines={1}>
                          {driver.driver_details?.plate_number || 'N/A'}
                        </Text>
                      </View>
                      <View style={styles.detailItem}>
                        <Ionicons name="calendar-outline" size={16} color={deepNavy} />
                        <Text style={styles.detailLabel}>Applied:</Text>
                        <Text style={styles.detailValue} numberOfLines={1}>
                          {driver.created_at ? new Date(driver.created_at).toLocaleDateString() : 'N/A'}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.divider} />

                  <View style={styles.actionButtons}>
                    <TouchableOpacity 
                      style={[styles.actionButton, styles.rejectButton]}
                      onPress={() => rejectDriver(driver.id, driver.full_name)}
                    >
                      <LinearGradient
                        colors={['#FEE2E2', '#FECACA']}
                        style={styles.actionButtonGradient}
                      >
                        <Ionicons name="close-circle" size={18} color={errorRed} />
                        <Text style={[styles.actionButtonText, { color: errorRed }]}>Reject</Text>
                      </LinearGradient>
                    </TouchableOpacity>
                    
                    <TouchableOpacity 
                      style={[styles.actionButton, styles.approveButton]}
                      onPress={() => approveDriver(driver.id, driver.full_name)}
                    >
                      <LinearGradient
                        colors={[lushGreen, '#00C853']}
                        style={styles.actionButtonGradient}
                      >
                        <Ionicons name="checkmark-circle" size={18} color={white} />
                        <Text style={[styles.actionButtonText, { color: white }]}>Approve</Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </>
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="checkmark-done-circle" size={70} color={lightGray} />
              <Text style={styles.emptyTitle}>All Clear! 🎉</Text>
              <Text style={styles.emptySubtitle}>
                No pending driver applications at the moment.
              </Text>
              <TouchableOpacity 
                style={styles.refreshBtn}
                onPress={fetchPendingDrivers}
              >
                <Ionicons name="refresh" size={18} color={oceanBlue} />
                <Text style={styles.refreshText}>Refresh</Text>
              </TouchableOpacity>
            </View>
          )}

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
    marginBottom: 30,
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
  statsCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 20,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  statItem: {
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  statNumber: {
    fontSize: 36,
    fontWeight: '800',
    color: white,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '600',
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  mainContent: {
    backgroundColor: white,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    paddingTop: 30,
    paddingBottom: 20,
    minHeight: 600,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    backgroundColor: 'transparent',
  },
  loadingText: {
    fontSize: 16,
    color: deepNavy,
    marginTop: 16,
    fontWeight: '600',
  },
  driverCard: {
    backgroundColor: lightGray,
    marginHorizontal: 20,
    marginBottom: 20,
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
  driverHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    backgroundColor: 'transparent',
  },
  avatarContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(26, 115, 232, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  driverBasicInfo: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  driverName: {
    fontSize: 20,
    fontWeight: '700',
    color: deepNavy,
    marginBottom: 4,
  },
  driverContact: {
    fontSize: 14,
    color: '#64748B',
    marginBottom: 8,
  },
  todaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: oceanBlue,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  todaText: {
    color: white,
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  statusBadge: {
    backgroundColor: sunshineYellow,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusText: {
    color: deepNavy,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  divider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 16,
  },
  driverDetails: {
    marginBottom: 16,
    backgroundColor: 'transparent',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
    backgroundColor: 'transparent',
  },
  detailItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 4,
    backgroundColor: 'transparent',
  },
  detailLabel: {
    fontSize: 14,
    color: deepNavy,
    fontWeight: '600',
    marginLeft: 8,
    marginRight: 4,
  },
  detailValue: {
    fontSize: 14,
    color: '#64748B',
    flex: 1,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: 'transparent',
  },
  actionButton: {
    flex: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  rejectButton: {
    borderWidth: 2,
    borderColor: '#FECACA',
  },
  approveButton: {
    overflow: 'hidden',
  },
  actionButtonGradient: {
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonText: {
    fontSize: 15,
    fontWeight: '700',
    marginLeft: 8,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 40,
    backgroundColor: 'transparent',
  },
  emptyTitle: {
    fontSize: 28,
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
    backgroundColor: lightGray,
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