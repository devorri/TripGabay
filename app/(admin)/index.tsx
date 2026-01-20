import React, { useEffect, useState } from 'react';
import { StyleSheet, ScrollView, Dimensions, TouchableOpacity } from 'react-native';
import { Text, View } from '@/components/Themed';
import { supabase } from '@/lib/supabase';
import { FontAwesome } from '@expo/vector-icons';

const brandBlue = '#1D63B4';
const brandGold = '#EBC351';
const { width } = Dimensions.get('window');

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    totalEarnings: 0,
    activeTrips: 0,
    onlineDrivers: 0,
    pendingApprovals: 0
  });

  useEffect(() => {
    fetchLiveStats();
  }, []);

  async function fetchLiveStats() {
    // 1. Fetch Online Drivers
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

    // 3. Fetch Total Revenue from Transactions
    const { data: tx } = await supabase
      .from('transactions')
      .select('amount');
    
    const total = tx?.reduce((sum, item) => sum + item.amount, 0) || 0;

    setStats({
      totalEarnings: total,
      activeTrips: 12, // Placeholder for live bookings
      onlineDrivers: drivers || 0,
      pendingApprovals: pending || 0
    });
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* TOTAL REVENUE SECTION */}
      <View style={styles.heroCard}>
        <Text style={styles.heroLabel}>Total Revenue Collected</Text>
        <Text style={styles.heroAmount}>₱ {stats.totalEarnings.toLocaleString()}</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>+15% from last week</Text>
        </View>
      </View>

      {/* QUICK STATS GRID */}
      <View style={styles.grid}>
        <View style={styles.statBox}>
          <FontAwesome name="motorcycle" size={20} color={brandBlue} />
          <Text style={styles.statValue}>{stats.onlineDrivers}</Text>
          <Text style={styles.statLabel}>Drivers Online</Text>
        </View>

        <TouchableOpacity style={styles.statBox}>
          <FontAwesome name="hourglass-2" size={20} color={brandGold} />
          <Text style={styles.statValue}>{stats.pendingApprovals}</Text>
          <Text style={styles.statLabel}>Pending</Text>
        </TouchableOpacity>
      </View>

      {/* TOP PERFORMING TODA LIST */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>TODA Performance</Text>
        
        <View style={styles.todaRow}>
          <Text style={styles.todaName}>1. BUSTOS CENTRAL</Text>
          <Text style={styles.todaStat}>₱12,450</Text>
        </View>
        <View style={styles.todaRow}>
          <Text style={styles.todaName}>2. TIBAGAN TODA</Text>
          <Text style={styles.todaStat}>₱8,200</Text>
        </View>
        <View style={styles.todaRow}>
          <Text style={styles.todaName}>3. BONI TODA</Text>
          <Text style={styles.todaStat}>₱5,100</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.reportBtn}>
        <Text style={styles.reportBtnText}>Download Monthly Report</Text>
      </TouchableOpacity>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  heroCard: {
    margin: 20,
    padding: 30,
    backgroundColor: brandBlue,
    borderRadius: 20,
    alignItems: 'center',
    elevation: 5,
  },
  heroLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 14, fontWeight: '600' },
  heroAmount: { color: '#FFFFFF', fontSize: 32, fontWeight: '800', marginVertical: 10 },
  badge: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20 },
  badgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: 'bold' },
  grid: { flexDirection: 'row', paddingHorizontal: 15, marginBottom: 20 },
  statBox: {
    flex: 1,
    backgroundColor: '#FAFAFA',
    marginHorizontal: 5,
    padding: 20,
    borderRadius: 15,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  statValue: { fontSize: 20, fontWeight: '800', color: brandBlue, marginVertical: 5 },
  statLabel: { fontSize: 12, color: '#999', fontWeight: '600' },
  section: { paddingHorizontal: 20, marginTop: 10 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: brandBlue, marginBottom: 15 },
  todaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F2',
  },
  todaName: { fontWeight: '700', color: '#333' },
  todaStat: { fontWeight: '800', color: brandBlue },
  reportBtn: {
    margin: 20,
    padding: 18,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: brandBlue,
    alignItems: 'center',
  },
  reportBtnText: { color: brandBlue, fontWeight: '800', fontSize: 16 }
});