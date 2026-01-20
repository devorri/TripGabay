import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, View, Dimensions, TouchableOpacity } from 'react-native';
// 1. Import the original components
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import { FontAwesome } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';

// 2. FIX: Cast components to 'any' to bypass the JSX type error
const MapViewComponent = MapView as any;
const MarkerComponent = Marker as any;

const brandBlue = '#1D63B4';
const brandGold = '#EBC351';

export default function MapScreen() {
  const mapRef = useRef<any>(null); 
  const [location, setLocation] = useState<any>(null);
  const [drivers, setDrivers] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;

      let userLocation = await Location.getCurrentPositionAsync({});
      setLocation(userLocation);
      fetchDrivers();
    })();
  }, []);

  async function fetchDrivers() {
    const { data } = await supabase
      .from('driver_details')
      .select('id, last_lat, last_lng, current_toda')
      .eq('is_available', true);
    
    if (data) setDrivers(data);
  }

  const mapStyle = [
    { "elementType": "geometry", "stylers": [{ "color": "#f5f5f5" }] },
    { "elementType": "labels.text.fill", "stylers": [{ "color": "#616161" }] },
    { "featureType": "road", "elementType": "geometry", "stylers": [{ "color": "#ffffff" }] },
    { "featureType": "water", "elementType": "geometry", "stylers": [{ "color": "#e9e9e9" }] }
  ];

  return (
    <View style={styles.container}>
      {/* 3. Use the Casted Components instead of the originals */}
      <MapViewComponent
        ref={mapRef} 
        provider={PROVIDER_GOOGLE}
        style={styles.map}
        customMapStyle={mapStyle}
        initialRegion={{
          latitude: 14.9513, 
          longitude: 120.9139,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        }}
        showsUserLocation={true}
      >
        {drivers.map((driver) => (
          <MarkerComponent
            key={driver.id}
            coordinate={{
              latitude: parseFloat(driver.last_lat),
              longitude: parseFloat(driver.last_lng),
            }}
            title={driver.current_toda}
          >
            <View style={styles.driverMarker}>
              <FontAwesome name="motorcycle" size={18} color={brandBlue} />
            </View>
          </MarkerComponent>
        ))}
      </MapViewComponent>

      <TouchableOpacity 
        style={styles.recenterBtn} 
        onPress={() => {
          fetchDrivers();
          if(location && mapRef.current) {
             mapRef.current.animateToRegion({
               latitude: location.coords.latitude,
               longitude: location.coords.longitude,
               latitudeDelta: 0.01,
               longitudeDelta: 0.01,
             }, 1000);
          }
        }}
      >
        <FontAwesome name="refresh" size={20} color="#FFFFFF" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  map: { width: Dimensions.get('window').width, height: Dimensions.get('window').height },
  driverMarker: {
    backgroundColor: brandGold,
    padding: 8,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    elevation: 5,
  },
  recenterBtn: {
    position: 'absolute',
    bottom: 30,
    right: 20,
    backgroundColor: brandBlue,
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
  },
});