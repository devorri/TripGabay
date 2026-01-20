import React from 'react';
import { StyleSheet, FlatList } from 'react-native';
import { Text, View } from '@/components/Themed';
import { FontAwesome } from '@expo/vector-icons';

export default function DriverTripsScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.emptyState}>
        <FontAwesome name="road" size={50} color="#F2F2F2" />
        <Text style={styles.emptyText}>No active trips at the moment.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF', padding: 20 },
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { color: '#CCC', marginTop: 10, fontSize: 16 }
});