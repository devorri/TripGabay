import React, { useState, useEffect } from 'react';
import { StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Text, View } from '@/components/Themed';
import { supabase } from '@/lib/supabase';
import * as Location from 'expo-location';
import { FontAwesome } from '@expo/vector-icons';

const brandBlue = '#1D63B4';
const brandGold = '#EBC351';

export default function DriverDashboard() {
  const [isOnline, setIsOnline] = useState(false);
  const [driverData, setDriverData] = useState<any>(null);

  useEffect(() => {
    fetchDriverStatus();
  }, []);

  async function fetchDriverStatus() {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data } = await supabase
        .from('driver_details')
        .select('*')
        .eq('id', user.id)
        .single();
      setDriverData(data);
      setIsOnline(data?.is_available || false);
    }
  }

  async function toggleDuty() {
    const newStatus = !isOnline;
    
    // If going online, we need location permissions
    if (newStatus) {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert("Permission Denied", "We need location to find you passengers.");
        return;
      }
    }

    const { error } = await supabase
      .from('driver_details')
      .update({ is_available: newStatus, last_updated: new Date() })
      .eq('id', driverData.id);

    if (!error) setIsOnline(newStatus);
  }

  return (
    <View style={styles.container}>
      <View style={styles.statusHeader}>
        <Text style={styles.todaLabel}>{driverData?.current_toda || 'Loading...'} TODA</Text>
        <Text style={[styles.statusIndicator, { color: isOnline ? '#2E7D32' : '#D32F2F' }]}>
          {isOnline ? '● ONLINE' : '● OFFLINE'}
        </Text>
      </View>

      <View style={styles.mainContent}>
        <TouchableOpacity 
          style={[styles.dutyBtn, { backgroundColor: isOnline ? brandGold : brandBlue }]} 
          onPress={toggleDuty}
        >
          <FontAwesome name="power-off" size={40} color={isOnline ? brandBlue : '#FFF'} />
          <Text style={[styles.dutyBtnText, { color: isOnline ? brandBlue : '#FFF' }]}>
            {isOnline ? 'GO OFFLINE' : 'GO ONLINE'}
          </Text>
        </TouchableOpacity>
        
        <Text style={styles.hintText}>
          {isOnline ? 'You are visible to passengers in Bustos.' : 'Switch online to start receiving bookings.'}
        </Text>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <Text style={styles.statVal}>0</Text>
          <Text style={styles.statLab}>Trips Today</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statVal}>₱0.00</Text>
          <Text style={styles.statLab}>Earnings</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  statusHeader: { padding: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  todaLabel: { fontSize: 18, fontWeight: '800', color: brandBlue },
  statusIndicator: { fontWeight: 'bold', fontSize: 12 },
  mainContent: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  dutyBtn: { 
    width: 200, 
    height: 200, 
    borderRadius: 100, 
    justifyContent: 'center', 
    alignItems: 'center',
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 10,
  },
  dutyBtnText: { marginTop: 15, fontSize: 18, fontWeight: '800' },
  hintText: { marginTop: 30, color: '#999', textAlign: 'center', paddingHorizontal: 40 },
  statsRow: { flexDirection: 'row', padding: 20, borderTopWidth: 1, borderTopColor: '#F2F2F2' },
  statBox: { flex: 1, alignItems: 'center' },
  statVal: { fontSize: 20, fontWeight: '800', color: brandBlue },
  statLab: { fontSize: 12, color: '#999', marginTop: 4 }
});