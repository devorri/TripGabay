import React, { useState } from 'react';
import { StyleSheet, TextInput, TouchableOpacity, Image, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { Text, View } from '@/components/Themed';
import { Link, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { getUserRole } from '@/lib/useRole'; // Import your new role switcher

const brandBlue = '#1D63B4';
const brandGold = '#EBC351';

export default function LoginScreen() {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleLogin() {
    if (!phone || !password) {
      alert("Please enter both phone and password.");
      return;
    }

    setLoading(true);

    // 1. Authenticate with Supabase
    const { error } = await supabase.auth.signInWithPassword({
      phone: phone,
      password: password,
    });

    if (error) {
      alert(error.message);
      setLoading(false);
      return;
    }

    // 2. Fetch the user's role to determine the redirect path
    const role = await getUserRole();

    // 3. Route accordingly
    if (role === 'admin') {
      router.replace('/(admin)');
    } else if (role === 'driver') {
      router.replace('/(driver)');
    } else if (role === 'customer') {
      router.replace('/(tabs)');
    } else {
      // Fallback if role is missing or error occurred
      alert("Account error: Role not found. Please contact support.");
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'} 
      style={styles.container}
    >
      <View style={styles.inner}>
        <Image 
          source={require('../../assets/images/tripgabay-logo.png')} 
          style={styles.logo} 
        />
        
        <Text style={styles.title}>Welcome Back!</Text>
        <Text style={styles.subtitle}>Sign in to start your journey in Bustos.</Text>

        <View style={styles.inputContainer}>
          <Text style={styles.label}>Phone Number</Text>
          <TextInput 
            style={styles.input} 
            placeholder="09123456789"
            placeholderTextColor="#999"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
            editable={!loading}
          />
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.label}>Password</Text>
          <TextInput 
            style={styles.input} 
            secureTextEntry 
            placeholder="••••••••"
            placeholderTextColor="#999"
            value={password}
            onChangeText={setPassword}
            editable={!loading}
          />
        </View>

        <TouchableOpacity 
          style={[styles.loginBtn, loading && { opacity: 0.7 }]} 
          onPress={handleLogin}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={brandBlue} />
          ) : (
            <Text style={styles.loginBtnText}>Sign In</Text>
          )}
        </TouchableOpacity>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Don't have an account? </Text>
          <Link href="/(auth)/register" asChild>
            <TouchableOpacity disabled={loading}>
              <Text style={styles.linkText}>Register Now</Text>
            </TouchableOpacity>
          </Link>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#FFFFFF' 
  },
  inner: { 
    flex: 1, 
    padding: 30, 
    justifyContent: 'center' 
  },
  logo: { 
    width: 160, 
    height: 70, 
    resizeMode: 'contain', 
    alignSelf: 'center', 
    marginBottom: 20 
  },
  title: { 
    fontSize: 24, 
    fontWeight: '800', 
    color: brandBlue, 
    textAlign: 'center' 
  },
  subtitle: { 
    fontSize: 16, 
    color: '#666', 
    textAlign: 'center', 
    marginBottom: 30 
  },
  inputContainer: { 
    marginBottom: 20, 
    backgroundColor: 'transparent' 
  },
  label: { 
    fontSize: 14, 
    fontWeight: '700', 
    color: brandBlue, 
    marginBottom: 8 
  },
  input: { 
    borderWidth: 1, 
    borderColor: '#E0E0E0', 
    borderRadius: 12, 
    padding: 15, 
    fontSize: 16,
    color: brandBlue,
    backgroundColor: '#FAFAFA'
  },
  loginBtn: { 
    backgroundColor: brandGold, 
    padding: 18, 
    borderRadius: 12, 
    alignItems: 'center', 
    marginTop: 10,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 }
  },
  loginBtnText: { 
    color: brandBlue, 
    fontSize: 18, 
    fontWeight: 'bold' 
  },
  footer: { 
    flexDirection: 'row', 
    justifyContent: 'center', 
    marginTop: 30, 
    backgroundColor: 'transparent' 
  },
  footerText: { 
    color: '#666' 
  },
  linkText: { 
    color: brandBlue, 
    fontWeight: '700' 
  }
});