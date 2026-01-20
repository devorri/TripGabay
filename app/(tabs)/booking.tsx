import React, { useState, useEffect } from 'react';
import { StyleSheet, TouchableOpacity, ScrollView, TextInput, ActivityIndicator, Alert } from 'react-native';
import { Text, View } from '@/components/Themed';
import { supabase } from '@/lib/supabase';
import { FontAwesome } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

const brandBlue = '#1D63B4';
const brandRed = '#D32F2F'; // Interactive element color

export default function BookingScreen() {
  const [loading, setLoading] = useState(false);
  const [barangays, setBarangays] = useState<any[]>([]);
  const [selectedDest, setSelectedDest] = useState<any>(null);
  const [searchText, setSearchText] = useState('');
  const router = useRouter();

  useEffect(() => {
    fetchFares();
  }, []);

  async function fetchFares() {
    const { data } = await supabase
      .from('fare_matrix')
      .select('*')
      .order('barangay_name', { ascending: true });
    if (data) setBarangays(data);
  }

  const filteredBarangays = barangays.filter(b => 
    b.barangay_name.toLowerCase().includes(searchText.toLowerCase())
  );

  async function handleConfirmBooking() {
    if (!selectedDest) {
      Alert.alert("Selection Required", "Please select a destination Barangay.");
      return;
    }

    setLoading(true);
    
    // Logic to create a 'trip' in Supabase goes here
    // For now, we simulate success
    setTimeout(() => {
      setLoading(false);
      Alert.alert("Ride Requested", "Looking for nearby drivers in Bustos...");
      router.replace('/(tabs)/map');
    }, 1500);
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Book a Ride</Text>
        <Text style={styles.subtitle}>Select your destination in Bustos</Text>
      </View>

      {/* DESTINATION SELECTOR */}
      <View style={styles.inputSection}>
        <View style={styles.searchBar}>
          <FontAwesome name="search" size={16} color="#999" />
          <TextInput 
            style={styles.input}
            placeholder="Search Barangay..."
            value={searchText}
            onChangeText={(text) => {
              setSearchText(text);
              if (selectedDest) setSelectedDest(null);
            }}
          />
        </View>

        {searchText.length > 0 && !selectedDest && (
          <ScrollView style={styles.resultsList}>
            {filteredBarangays.map((item) => (
              <TouchableOpacity 
                key={item.id} 
                style={styles.resultItem}
                onPress={() => {
                  setSelectedDest(item);
                  setSearchText(item.barangay_name);
                }}
              >
                <Text style={styles.resultText}>{item.barangay_name}</Text>
                <Text style={styles.resultPrice}>₱{item.base_fare}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>

      {/* FARE DISPLAY CARD */}
      {selectedDest && (
        <View style={styles.fareCard}>
          <Text style={styles.fareLabel}>Estimated Fare to {selectedDest.barangay_name}</Text>
          <View style={styles.priceRow}>
            <Text style={styles.currency}>₱</Text>
            <Text style={styles.amount}>{selectedDest.base_fare}</Text>
          </View>
          <Text style={styles.disclaimer}>*Standard tricycle rates apply</Text>
        </View>
      )}

      {/* CONFIRM BUTTON (Red for Interactive) */}
      <TouchableOpacity 
        style={[styles.confirmBtn, !selectedDest && styles.disabledBtn]} 
        onPress={handleConfirmBooking}
        disabled={loading || !selectedDest}
      >
        {loading ? (
          <ActivityIndicator color="#FFF" />
        ) : (
          <Text style={styles.confirmBtnText}>Confirm Ride Request</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF', padding: 25 },
  header: { marginBottom: 30, marginTop: 20 },
  title: { fontSize: 28, fontWeight: '800', color: brandBlue },
  subtitle: { fontSize: 16, color: '#666', marginTop: 5 },
  inputSection: { zIndex: 10 },
  searchBar: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#F5F7FA', 
    borderRadius: 15, 
    paddingHorizontal: 15, 
    height: 55,
    borderWidth: 1,
    borderColor: '#EEE'
  },
  input: { flex: 1, marginLeft: 10, fontSize: 16, color: brandBlue, fontWeight: '600' },
  resultsList: { 
    backgroundColor: '#FFF', 
    maxHeight: 200, 
    borderRadius: 12, 
    marginTop: 5,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  resultItem: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    padding: 15, 
    borderBottomWidth: 1, 
    borderBottomColor: '#F0F0F0' 
  },
  resultText: { fontSize: 16, color: brandBlue, fontWeight: '500' },
  resultPrice: { fontSize: 16, color: '#666', fontWeight: 'bold' },
  fareCard: { 
    marginTop: 50, 
    alignItems: 'center', 
    padding: 30, 
    backgroundColor: '#F9FAFB', 
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F0F0F0'
  },
  fareLabel: { color: '#666', fontSize: 14, fontWeight: '600', textTransform: 'uppercase' },
  priceRow: { flexDirection: 'row', alignItems: 'flex-start', marginVertical: 10 },
  currency: { fontSize: 24, fontWeight: '800', color: brandBlue, marginTop: 8, marginRight: 2 },
  amount: { fontSize: 64, fontWeight: '900', color: brandBlue },
  disclaimer: { color: '#999', fontSize: 12 },
  confirmBtn: { 
    backgroundColor: brandRed, 
    padding: 20, 
    borderRadius: 15, 
    alignItems: 'center', 
    marginTop: 'auto',
    marginBottom: 20,
    elevation: 3
  },
  disabledBtn: { backgroundColor: '#FFCCCC' },
  confirmBtnText: { color: '#FFF', fontSize: 18, fontWeight: 'bold' }
});