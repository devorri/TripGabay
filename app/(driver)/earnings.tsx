import React, { useEffect, useState } from 'react';
import { 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  RefreshControl,
  Dimensions,
  ActivityIndicator
} from 'react-native';
import { Text, View } from '@/components/Themed';
import { supabase } from '@/lib/supabase';
import { FontAwesome, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Ocean-inspired blue theme
const oceanBlue = '#1A73E8';
const oceanDeep = '#0D47A1';
const tropicalTeal = '#00B4D8';
const tealLight = '#4CC9F0';
const sunshineYellow = '#FFD166';
const lushGreen = '#06D6A0';
const deepNavy = '#0A2463';
const lightGray = '#F8F9FA';
const white = '#FFFFFF';

const { width } = Dimensions.get('window');

export default function DriverEarningsScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [earningsData, setEarningsData] = useState({
    todayEarnings: 0,
    weeklyEarnings: 0,
    monthlyEarnings: 0,
    totalEarnings: 0,
    walletBalance: 0,
    completedTrips: 0
  });
  const [transactions, setTransactions] = useState<any[]>([]);
  const [driverId, setDriverId] = useState<string | null>(null);

  useEffect(() => {
    fetchDriverData();
  }, []);

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    fetchDriverData().then(() => setRefreshing(false));
  }, []);

  async function fetchDriverData() {
    try {
      setLoading(true);
      
      // Get driver ID from AsyncStorage
      const userId = await AsyncStorage.getItem('user_id');
      setDriverId(userId);

      if (!userId) {
        console.error('No driver ID found');
        return;
      }

      // Fetch driver's wallet balance
      const { data: walletData } = await supabase
        .from('wallets')
        .select('balance')
        .eq('owner_id', userId)
        .single();

      // Calculate earnings from bookings
      await calculateEarnings(userId);
      
      // Fetch recent transactions
      await fetchTransactions(userId);

      // Update earnings data with wallet balance
      setEarningsData(prev => ({
        ...prev,
        walletBalance: walletData?.balance || 0
      }));

    } catch (error) {
      console.error('Error fetching driver data:', error);
    } finally {
      setLoading(false);
    }
  }

  async function calculateEarnings(driverId: string) {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      const monthAgo = new Date();
      monthAgo.setDate(monthAgo.getDate() - 30);

      // Fetch all completed bookings for this driver
      const { data: bookings } = await supabase
        .from('bookings')
        .select('total_fare, created_at, status')
        .eq('driver_id', driverId)
        .eq('status', 'completed');

      if (!bookings) return;

      // Calculate earnings
      let todayEarnings = 0;
      let weeklyEarnings = 0;
      let monthlyEarnings = 0;
      let totalEarnings = 0;
      let completedTrips = bookings.length;

      bookings.forEach(booking => {
        const bookingDate = new Date(booking.created_at);
        const fare = booking.total_fare || 0;

        totalEarnings += fare;

        if (bookingDate >= today) {
          todayEarnings += fare;
        }
        if (bookingDate >= weekAgo) {
          weeklyEarnings += fare;
        }
        if (bookingDate >= monthAgo) {
          monthlyEarnings += fare;
        }
      });

      setEarningsData({
        todayEarnings,
        weeklyEarnings,
        monthlyEarnings,
        totalEarnings,
        walletBalance: earningsData.walletBalance,
        completedTrips
      });

    } catch (error) {
      console.error('Error calculating earnings:', error);
    }
  }

  async function fetchTransactions(driverId: string) {
    try {
      // First get the driver's wallet ID
      const { data: wallet } = await supabase
        .from('wallets')
        .select('id')
        .eq('owner_id', driverId)
        .single();

      if (!wallet) return;

      // Fetch transactions for this wallet
      const { data: txData } = await supabase
        .from('transactions')
        .select('*')
        .eq('wallet_id', wallet.id)
        .order('created_at', { ascending: false })
        .limit(10);

      setTransactions(txData || []);
    } catch (error) {
      console.error('Error fetching transactions:', error);
    }
  }

  const EarningsCard = ({ 
    title, 
    amount, 
    icon, 
    color = oceanBlue,
    period 
  }: any) => (
    <TouchableOpacity 
      style={styles.earningsCard}
      activeOpacity={0.9}
    >
      <LinearGradient
        colors={[`${color}15`, `${color}08`]}
        style={styles.earningsCardGradient}
      >
        <View style={[styles.earningsIconContainer, { backgroundColor: `${color}20` }]}>
          <FontAwesome name={icon} size={24} color={color} />
        </View>
        <View style={styles.earningsTextContainer}>
          <Text style={styles.earningsTitle}>{title}</Text>
          <Text style={[styles.earningsAmount, { color }]}>₱{amount.toLocaleString()}</Text>
          <Text style={styles.earningsPeriod}>{period}</Text>
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );

  const TransactionItem = ({ transaction }: { transaction: any }) => {
    const isEarning = transaction.type === 'earnings';
    const isPayment = transaction.type === 'payment';
    const isTopup = transaction.type === 'topup';
    
    let icon = 'money';
    let color = oceanBlue;
    let sign = '+';
    
    if (isEarning) {
      icon = 'money';
      color = lushGreen;
      sign = '+';
    } else if (isPayment) {
      icon = 'credit-card';
      color = tropicalTeal;
      sign = '-';
    } else if (isTopup) {
      icon = 'bank';
      color = sunshineYellow;
      sign = '+';
    }

    return (
      <View style={styles.transactionCard}>
        <View style={[styles.transactionIcon, { backgroundColor: `${color}15` }]}>
         
        </View>
        <View style={styles.transactionInfo}>
          <Text style={styles.transactionTitle}>{transaction.description || 'Transaction'}</Text>
          <Text style={styles.transactionDate}>
            {new Date(transaction.created_at).toLocaleDateString()}
          </Text>
        </View>
        <Text style={[styles.transactionAmount, { color }]}>
          {sign}₱{Math.abs(transaction.amount).toLocaleString()}
        </Text>
      </View>
    );
  };

  if (loading) {
    return (
      <LinearGradient
        colors={[oceanDeep, oceanBlue]}
        style={styles.gradientBackground}
      >
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={white} />
          <Text style={styles.loadingText}>Loading earnings data...</Text>
        </View>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient
      colors={[oceanDeep, oceanBlue, tropicalTeal]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.gradientBackground}
    >
      <ScrollView 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={onRefresh}
            colors={[white]}
            tintColor={white}
          />
        }
      >
        {/* Header Section */}
        <View style={styles.headerSection}>
          {/* Decorative Money Icons */}
          <View style={styles.decorativeIcons}>
            <FontAwesome name="money" size={40} color="rgba(255, 255, 255, 0.15)" style={styles.icon1} />
            <FontAwesome name="bank" size={36} color="rgba(255, 255, 255, 0.12)" style={styles.icon2} />
            <FontAwesome name="credit-card" size={32} color="rgba(255, 255, 255, 0.15)" style={styles.icon3} />
            <FontAwesome name="line-chart" size={38} color="rgba(255, 255, 255, 0.12)" style={styles.icon4} />
            <FontAwesome name="dollar" size={34} color="rgba(255, 255, 255, 0.15)" style={styles.icon5} />
            <FontAwesome name="pie-chart" size={30} color="rgba(255, 255, 255, 0.12)" style={styles.icon6} />
          </View>
          
          <View style={styles.headerTextContainer}>
            <Text style={styles.greeting}>Driver Earnings 💰</Text>
            <Text style={styles.subtitle}>
              Track your income and transactions
            </Text>
          </View>
        </View>

        {/* Main Content */}
        <View style={styles.mainContent}>
          {/* Wallet Balance Hero Card */}
          <TouchableOpacity 
            style={styles.walletCard}
            activeOpacity={0.9}
          >
            <LinearGradient
              colors={[oceanDeep, oceanBlue]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.walletGradient}
            >
              <View style={styles.walletContent}>
                <View style={styles.walletIcon}>
                 
                </View>
                <View style={styles.walletText}>
                  <Text style={styles.walletLabel}>Available Balance</Text>
                  <Text style={styles.walletAmount}>₱{earningsData.walletBalance.toLocaleString()}</Text>
                  <View style={styles.walletStats}>
                    <FontAwesome name="car" size={12} color={white} />
                    <Text style={styles.walletStatText}>
                      {earningsData.completedTrips} completed trips
                    </Text>
                  </View>
                </View>
              </View>
            </LinearGradient>
          </TouchableOpacity>

          {/* Earnings Overview Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Earnings Overview</Text>
            <View style={styles.earningsGrid}>
              <EarningsCard 
                title="Today"
                amount={earningsData.todayEarnings}
                icon="sun-o"
                color={sunshineYellow}
                period="24 hours"
              />
              <EarningsCard 
                title="This Week"
                amount={earningsData.weeklyEarnings}
                icon="calendar"
                color={tropicalTeal}
                period="7 days"
              />
              <EarningsCard 
                title="This Month"
                amount={earningsData.monthlyEarnings}
                icon="calendar-o"
                color={lushGreen}
                period="30 days"
              />
              <EarningsCard 
                title="Total"
                amount={earningsData.totalEarnings}
                icon="trophy"
                color={oceanBlue}
                period="All time"
              />
            </View>
          </View>

          {/* Recent Transactions */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recent Transactions</Text>
              <TouchableOpacity>
                <Text style={styles.viewAll}>View All →</Text>
              </TouchableOpacity>
            </View>
            
            {transactions.length > 0 ? (
              <View style={styles.transactionsList}>
                {transactions.map((transaction, index) => (
                  <TransactionItem 
                    key={transaction.id || index}
                    transaction={transaction}
                  />
                ))}
              </View>
            ) : (
              <View style={styles.emptyTransactions}>
                <FontAwesome name="exchange" size={50} color={lightGray} />
                <Text style={styles.emptyTitle}>No Transactions Yet</Text>
                <Text style={styles.emptySubtitle}>
                  Your transaction history will appear here
                </Text>
              </View>
            )}
          </View>

          {/* Quick Actions */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Quick Actions</Text>
            <View style={styles.actionsGrid}>
              {[
                { icon: 'download', title: 'Withdraw', color: lushGreen, onPress: () => console.log('Withdraw') },
                { icon: 'history', title: 'Trip History', color: tropicalTeal, onPress: () => console.log('Trip History') },
                { icon: 'bar-chart', title: 'Analytics', color: sunshineYellow, onPress: () => console.log('Analytics') },
                { icon: 'question-circle', title: 'Help', color: oceanBlue, onPress: () => console.log('Help') },
              ].map((action, index) => (
                <TouchableOpacity 
                  key={index} 
                  style={styles.quickAction}
                  activeOpacity={0.9}
                  onPress={action.onPress}
                >
                  <View style={[styles.actionIcon, { backgroundColor: `${action.color}15` }]}>
                    
                  </View>
                  <Text style={styles.actionTitle}>{action.title}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.spacer} />
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradientBackground: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 40,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  loadingText: {
    color: white,
    fontSize: 16,
    marginTop: 16,
    fontWeight: '600',
  },
  headerSection: {
    paddingTop: 50,
    paddingBottom: 40,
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
    lineHeight: 24,
    textAlign: 'center',
    opacity: 0.95,
    fontWeight: '500',
  },
  mainContent: {
    backgroundColor: white,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    paddingTop: 30,
    paddingBottom: 20,
    minHeight: 800,
  },
  walletCard: {
    marginHorizontal: 20,
    marginBottom: 25,
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: oceanDeep,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 15,
  },
  walletGradient: {
    padding: 25,
    borderRadius: 24,
  },
  walletContent: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  walletIcon: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 16,
    padding: 12,
    marginRight: 20,
  },
  walletText: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  walletLabel: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 4,
    fontWeight: '600',
  },
  walletAmount: {
    fontSize: 36,
    fontWeight: '800',
    color: white,
    marginBottom: 12,
  },
  walletStats: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  walletStatText: {
    color: white,
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 6,
  },
  section: {
    paddingHorizontal: 20,
    marginBottom: 25,
    backgroundColor: 'transparent',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: deepNavy,
    marginBottom: 15,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
    backgroundColor: 'transparent',
  },
  viewAll: {
    color: oceanBlue,
    fontSize: 14,
    fontWeight: '600',
  },
  earningsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    backgroundColor: 'transparent',
  },
  earningsCard: {
    width: '48%',
    marginBottom: 12,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  earningsCardGradient: {
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  earningsIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  earningsTextContainer: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  earningsTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: deepNavy,
    marginBottom: 2,
  },
  earningsAmount: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 2,
  },
  earningsPeriod: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
  },
  transactionsList: {
    backgroundColor: 'transparent',
  },
  transactionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: lightGray,
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  transactionIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  transactionInfo: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  transactionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: deepNavy,
    marginBottom: 4,
  },
  transactionDate: {
    fontSize: 12,
    color: '#94A3B8',
  },
  transactionAmount: {
    fontSize: 16,
    fontWeight: '800',
  },
  emptyTransactions: {
    alignItems: 'center',
    paddingVertical: 40,
    backgroundColor: 'transparent',
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: deepNavy,
    marginTop: 20,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    backgroundColor: 'transparent',
  },
  quickAction: {
    width: '48%',
    alignItems: 'center',
    backgroundColor: lightGray,
    borderRadius: 16,
    padding: 20,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  actionIcon: {
    width: 60,
    height: 60,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  actionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: deepNavy,
  },
  spacer: {
    height: 40,
    backgroundColor: 'transparent',
  },
});