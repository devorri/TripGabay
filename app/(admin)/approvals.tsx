import React, { useEffect, useState } from 'react';
import { StyleSheet, FlatList, TouchableOpacity, Alert } from 'react-native';
import { Text, View } from '@/components/Themed';
import { supabase } from '@/lib/supabase';
import { FontAwesome } from '@expo/vector-icons';

const brandBlue = '#1D63B4';
const brandGold = '#EBC351';

export default function ApprovalsScreen() {
  const [pendingDrivers, setPendingDrivers] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchPendingDrivers();
  }, []);

  async function fetchPendingDrivers() {
    setRefreshing(true);
    // Fetch drivers who are NOT yet verified
    const { data, error } = await supabase
      .from('profiles')
      .select(`
        id, 
        full_name, 
        is_verified,
        driver_details (current_toda, body_number)
      `)
      .eq('role', 'driver')
      .eq('is_verified', false);

    if (data) setPendingDrivers(data);
    setRefreshing(false);
  }

  async function approveDriver(driverId: string, name: string) {
    Alert.alert(
      "Approve Driver",
      `Are you sure you want to verify ${name}?`,
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Approve", 
          onPress: async () => {
            const { error } = await supabase
              .from('profiles')
              .update({ is_verified: true })
              .eq('id', driverId);

            if (!error) {
              Alert.alert("Success", "Driver has been verified.");
              fetchPendingDrivers();
            }
          } 
        }
      ]
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Pending Verifications</Text>
        <Text style={styles.subtitle}>{pendingDrivers.length} drivers waiting for approval</Text>
      </View>

      <FlatList
        data={pendingDrivers}
        keyExtractor={(item) => item.id}
        onRefresh={fetchPendingDrivers}
        refreshing={refreshing}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <FontAwesome name="check-circle" size={50} color="#E0E0E0" />
            <Text style={styles.emptyText}>All drivers are verified!</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.driverCard}>
            <View style={styles.driverInfo}>
              <Text style={styles.driverName}>{item.full_name}</Text>
              <Text style={styles.todaInfo}>
                {item.driver_details?.current_toda} | Body: #{item.driver_details?.body_number}
              </Text>
            </View>
            
            <TouchableOpacity 
              style={styles.approveBtn}
              onPress={() => approveDriver(item.id, item.full_name)}
            >
              <FontAwesome name="user-plus" size={16} color={brandBlue} />
              <Text style={styles.approveBtnText}>Approve</Text>
            </TouchableOpacity>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  header: { padding: 20, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#F2F2F2' },
  title: { fontSize: 22, fontWeight: '800', color: brandBlue },
  subtitle: { fontSize: 14, color: '#666', marginTop: 4 },
  list: { padding: 20 },
  driverCard: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#FFFFFF', 
    borderRadius: 12, 
    padding: 15, 
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#F0F0F0',
    // Subtle shadow
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 }
  },
  driverInfo: { flex: 1 },
  driverName: { fontSize: 16, fontWeight: '700', color: brandBlue },
  todaInfo: { fontSize: 13, color: '#999', marginTop: 2 },
  approveBtn: { 
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: brandGold, 
    paddingVertical: 8, 
    paddingHorizontal: 12, 
    borderRadius: 8 
  },
  approveBtnText: { color: brandBlue, fontWeight: 'bold', marginLeft: 6, fontSize: 12 },
  emptyState: { alignItems: 'center', marginTop: 100 },
  emptyText: { marginTop: 15, color: '#999', fontSize: 16 }
});