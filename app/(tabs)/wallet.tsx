import React, { useEffect, useState } from 'react';
import { StyleSheet, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Text, View } from '@/components/Themed';
import { supabase } from '@/lib/supabase';
import { FontAwesome } from '@expo/vector-icons';

const brandBlue = '#1D63B4';
const brandRed = '#D32F2F';

export default function WalletScreen() {
  // FIXED: Added <any[]> to allow the array to hold transaction data
  const [transactions, setTransactions] = useState<any[]>([]);
  const [balance, setBalance] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchWalletData();
  }, []);

  async function fetchWalletData() {
    setLoading(true);
    // Fetch mock balance and real transactions from Supabase
    const { data, error } = await supabase
      .from('wallet_transactions')
      .select('*')
      .order('created_at', { ascending: false });

    if (data) setTransactions(data);
    
    // For this demo, let's assume balance calculation
    const total = data?.reduce((acc, item) => 
      item.type === 'credit' ? acc + item.amount : acc - item.amount, 0) || 0;
    
    setBalance(total);
    setLoading(false);
  }

  return (
    <View style={styles.container}>
      {/* BALANCE CARD (Navy Dominant) */}
      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Available Balance</Text>
        <Text style={styles.balanceAmount}>₱ {balance.toLocaleString()}</Text>
        
        <TouchableOpacity style={styles.topUpBtn}>
          <FontAwesome name="plus-circle" size={18} color="#FFF" />
          <Text style={styles.topUpText}>Top Up Wallet</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Recent Transactions</Text>

      {loading ? (
        <ActivityIndicator color={brandBlue} style={{ marginTop: 20 }} />
      ) : (
        <FlatList
          data={transactions}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <View style={styles.transactionItem}>
              <View style={[styles.iconBox, { backgroundColor: item.type === 'credit' ? '#E8F5E9' : '#FFEBEE' }]}>
                <FontAwesome 
                  name={item.type === 'credit' ? "arrow-down" : "arrow-up"} 
                  size={14} 
                  color={item.type === 'credit' ? "#2E7D32" : brandRed} 
                />
              </View>
              <View style={styles.txInfo}>
                <Text style={styles.txDescription}>{item.description}</Text>
                <Text style={styles.txDate}>{new Date(item.created_at).toLocaleDateString()}</Text>
              </View>
              <Text style={[styles.txAmount, { color: item.type === 'credit' ? '#2E7D32' : brandRed }]}>
                {item.type === 'credit' ? '+' : '-'} ₱{item.amount}
              </Text>
            </View>
          )}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No transactions yet.</Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  balanceCard: { 
    margin: 20, 
    padding: 30, 
    backgroundColor: brandBlue, 
    borderRadius: 24, 
    alignItems: 'center',
    elevation: 8,
    shadowColor: brandBlue,
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  balanceLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 14, fontWeight: '600' },
  balanceAmount: { color: '#FFFFFF', fontSize: 36, fontWeight: '800', marginVertical: 10 },
  topUpBtn: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: brandRed, 
    paddingHorizontal: 20, 
    paddingVertical: 10, 
    borderRadius: 12,
    marginTop: 10 
  },
  topUpText: { color: '#FFF', fontWeight: 'bold', marginLeft: 8 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: brandBlue, marginLeft: 20, marginBottom: 15 },
  list: { paddingHorizontal: 20 },
  transactionItem: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingVertical: 15, 
    borderBottomWidth: 1, 
    borderBottomColor: '#F2F2F2' 
  },
  iconBox: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  txInfo: { flex: 1, marginLeft: 15 },
  txDescription: { fontSize: 15, fontWeight: '700', color: brandBlue },
  txDate: { fontSize: 12, color: '#999', marginTop: 2 },
  txAmount: { fontSize: 16, fontWeight: '800' },
  emptyText: { textAlign: 'center', color: '#CCC', marginTop: 40 }
});