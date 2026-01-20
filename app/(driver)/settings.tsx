import React from 'react';
import { StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Text, View } from '@/components/Themed';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'expo-router';

const brandBlue = '#1D63B4';
const brandRed = '#D32F2F';

export default function DriverSettings() {
  const router = useRouter();

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();
    if (!error) {
      router.replace('/(auth)/login');
    } else {
      Alert.alert("Error", "Could not log out. Try again.");
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Settings</Text>
      
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account Actions</Text>
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Text style={styles.logoutText}>Logout from TripGabay</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF', padding: 20 },
  title: { fontSize: 24, fontWeight: '800', color: brandBlue, marginBottom: 30 },
  section: { marginTop: 10 },
  sectionTitle: { fontSize: 14, fontWeight: '600', color: '#999', marginBottom: 15, textTransform: 'uppercase' },
  logoutBtn: { 
    backgroundColor: '#FFF', 
    borderWidth: 1, 
    borderColor: brandRed, 
    padding: 15, 
    borderRadius: 12, 
    alignItems: 'center' 
  },
  logoutText: { color: brandRed, fontWeight: '700', fontSize: 16 }
});