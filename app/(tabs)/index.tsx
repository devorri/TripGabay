import React, { useEffect, useState } from 'react';
import { StyleSheet, ScrollView, TouchableOpacity, Image } from 'react-native';
import { Text, View } from '@/components/Themed';
import { supabase } from '@/lib/supabase';
import { FontAwesome } from '@expo/vector-icons';

const brandBlue = '#1D63B4';
const brandGold = '#EBC351';

export default function HomeScreen() {
  // FIXED: Added <any[]> to allow data to be stored in the array
  const [tours, setTours] = useState<any[]>([]);

  useEffect(() => {
    fetchTours();
  }, []);

  async function fetchTours() {
    const { data, error } = await supabase.from('tour_packages').select('*');
    if (data) setTours(data);
    if (error) console.error(error);
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* 1. WELCOME SECTION */}
      <View style={styles.welcomeSection}>
        <Text style={styles.greetingText}>Mabuhay, Biyahero!</Text>
        <Text style={styles.subGreeting}>Where are we going in Bustos today?</Text>
      </View>

      {/* 2. QUICK BOOK RIDE CARD */}
      <TouchableOpacity style={styles.mainCard}>
        <View style={styles.cardContent}>
          <FontAwesome name="motorcycle" size={40} color="#FFFFFF" />
          <View style={styles.cardTextContainer}>
            <Text style={styles.cardTitle}>Standard Ride</Text>
            <Text style={styles.cardSubtitle}>Check fares across 14 Barangays</Text>
          </View>
          <FontAwesome name="chevron-right" size={20} color="#FFFFFF" />
        </View>
      </TouchableOpacity>

      {/* 3. TOUR PACKAGES SECTION */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Explore Bustos Tours</Text>
        <TouchableOpacity>
          <Text style={styles.viewAll}>View All</Text>
        </TouchableOpacity>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.toursScroll}>
        {/* If database has tours, show them. Otherwise show placeholders */}
        {tours.length > 0 ? (
          tours.map((tour) => (
            <View key={tour.id} style={styles.tourCard}>
              {tour.image_url ? (
                <Image source={{ uri: tour.image_url }} style={styles.tourImage} />
              ) : (
                <View style={styles.tourImagePlaceholder}>
                  <FontAwesome name="image" size={30} color="#ccc" />
                </View>
              )}
              <View style={styles.tourInfo}>
                <Text style={styles.tourTitle}>{tour.title}</Text>
                <Text style={styles.tourPrice}>₱{tour.price}</Text>
                <TouchableOpacity style={styles.bookTourBtn}>
                  <Text style={styles.bookTourText}>Details</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        ) : (
          /* Placeholder items shown if database is empty */
          [1, 2, 3].map((item) => (
            <View key={item} style={styles.tourCard}>
              <View style={styles.tourImagePlaceholder}>
                <FontAwesome name="image" size={30} color="#ccc" />
              </View>
              <View style={styles.tourInfo}>
                <Text style={styles.tourTitle}>Loading Tour...</Text>
                <Text style={styles.tourPrice}>₱---</Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  welcomeSection: { padding: 20, backgroundColor: 'transparent' },
  greetingText: { fontSize: 24, fontWeight: '800', color: brandBlue },
  subGreeting: { fontSize: 16, color: '#666', marginTop: 4 },
  mainCard: {
    margin: 20,
    backgroundColor: brandBlue,
    borderRadius: 16,
    padding: 20,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  cardContent: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'transparent' },
  cardTextContainer: { flex: 1, marginLeft: 15, backgroundColor: 'transparent' },
  cardTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: 'bold' },
  cardSubtitle: { color: 'rgba(255,255,255,0.8)', fontSize: 14 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 10,
    backgroundColor: 'transparent',
  },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: brandBlue },
  viewAll: { color: brandGold, fontWeight: '600' },
  toursScroll: { paddingLeft: 20, marginTop: 15 },
  tourCard: {
    width: 200,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginRight: 15,
    borderWidth: 1,
    borderColor: '#F0F0F0',
    overflow: 'hidden',
  },
  tourImage: { height: 120, width: '100%' },
  tourImagePlaceholder: { height: 120, backgroundColor: '#F8F9FA', justifyContent: 'center', alignItems: 'center' },
  tourInfo: { padding: 12, backgroundColor: 'transparent' },
  tourTitle: { fontSize: 16, fontWeight: '600', color: brandBlue },
  tourPrice: { fontSize: 14, color: brandGold, fontWeight: '700', marginVertical: 4 },
  bookTourBtn: { marginTop: 8, backgroundColor: '#F0F0F0', paddingVertical: 6, borderRadius: 6, alignItems: 'center' },
  bookTourText: { color: brandBlue, fontSize: 12, fontWeight: 'bold' }
});