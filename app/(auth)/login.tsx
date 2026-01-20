import React, { useState } from 'react';
import { 
  StyleSheet, 
  TextInput, 
  TouchableOpacity, 
  Image, 
  KeyboardAvoidingView, 
  Platform, 
  ActivityIndicator,
  ScrollView,
  Dimensions
} from 'react-native';
import { Text, View } from '@/components/Themed';
import { Link, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { getUserRole } from '@/lib/useRole';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Ocean-inspired blue theme (no orange)
const oceanBlue = '#1A73E8';
const oceanDeep = '#0D47A1';
const tropicalTeal = '#00B4D8';
const tealLight = '#4CC9F0';
const sunshineYellow = '#FFD166';
const lushGreen = '#06D6A0';
const deepNavy = '#0A2463';
const lightGray = '#F8F9FA';
const white = '#FFFFFF';

const { width, height } = Dimensions.get('window');

export default function LoginScreen() {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();

  async function handleLogin() {
    if (!phone || !password) {
      alert("Please enter both phone and password.");
      return;
    }

    setLoading(true);

    try {
      // Clean the phone number (remove any +63 or 0 prefix)
      let cleanPhone = phone.trim();
      
      // Remove leading 0 if present
      if (cleanPhone.startsWith('0')) {
        cleanPhone = cleanPhone.substring(1);
      }
      
      // Remove +63 if present
      if (cleanPhone.startsWith('+63')) {
        cleanPhone = cleanPhone.substring(3);
      }
      
      // Remove 63 if present (without +)
      if (cleanPhone.startsWith('63')) {
        cleanPhone = cleanPhone.substring(2);
      }

      console.log("Searching for phone:", cleanPhone);

      // 1. Check if user exists in profiles table
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('phone_number', cleanPhone) // Search without +63
        .single();

      console.log("Profile query result:", profile, "Error:", profileError);

      if (profileError || !profile) {
        alert("Invalid phone number or password.");
        setLoading(false);
        return;
      }

      // 2. Check password (plain text comparison - not secure for production!)
      // In production, you should use password hashing
      console.log("Checking password. Input:", password, "Stored:", profile.password);
      if (profile.password !== password) {
        alert("Invalid phone number or password.");
        setLoading(false);
        return;
      }

      // 3. Check if user is verified
      if (!profile.is_verified && profile.role === 'driver') {
        alert("Your driver account is still pending verification. Please wait for admin approval.");
        setLoading(false);
        return;
      }

      // 4. STORE USER DATA IN ASYNCSTORAGE
      await AsyncStorage.multiSet([
        ['user_id', profile.id],
        ['user_email', profile.email || ''],
        ['user_name', profile.full_name || 'User'],
        ['user_phone', profile.phone_number || cleanPhone],
        ['user_role', profile.role || 'customer']
      ]);

      console.log("User data stored in AsyncStorage:", {
        id: profile.id,
        email: profile.email,
        name: profile.full_name,
        phone: profile.phone_number,
        role: profile.role
      });

      // 5. Navigate based on role
      const role = profile.role;

      if (role === 'admin') {
        router.replace('/(admin)');
      } else if (role === 'driver') {
        router.replace('/(driver)');
      } else if (role === 'customer') {
        router.replace('/(tabs)');
      } else {
        alert("Account error: Role not found. Please contact support.");
        setLoading(false);
      }
    } catch (error) {
      console.error("Login error:", error);
      alert("Login failed. Please try again.");
      setLoading(false);
    }
  }

  return (
    <LinearGradient
      colors={[oceanDeep, oceanBlue, tropicalTeal]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.gradientBackground}
    >
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'} 
        style={styles.container}
      >
        <ScrollView 
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Header Section */}
          <View style={styles.headerSection}>
            {/* Decorative Travel Icons */}
            <View style={styles.decorativeIcons}>
              <Ionicons name="car-sport" size={40} color="rgba(255, 255, 255, 0.15)" style={styles.icon1} />
              <Ionicons name="compass" size={36} color="rgba(255, 255, 255, 0.12)" style={styles.icon2} />
              <Ionicons name="location" size={32} color="rgba(255, 255, 255, 0.15)" style={styles.icon3} />
              <Ionicons name="map" size={38} color="rgba(255, 255, 255, 0.12)" style={styles.icon4} />
              <Ionicons name="navigate" size={34} color="rgba(255, 255, 255, 0.15)" style={styles.icon5} />
              <Ionicons name="bus" size={30} color="rgba(255, 255, 255, 0.12)" style={styles.icon6} />
            </View>

            <View style={styles.logoContainer}>
              {/* Add a subtle background behind the logo for better visibility */}
              <View style={styles.logoBackground}>
                <Image 
                  source={require('../../assets/images/tripgabay-logo.png')} 
                  style={styles.logo} 
                />
              </View>
            </View>
            
            <View style={styles.headerTextContainer}>
              <Text style={styles.greeting}>Welcome Back! 👋</Text>
              <Text style={styles.subtitle}>
                Ready for your next adventure in Bustos?
              </Text>
            </View>
          </View>

          {/* Main Form Card */}
          <View style={styles.formSection}>
            <View style={styles.formCard}>
              {/* Form Title */}
              <View style={styles.formTitleContainer}>
                <Ionicons name="log-in" size={26} color={oceanDeep} />
                <Text style={styles.formTitle}>Sign In to TripGabay</Text>
              </View>

              {/* Phone Input */}
              <View style={styles.inputWrapper}>
                <View style={styles.labelContainer}>
                  <Ionicons name="call" size={18} color={oceanDeep} />
                  <Text style={styles.label}>Phone Number</Text>
                </View>
                <View style={styles.inputContainer}>
                  <Text style={styles.countryCode}>+63</Text>
                  <TextInput 
                    style={styles.input} 
                    placeholder="912 345 6789"
                    placeholderTextColor="#94A3B8"
                    keyboardType="phone-pad"
                    value={phone}
                    onChangeText={setPhone}
                    editable={!loading}
                    maxLength={10}
                  />
                  {phone && (
                    <TouchableOpacity onPress={() => setPhone('')}>
                      <Ionicons name="close-circle" size={20} color="#94A3B8" />
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {/* Password Input */}
              <View style={styles.inputWrapper}>
                <View style={styles.labelContainer}>
                  <Ionicons name="lock-closed" size={18} color={oceanDeep} />
                  <Text style={styles.label}>Password</Text>
                </View>
                <View style={styles.inputContainer}>
                  <TextInput 
                    style={styles.input} 
                    secureTextEntry={!showPassword}
                    placeholder="Enter your password"
                    placeholderTextColor="#94A3B8"
                    value={password}
                    onChangeText={setPassword}
                    editable={!loading}
                  />
                  <TouchableOpacity 
                    onPress={() => setShowPassword(!showPassword)}
                    style={styles.eyeIcon}
                  >
                    <Ionicons 
                      name={showPassword ? "eye-off" : "eye"} 
                      size={22} 
                      color="#94A3B8" 
                    />
                  </TouchableOpacity>
                </View>
                <TouchableOpacity style={styles.forgotPassword}>
                  <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
                </TouchableOpacity>
              </View>

              {/* Login Button */}
              <TouchableOpacity 
                style={styles.loginBtnContainer}
                onPress={handleLogin}
                disabled={loading}
                activeOpacity={0.9}
              >
                <LinearGradient
                  colors={[oceanDeep, oceanBlue]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.gradientBtn, loading && { opacity: 0.7 }]}
                >
                  {loading ? (
                    <ActivityIndicator color={white} size="small" />
                  ) : (
                    <>
                      <Ionicons name="car" size={22} color={white} />
                      <Text style={styles.loginBtnText}>Start Your Ride</Text>
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              {/* Divider */}
              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>New to TripGabay?</Text>
                <View style={styles.dividerLine} />
              </View>

              {/* Sign Up Link */}
              <Link href="/(auth)/register" asChild>
                <TouchableOpacity 
                  style={styles.signupBtn}
                  disabled={loading}
                >
                  <LinearGradient
                    colors={[tealLight, tropicalTeal]}
                    style={styles.signupGradient}
                  >
                    <Ionicons name="person-add" size={20} color={white} />
                    <Text style={styles.signupBtnText}>Create New Account</Text>
                    <Ionicons name="chevron-forward" size={20} color={white} />
                  </LinearGradient>
                </TouchableOpacity>
              </Link>

              {/* App Features */}
              <View style={styles.featuresContainer}>
                <Text style={styles.featuresTitle}>Your Travel Companion</Text>
                <View style={styles.featuresGrid}>
                  <View style={styles.featureItem}>
                    <View style={[styles.featureIcon, { backgroundColor: 'rgba(26, 115, 232, 0.1)' }]}>
                      <Ionicons name="flash" size={22} color={oceanBlue} />
                    </View>
                    <Text style={styles.featureText}>Quick Booking</Text>
                  </View>
                  <View style={styles.featureItem}>
                    <View style={[styles.featureIcon, { backgroundColor: 'rgba(6, 214, 160, 0.1)' }]}>
                      <Ionicons name="shield-checkmark" size={22} color={lushGreen} />
                    </View>
                    <Text style={styles.featureText}>Safe Rides</Text>
                  </View>
                  <View style={styles.featureItem}>
                    <View style={[styles.featureIcon, { backgroundColor: 'rgba(255, 209, 102, 0.1)' }]}>
                      <Ionicons name="cash" size={22} color={sunshineYellow} />
                    </View>
                    <Text style={styles.featureText}>Best Price</Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Bottom Tagline */}
            <View style={styles.bottomTagline}>
              <Text style={styles.taglineText}>
                🌟 Rated #1 in Bustos • 🚗 500+ Trips Daily • ⭐ 4.9/5 Rating
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradientBackground: {
    flex: 1,
  },
  container: { 
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 40,
  },
  headerSection: {
    paddingTop: 70,
    paddingBottom: 30,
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
  logoContainer: {
    alignItems: 'center',
    marginBottom: 30,
    backgroundColor: 'transparent',
  },
  logoBackground: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    padding: 10,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  logo: { 
    width: 220, 
    height: 100, 
    resizeMode: 'contain',
  },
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
    lineHeight: 26,
    textAlign: 'center',
    opacity: 0.95,
    fontWeight: '500',
  },
  formSection: {
    backgroundColor: 'transparent',
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  formCard: {
    backgroundColor: white,
    borderRadius: 32,
    padding: 30,
    shadowColor: deepNavy,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 25,
    elevation: 15,
  },
  formTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    marginBottom: 35,
  },
  formTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: deepNavy,
    marginLeft: 12,
  },
  inputWrapper: { 
    marginBottom: 28, 
    backgroundColor: 'transparent',
  },
  labelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    backgroundColor: 'transparent',
  },
  label: { 
    fontSize: 16, 
    fontWeight: '600', 
    color: deepNavy,
    marginLeft: 10,
    letterSpacing: 0.3,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: lightGray,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    paddingHorizontal: 18,
  },
  countryCode: {
    fontSize: 16,
    fontWeight: '600',
    color: oceanDeep,
    marginRight: 10,
  },
  input: { 
    flex: 1,
    padding: 20, 
    fontSize: 16,
    color: deepNavy,
    backgroundColor: 'transparent',
  },
  eyeIcon: {
    padding: 10,
  },
  forgotPassword: {
    alignSelf: 'flex-end',
    marginTop: 12,
    backgroundColor: 'transparent',
  },
  forgotPasswordText: {
    color: oceanBlue,
    fontSize: 14,
    fontWeight: '600',
  },
  loginBtnContainer: {
    marginTop: 15,
    marginBottom: 25,
    borderRadius: 22,
    overflow: 'hidden',
    shadowColor: oceanDeep,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 15,
  },
  gradientBtn: {
    padding: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginBtnText: { 
    color: white, 
    fontSize: 18, 
    fontWeight: '700',
    marginLeft: 12,
    letterSpacing: 0.5,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 25,
    backgroundColor: 'transparent',
  },
  dividerLine: {
    flex: 1,
    height: 2,
    backgroundColor: '#E2E8F0',
  },
  dividerText: {
    color: '#64748B',
    paddingHorizontal: 18,
    fontSize: 14,
    fontWeight: '600',
  },
  signupBtn: {
    marginBottom: 35,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: tropicalTeal,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 10,
  },
  signupGradient: {
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  signupBtnText: { 
    color: white, 
    fontSize: 16, 
    fontWeight: '700',
    marginHorizontal: 12,
  },
  featuresContainer: {
    backgroundColor: 'transparent',
    paddingTop: 25,
    borderTopWidth: 1.5,
    borderTopColor: '#F1F5F9',
  },
  featuresTitle: {
    textAlign: 'center',
    fontSize: 19,
    fontWeight: '700',
    color: deepNavy,
    marginBottom: 25,
  },
  featuresGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: 'transparent',
  },
  featureItem: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: 'transparent',
    marginHorizontal: 8,
  },
  featureIcon: {
    width: 60,
    height: 60,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  featureText: {
    fontSize: 13,
    fontWeight: '600',
    color: deepNavy,
    textAlign: 'center',
  },
  bottomTagline: {
    alignItems: 'center',
    marginTop: 30,
    paddingHorizontal: 20,
    backgroundColor: 'transparent',
  },
  taglineText: {
    color: white,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    letterSpacing: 0.8,
    opacity: 0.9,
  },
});