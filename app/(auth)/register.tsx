import React, { useState } from 'react';
import { StyleSheet, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { Text, View } from '@/components/Themed';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'expo-router';
import { FontAwesome } from '@expo/vector-icons';

const brandBlue = '#1D63B4';
const brandGold = '#EBC351';

export default function RegisterScreen() {
  const [loading, setLoading] = useState(false);
  const [role, setRole] = useState<'customer' | 'driver'>('customer');
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    password: '',
    toda: '',
    bodyNumber: ''
  });
  
  const router = useRouter();

  async function handleRegister() {
    if (!form.fullName || !form.phone || !form.password) {
      Alert.alert("Error", "Please fill in all basic fields.");
      return;
    }

    setLoading(true);

    // 1. Sign up user in Supabase Auth
    const { data, error: signUpError } = await supabase.auth.signUp({
      phone: form.phone,
      password: form.password,
      options: {
        data: {
          full_name: form.fullName,
          role: role,
        }
      }
    });

    if (signUpError) {
      Alert.alert("Registration Failed", signUpError.message);
      setLoading(false);
      return;
    }

    // 2. If Driver, additional data is handled by your database triggers 
    // or we can manually insert into driver_details here if needed.
    if (role === 'driver' && data.user) {
      const { error: driverError } = await supabase
        .from('driver_details')
        .insert([{ 
          id: data.user.id, 
          current_toda: form.toda, 
          body_number: form.bodyNumber 
        }]);
      
      if (driverError) console.error("Driver Detail Error:", driverError);
    }

    Alert.alert("Success!", "Account created. Please log in.");
    router.replace('/(auth)/login');
    setLoading(false);
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.inner}>
      <Text style={styles.title}>Join TripGabay</Text>
      <Text style={styles.subtitle}>Create an account to get started.</Text>

      {/* ROLE SELECTOR */}
      <View style={styles.roleContainer}>
        <TouchableOpacity 
          style={[styles.roleBtn, role === 'customer' && styles.activeRole]} 
          onPress={() => setRole('customer')}
        >
          <FontAwesome name="user" size={20} color={role === 'customer' ? '#FFF' : brandBlue} />
          <Text style={[styles.roleText, role === 'customer' && styles.activeRoleText]}>Passenger</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.roleBtn, role === 'driver' && styles.activeRole]} 
          onPress={() => setRole('driver')}
        >
          <FontAwesome name="motorcycle" size={20} color={role === 'driver' ? '#FFF' : brandBlue} />
          <Text style={[styles.roleText, role === 'driver' && styles.activeRoleText]}>Driver</Text>
        </TouchableOpacity>
      </View>

      {/* COMMON FIELDS */}
      <View style={styles.inputGroup}>
        <Text style={styles.label}>Full Name</Text>
        <TextInput 
          style={styles.input} 
          placeholder="Juan Dela Cruz"
          onChangeText={(v) => setForm({...form, fullName: v})}
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.label}>Phone Number</Text>
        <TextInput 
          style={styles.input} 
          placeholder="09123456789"
          keyboardType="phone-pad"
          onChangeText={(v) => setForm({...form, phone: v})}
        />
      </View>

      {/* DRIVER SPECIFIC FIELDS */}
      {role === 'driver' && (
        <View style={styles.driverFields}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>TODA Name</Text>
            <TextInput 
              style={styles.input} 
              placeholder="e.g. BUSTOS CENTRAL TODA"
              autoCapitalize="characters"
              onChangeText={(v) => setForm({...form, toda: v})}
            />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Body Number</Text>
            <TextInput 
              style={styles.input} 
              placeholder="e.g. 123"
              keyboardType="number-pad"
              onChangeText={(v) => setForm({...form, bodyNumber: v})}
            />
          </View>
        </View>
      )}

      <View style={styles.inputGroup}>
        <Text style={styles.label}>Password</Text>
        <TextInput 
          style={styles.input} 
          secureTextEntry 
          placeholder="Minimum 6 characters"
          onChangeText={(v) => setForm({...form, password: v})}
        />
      </View>

      <TouchableOpacity style={styles.regBtn} onPress={handleRegister} disabled={loading}>
        {loading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.regBtnText}>Register</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  inner: { padding: 30, paddingTop: 50 },
  title: { fontSize: 28, fontWeight: '800', color: brandBlue },
  subtitle: { fontSize: 16, color: '#666', marginBottom: 30 },
  roleContainer: { flexDirection: 'row', marginBottom: 30, backgroundColor: 'transparent' },
  roleBtn: { 
    flex: 1, 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'center', 
    paddingVertical: 12, 
    borderWidth: 1, 
    borderColor: brandBlue, 
    borderRadius: 10,
    marginHorizontal: 5
  },
  activeRole: { backgroundColor: brandBlue },
  roleText: { marginLeft: 8, fontWeight: '700', color: brandBlue },
  activeRoleText: { color: '#FFF' },
  inputGroup: { marginBottom: 20, backgroundColor: 'transparent' },
  label: { fontSize: 14, fontWeight: '700', color: brandBlue, marginBottom: 8 },
  input: { borderWidth: 1, borderColor: '#E0E0E0', borderRadius: 12, padding: 15, fontSize: 16, backgroundColor: '#FAFAFA' },
  driverFields: { backgroundColor: 'transparent' },
  regBtn: { backgroundColor: brandBlue, padding: 18, borderRadius: 12, alignItems: 'center', marginTop: 10 },
  regBtnText: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold' }
});