import React from 'react';
import { StyleSheet } from 'react-native';
import { Text, View } from '@/components/Themed';

const brandBlue = '#1D63B4';

export default function DriverEarningsScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.label}>Today's Total</Text>
        <Text style={styles.amount}>₱ 0.00</Text>
      </View>
      <Text style={styles.historyTitle}>Recent Payouts</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF', padding: 20 },
  card: { backgroundColor: brandBlue, padding: 30, borderRadius: 20 },
  label: { color: 'rgba(255,255,255,0.7)', fontSize: 14 },
  amount: { color: '#FFF', fontSize: 32, fontWeight: 'bold', marginTop: 5 },
  historyTitle: { marginTop: 30, fontWeight: 'bold', color: brandBlue, fontSize: 18 }
});