import React, { useEffect, useState } from 'react';
import { StyleSheet, TouchableOpacity, Image, ScrollView } from 'react-native';
import { Text, View } from '@/components/Themed';
import { supabase } from '@/lib/supabase';
import { FontAwesome } from '@expo/vector-icons';

const brandBlue = '#1D63B4';
const brandGold = '#EBC351';

export default function ProfileScreen() {
  const [profile, setProfile] = useState<any>(null);

  useEffect(() => {
    fetchProfile();
  }, []);

  async function fetchProfile() {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();
      setProfile(data);
    }
  }

  const MenuIdem = ({ icon, title, subtitle, showBorder = true }: any) => (
    <TouchableOpacity style={[styles.menuItem, showBorder && styles.borderBottom]}>
      <View style={styles.iconContainer}>
        <FontAwesome name={icon} size={20} color={brandBlue} />
      </View>
      <View style={styles.menuTextContainer}>
        <Text style={styles.menuTitle}>{title}</Text>
        {subtitle && <Text style={styles.menuSubtitle}>{subtitle}</Text>}
      </View>
      <FontAwesome name="angle-right" size={20} color="#CCC" />
    </TouchableOpacity>
  );

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* 1. PROFILE HEADER */}
      <View style={styles.header}>
        <View style={styles.imageWrapper}>
          <Image 
            source={{ uri: profile?.profile_photo_url || 'https://via.placeholder.com/150' }} 
            style={styles.profileImage} 
          />
          <TouchableOpacity style={styles.editImageBtn}>
            <FontAwesome name="camera" size={14} color="#FFF" />
          </TouchableOpacity>
        </View>
        
        <Text style={styles.userName}>{profile?.full_name || 'Gabay Traveler'}</Text>
        
        <View style={styles.badgeRow}>
          <View style={[styles.badge, { backgroundColor: profile?.is_verified ? '#E8F5E9' : '#FFF3E0' }]}>
            <FontAwesome 
              name={profile?.is_verified ? "check-circle" : "clock-o"} 
              size={12} 
              color={profile?.is_verified ? "#2E7D32" : brandGold} 
            />
            <Text style={[styles.badgeText, { color: profile?.is_verified ? "#2E7D32" : brandGold }]}>
              {profile?.is_verified ? 'Verified Biyahero' : 'Pending Verification'}
            </Text>
          </View>
        </View>
      </View>

      {/* 2. MENU SECTIONS */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Account Settings</Text>
        <MenuIdem icon="user" title="Personal Information" subtitle="Name, Phone, Email" />
        <MenuIdem icon="shield" title="Security" subtitle="Password and Auth" />
        <MenuIdem icon="file-text-o" title="Data Privacy" subtitle="Manage your consent" />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Driver Center</Text>
        <MenuIdem icon="vcard-o" title="Driver Documents" subtitle="License & NBI Clearance" />
        <MenuIdem icon="cab" title="Vehicle Details" subtitle="Plate Number & Photos" />
      </View>

      <View style={styles.section}>
        <TouchableOpacity style={styles.logoutBtn} onPress={() => supabase.auth.signOut()}>
          <FontAwesome name="sign-out" size={18} color="#D32F2F" />
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    alignItems: 'center',
    paddingVertical: 30,
    backgroundColor: '#FFFFFF',
  },
  imageWrapper: {
    position: 'relative',
    marginBottom: 15,
  },
  profileImage: {
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 3,
    borderColor: '#F8F9FA',
  },
  editImageBtn: {
    position: 'absolute',
    bottom: 5,
    right: 5,
    backgroundColor: brandBlue,
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#FFF',
  },
  userName: {
    fontSize: 22,
    fontWeight: '800',
    color: brandBlue,
  },
  badgeRow: {
    marginTop: 8,
    backgroundColor: 'transparent',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 5,
  },
  section: {
    paddingHorizontal: 20,
    marginTop: 10,
    backgroundColor: 'transparent',
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#999',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 10,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    backgroundColor: 'transparent',
  },
  borderBottom: {
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F2',
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#F0F7FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuTextContainer: {
    flex: 1,
    marginLeft: 15,
    backgroundColor: 'transparent',
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: brandBlue,
  },
  menuSubtitle: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 15,
    backgroundColor: '#FFF5F5',
    borderRadius: 12,
    marginTop: 10,
  },
  logoutText: {
    color: '#D32F2F',
    fontWeight: '700',
    marginLeft: 10,
  }
});