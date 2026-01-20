import React, { useEffect, useState } from 'react';
import { 
  StyleSheet, 
  ScrollView, 
  Dimensions, 
  TouchableOpacity, 
  RefreshControl 
} from 'react-native';
import { Text, View } from '@/components/Themed';
import { supabase } from '@/lib/supabase';
import { FontAwesome, Ionicons } from '@expo/vector-icons';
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

const { width } = Dimensions.get('window');

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    totalEarnings: 0,
    activeTrips: 0,
    onlineDrivers: 0,
    pendingApprovals: 0
  });
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();

  useEffect(() => {
    fetchLiveStats();
  }, []);

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    fetchLiveStats().then(() => setRefreshing(false));
  }, []);

  async function fetchLiveStats() {
    try {
      // 1. Fetch Online Drivers (available drivers)
      const { count: drivers } = await supabase
        .from('driver_details')
        .select('*', { count: 'exact', head: true })
        .eq('is_available', true);

      // 2. Fetch Pending Approvals
      const { count: pending } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('role', 'driver')
        .eq('is_verified', false);

      // 3. Fetch Active Trips (ongoing bookings)
      const { count: activeTrips } = await supabase
        .from('bookings')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'ongoing');

      // 4. Fetch Total Revenue from Transactions
      const { data: tx } = await supabase
        .from('transactions')
        .select('amount');
      
      const total = tx?.reduce((sum, item) => sum + (item.amount || 0), 0) || 0;

      setStats({
        totalEarnings: total,
        activeTrips: activeTrips || 0,
        onlineDrivers: drivers || 0,
        pendingApprovals: pending || 0
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  }

  const QuickStatCard = ({ 
    icon, 
    value, 
    label, 
    color = oceanBlue,
    onPress 
  }: any) => (
    <TouchableOpacity 
      style={styles.quickStatCard}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <LinearGradient
        colors={[`${color}15`, `${color}08`]}
        style={styles.quickStatGradient}
      >
        <View style={[styles.iconContainer, { backgroundColor: `${color}20` }]}>
          <Ionicons name={icon} size={24} color={color} />
        </View>
        <Text style={styles.quickStatValue}>{value}</Text>
        <Text style={styles.quickStatLabel}>{label}</Text>
      </LinearGradient>
    </TouchableOpacity>
  );

  const TODACard = ({ rank, name, revenue, growth }: any) => (
    <View style={styles.todaCard}>
      <View style={styles.todaRank}>
        <Text style={styles.rankText}>#{rank}</Text>
      </View>
      <View style={styles.todaInfo}>
        <Text style={styles.todaName}>{name}</Text>
        <Text style={styles.todaRevenue}>₱{revenue.toLocaleString()}</Text>
      </View>
      <View style={styles.todaGrowth}>
        <Ionicons name={growth >= 0 ? "trending-up" : "trending-down"} size={16} 
          color={growth >= 0 ? lushGreen : '#EF4444'} />
        <Text style={[styles.growthText, { color: growth >= 0 ? lushGreen : '#EF4444' }]}>
          {growth >= 0 ? '+' : ''}{growth}%
        </Text>
      </View>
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
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Header Section */}
        <View style={styles.headerSection}>
          {/* Decorative Admin Icons */}
          <View style={styles.decorativeIcons}>
            <Ionicons name="analytics-outline" size={40} color="rgba(255, 255, 255, 0.15)" style={styles.icon1} />
            <Ionicons name="bar-chart-outline" size={36} color="rgba(255, 255, 255, 0.12)" style={styles.icon2} />
            <Ionicons name="stats-chart-outline" size={32} color="rgba(255, 255, 255, 0.15)" style={styles.icon3} />
            <Ionicons name="cash-outline" size={38} color="rgba(255, 255, 255, 0.12)" style={styles.icon4} />
            <Ionicons name="shield-checkmark-outline" size={34} color="rgba(255, 255, 255, 0.15)" style={styles.icon5} />
            <Ionicons name="rocket-outline" size={30} color="rgba(255, 255, 255, 0.12)" style={styles.icon6} />
          </View>
          
          <View style={styles.headerTextContainer}>
            <Text style={styles.greeting}>Admin Dashboard 📊</Text>
            <Text style={styles.subtitle}>
              Monitor and manage TripGabay operations
            </Text>
          </View>
        </View>

        {/* Main Content */}
        <View style={styles.mainContent}>
          {/* Total Revenue Hero Card */}
          <TouchableOpacity 
            style={styles.heroCard}
            activeOpacity={0.9}
            onPress={() => router.push('/reports')}
          >
            <LinearGradient
              colors={[oceanDeep, oceanBlue]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.heroGradient}
            >
              <View style={styles.heroContent}>
                <View style={styles.heroIcon}>
                  <Ionicons name="cash-outline" size={40} color={white} />
                </View>
                <View style={styles.heroText}>
                  <Text style={styles.heroLabel}>Total Revenue</Text>
                  <Text style={styles.heroAmount}>₱{stats.totalEarnings.toLocaleString()}</Text>
                  <View style={styles.badge}>
                    <Ionicons name="trending-up" size={12} color={white} />
                    <Text style={styles.badgeText}>+15% from last week</Text>
                  </View>
                </View>
              </View>
            </LinearGradient>
          </TouchableOpacity>

          {/* Quick Stats Grid */}
          <View style={styles.quickStatsSection}>
            <Text style={styles.sectionTitle}>Quick Overview</Text>
            <View style={styles.quickStatsGrid}>
              <QuickStatCard 
                icon="car-sport-outline"
                value={stats.onlineDrivers}
                label="Online Drivers"
                color={tropicalTeal}
                onPress={() => router.push('/drivers')}
              />
              <QuickStatCard 
                icon="hourglass-outline"
                value={stats.pendingApprovals}
                label="Pending Approvals"
                color={sunshineYellow}
                onPress={() => router.push('/approvals')}
              />
              <QuickStatCard 
                icon="navigate-outline"
                value={stats.activeTrips}
                label="Active Trips"
                color={lushGreen}
                onPress={() => router.push('/trips')}
              />
              <QuickStatCard 
                icon="person-outline"
                value="12"
                label="Total Users"
                color={oceanBlue}
                onPress={() => router.push('/users')}
              />
            </View>
          </View>

          {/* TODA Performance Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>TODA Performance</Text>
              <TouchableOpacity>
                <Text style={styles.viewAll}>View Details →</Text>
              </TouchableOpacity>
            </View>
            
            <View style={styles.todaList}>
              <TODACard 
                rank={1}
                name="BUSTOS CENTRAL"
                revenue={12450}
                growth={15}
              />
              <TODACard 
                rank={2}
                name="TIBAGAN TODA"
                revenue={8200}
                growth={8}
              />
              <TODACard 
                rank={3}
                name="BONI TODA"
                revenue={5100}
                growth={-2}
              />
            </View>
          </View>

          {/* Quick Actions */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Quick Actions</Text>
            <View style={styles.actionsGrid}>
              {[
                { icon: 'clipboard-outline', title: 'Reports', color: oceanBlue, onPress: () => router.push('/reports') },
                { icon: 'people-outline', title: 'Users', color: tropicalTeal, onPress: () => router.push('/users') },
                { icon: 'car-outline', title: 'Drivers', color: lushGreen, onPress: () => router.push('/drivers') },
                { icon: 'settings-outline', title: 'Settings', color: sunshineYellow, onPress: () => router.push('/settings') },
              ].map((action, index) => (
                <TouchableOpacity 
                  key={index} 
                  style={styles.quickAction}
                  activeOpacity={0.9}
                  onPress={action.onPress}
                >
                  
                  <Text style={styles.actionTitle}>{action.title}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Download Report Button */}
          <TouchableOpacity 
            style={styles.reportBtn}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={[tealLight, tropicalTeal]}
              style={styles.reportBtnGradient}
            >
              <Ionicons name="download-outline" size={20} color={white} />
              <Text style={styles.reportBtnText}>Download Monthly Report</Text>
              <Ionicons name="chevron-forward" size={20} color={white} />
            </LinearGradient>
          </TouchableOpacity>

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
    minHeight: 800,
  },
  heroCard: {
    marginHorizontal: 20,
    marginBottom: 25,
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: oceanDeep,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 15,
  },
  heroGradient: {
    padding: 25,
    borderRadius: 24,
  },
  heroContent: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  heroIcon: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 16,
    padding: 12,
    marginRight: 20,
  },
  heroText: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  heroLabel: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 4,
    fontWeight: '600',
  },
  heroAmount: {
    fontSize: 36,
    fontWeight: '800',
    color: white,
    marginBottom: 12,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  badgeText: {
    color: white,
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 6,
  },
  quickStatsSection: {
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
  quickStatsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    backgroundColor: 'transparent',
  },
  quickStatCard: {
    width: '48%',
    marginBottom: 12,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  quickStatGradient: {
    padding: 20,
    alignItems: 'center',
  },
  iconContainer: {
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  quickStatValue: {
    fontSize: 24,
    fontWeight: '800',
    color: deepNavy,
    marginBottom: 4,
  },
  quickStatLabel: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '600',
    textAlign: 'center',
  },
  section: {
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
  todaList: {
    backgroundColor: 'transparent',
  },
  todaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: lightGray,
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  todaRank: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: oceanBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  rankText: {
    color: white,
    fontSize: 16,
    fontWeight: '800',
  },
  todaInfo: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  todaName: {
    fontSize: 15,
    fontWeight: '700',
    color: deepNavy,
    marginBottom: 4,
  },
  todaRevenue: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  todaGrowth: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  growthText: {
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 4,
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
  reportBtn: {
    marginHorizontal: 20,
    marginBottom: 25,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: tropicalTeal,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 10,
  },
  reportBtnGradient: {
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reportBtnText: {
    color: white,
    fontSize: 16,
    fontWeight: '700',
    marginHorizontal: 12,
  },
  spacer: {
    height: 40,
    backgroundColor: 'transparent',
  },
});