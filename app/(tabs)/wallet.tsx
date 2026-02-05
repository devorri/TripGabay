import { Text, View } from "@/components/Themed";
import { supabase } from "@/lib/supabase";
import { FontAwesome, Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Dimensions, FlatList, RefreshControl, ScrollView, StyleSheet, TouchableOpacity } from "react-native";

// Ocean-inspired blue theme
const oceanBlue = "#1A73E8";
const oceanDeep = "#0D47A1";
const tropicalTeal = "#00B4D8";
const tealLight = "#4CC9F0";
const sunshineYellow = "#FFD166";
const lushGreen = "#06D6A0";
const deepNavy = "#0A2463";
const lightGray = "#F8F9FA";
const white = "#FFFFFF";
const successGreen = "#10B981";
const warningRed = "#EF4444";

const { width } = Dimensions.get("window");

interface Transaction {
  id: string;
  wallet_id: string;
  amount: number;
  type: "earnings" | "payment" | "topup" | "refund" | "fee";
  description: string;
  created_at: string;
}

interface Wallet {
  id: string;
  owner_id: string;
  balance: number;
  updated_at: string;
}

export default function WalletScreen() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [balance, setBalance] = useState(0);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();

  useEffect(() => {
    fetchWalletData();
  }, []);

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    fetchWalletData().then(() => setRefreshing(false));
  }, []);

  async function fetchWalletData() {
    setLoading(true);
    try {
      let userId: string | null = null;

      // Try to get user from AsyncStorage first (for admin panel)
      const storedUserId = await AsyncStorage.getItem("user_id");
      const storedUserEmail = await AsyncStorage.getItem("user_email");

      console.log("Stored user data:", { storedUserId, storedUserEmail });

      if (storedUserId) {
        userId = storedUserId;
        console.log("Using stored user ID:", userId);
      } else {
        // Try to get user from Supabase Auth
        const { data: userData, error: userError } =
          await supabase.auth.getUser();

        if (userError) {
          console.error("Error getting user from auth:", userError);
          Alert.alert(
            "Authentication Required",
            "Please login to view your wallet",
          );
          router.replace("/(auth)/login");
          return;
        }

        if (!userData.user) {
          console.log("No user logged in via auth");
          Alert.alert(
            "Authentication Required",
            "Please login to view your wallet",
          );
          router.replace("/(auth)/login");
          return;
        }

        userId = userData.user.id;
        console.log("Using auth user ID:", userId);
      }

      if (!userId) {
        Alert.alert(
          "Authentication Required",
          "Please login to view your wallet",
        );
        router.replace("/(auth)/login");
        return;
      }

      // Get or create user's wallet
      let walletData: Wallet | null = null;

      // First try to get existing wallet
      const { data: existingWallet, error: walletError } = await supabase
        .from("wallets")
        .select("*")
        .eq("owner_id", userId)
        .single();

      if (walletError && walletError.code === "PGRST116") {
        // Wallet doesn't exist, create one
        console.log("Creating new wallet for user:", userId);
        const { data: newWallet, error: createError } = await supabase
          .from("wallets")
          .insert({
            owner_id: userId,
            balance: 0,
            updated_at: new Date().toISOString(),
          })
          .select()
          .single();

        if (createError) {
          console.error("Error creating wallet:", createError);
          Alert.alert("Error", "Failed to create wallet");
          return;
        }

        walletData = newWallet;
        setWallet(newWallet);
        setBalance(newWallet.balance || 0);
      } else if (walletError) {
        console.error("Error fetching wallet:", walletError);
        Alert.alert("Error", "Failed to load wallet");
        return;
      } else if (existingWallet) {
        walletData = existingWallet;
        setWallet(existingWallet);
        setBalance(existingWallet.balance || 0);
      }

      // Only fetch transactions if we have a wallet
      if (walletData) {
        const { data: transactionsData, error: transactionsError } =
          await supabase
            .from("transactions")
            .select("*")
            .eq("wallet_id", walletData.id)
            .order("created_at", { ascending: false })
            .limit(20);

        if (transactionsError) {
          console.error("Error fetching transactions:", transactionsError);
        } else if (transactionsData) {
          setTransactions(transactionsData as Transaction[]);
        }
      } else {
        setTransactions([]);
      }
    } catch (error) {
      console.error("Error fetching wallet data:", error);
      Alert.alert("Error", "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      const now = new Date();
      const diffTime = Math.abs(now.getTime() - date.getTime());
      const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays === 0) {
        return "Today";
      } else if (diffDays === 1) {
        return "Yesterday";
      } else if (diffDays < 7) {
        return `${diffDays} days ago`;
      } else {
        return date.toLocaleDateString("en-PH", {
          month: "short",
          day: "numeric",
          year: "numeric",
        });
      }
    } catch (error) {
      return "Unknown date";
    }
  };

  const formatTime = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleTimeString("en-PH", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
    } catch (error) {
      return "Unknown time";
    }
  };

  const getTransactionIcon = (type: string, description: string): any => {
    if (
      description?.toLowerCase().includes("ride") ||
      description?.toLowerCase().includes("trip")
    ) {
      return "car";
    } else if (description?.toLowerCase().includes("tour")) {
      return "map";
    } else if (
      description?.toLowerCase().includes("topup") ||
      description?.toLowerCase().includes("deposit") ||
      description?.toLowerCase().includes("welcome bonus")
    ) {
      return "credit-card";
    } else if (description?.toLowerCase().includes("refund")) {
      return "refresh";
    } else if (
      description?.toLowerCase().includes("cash") ||
      description?.toLowerCase().includes("commission") ||
      description?.toLowerCase().includes("earnings")
    ) {
      return "money";
    } else if (type === "topup" || type === "earnings") {
      return "arrow-down";
    } else if (type === "payment" || type === "fee") {
      return "arrow-up";
    }
    return type === "topup" || type === "earnings" ? "arrow-down" : "arrow-up";
  };

  const getTransactionColor = (type: string) => {
    if (type === "topup" || type === "earnings" || type === "refund") {
      return successGreen;
    } else {
      return warningRed;
    }
  };

  const handleTopUp = async () => {
    Alert.alert(
      "Coming Soon",
      "Wallet top-up feature will be available soon!",
      [{ text: "OK" }],
    );
  };

  const handleWithdraw = async () => {
    Alert.alert("Coming Soon", "Withdraw feature will be available soon!", [
      { text: "OK" },
    ]);
  };

  const handleTransfer = async () => {
    Alert.alert("Coming Soon", "Transfer feature will be available soon!", [
      { text: "OK" },
    ]);
  };

  // Calculate total income and expenses
  const totalIncome = transactions
    .filter(
      (t) => t.type === "topup" || t.type === "earnings" || t.type === "refund",
    )
    .reduce((acc, t) => acc + (parseFloat(t.amount?.toString()) || 0), 0);

  const totalExpenses = transactions
    .filter((t) => t.type === "payment" || t.type === "fee")
    .reduce((acc, t) => acc + (parseFloat(t.amount?.toString()) || 0), 0);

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
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={24} color={white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Wallet</Text>
          <Text style={styles.headerSubtitle}>
            Manage your funds and transactions
          </Text>
        </View>

        {/* Main Content */}
        <View style={styles.mainContent}>
          {/* Balance Card */}
          <LinearGradient
            colors={[tealLight, tropicalTeal]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.balanceCard}
          >
            <View style={styles.balanceHeader}>
              <View style={styles.balanceIcon}>
                <FontAwesome name="credit-card" size={28} color={white} />
              </View>
              <View style={styles.balanceInfo}>
                <Text style={styles.balanceLabel}>Available Balance</Text>
                <Text style={styles.balanceAmount}>₱{balance.toFixed(2)}</Text>
              </View>
            </View>

            <View style={styles.actionButtons}>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={handleTopUp}
              >
                <View
                  style={[
                    styles.actionIcon,
                    { backgroundColor: "rgba(255, 255, 255, 0.2)" },
                  ]}
                >
                  <FontAwesome name="plus" size={20} color={white} />
                </View>
                <Text style={styles.actionText}>Add Money</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionButton}
                onPress={handleWithdraw}
              >
                <View
                  style={[
                    styles.actionIcon,
                    { backgroundColor: "rgba(255, 255, 255, 0.2)" },
                  ]}
                >
                  <FontAwesome name="money" size={20} color={white} />
                </View>
                <Text style={styles.actionText}>Withdraw</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionButton}
                onPress={handleTransfer}
              >
                <View
                  style={[
                    styles.actionIcon,
                    { backgroundColor: "rgba(255, 255, 255, 0.2)" },
                  ]}
                >
                  <FontAwesome name="exchange" size={20} color={white} />
                </View>
                <Text style={styles.actionText}>Transfer</Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>

          {/* Quick Stats */}
          <View style={styles.statsContainer}>
            <View style={styles.statCard}>
              <FontAwesome name="arrow-down" size={20} color={successGreen} />
              <View style={styles.statContent}>
                <Text style={styles.statNumber}>₱{totalIncome.toFixed(2)}</Text>
                <Text style={styles.statLabel}>Total Income</Text>
              </View>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statCard}>
              <FontAwesome name="arrow-up" size={20} color={warningRed} />
              <View style={styles.statContent}>
                <Text style={styles.statNumber}>
                  ₱{totalExpenses.toFixed(2)}
                </Text>
                <Text style={styles.statLabel}>Total Expenses</Text>
              </View>
            </View>
          </View>

          {/* Recent Transactions */}
          <View style={styles.transactionsSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recent Transactions</Text>
              <TouchableOpacity
                onPress={() =>
                  Alert.alert(
                    "Info",
                    "View all transactions feature coming soon",
                  )
                }
              >
                <Text style={styles.viewAll}>View All →</Text>
              </TouchableOpacity>
            </View>

            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator color={oceanBlue} size="large" />
                <Text style={styles.loadingText}>Loading transactions...</Text>
              </View>
            ) : transactions.length > 0 ? (
              <FlatList
                data={transactions}
                keyExtractor={(item) => item.id}
                scrollEnabled={false}
                contentContainerStyle={styles.transactionsList}
                renderItem={({ item }) => {
                  const isCredit =
                    item.type === "topup" ||
                    item.type === "earnings" ||
                    item.type === "refund";
                  const amountColor = isCredit ? successGreen : warningRed;
                  const transactionType =
                    item.type?.charAt(0).toUpperCase() + item.type?.slice(1);

                  return (
                    <TouchableOpacity
                      style={styles.transactionItem}
                      activeOpacity={0.9}
                      onPress={() =>
                        Alert.alert(
                          "Transaction Details",
                          `Amount: ₱${parseFloat(item.amount?.toString() || "0").toFixed(2)}\n` +
                            `Type: ${transactionType}\n` +
                            `Description: ${item.description || "No description"}\n` +
                            `Date: ${formatDate(item.created_at)} at ${formatTime(item.created_at)}`,
                        )
                      }
                    >
                      <View
                        style={[
                          styles.transactionIcon,
                          {
                            backgroundColor: isCredit
                              ? "rgba(16, 185, 129, 0.1)"
                              : "rgba(239, 68, 68, 0.1)",
                          },
                        ]}
                      >
                        <FontAwesome
                          name={getTransactionIcon(item.type, item.description)}
                          size={18}
                          color={amountColor}
                        />
                      </View>

                      <View style={styles.transactionInfo}>
                        <Text
                          style={styles.transactionDescription}
                          numberOfLines={2}
                        >
                          {item.description || transactionType}
                        </Text>
                        <Text style={styles.transactionTime}>
                          {formatDate(item.created_at)} •{" "}
                          {formatTime(item.created_at)}
                        </Text>
                      </View>

                      <View style={styles.transactionAmountContainer}>
                        <Text
                          style={[
                            styles.transactionAmount,
                            { color: amountColor },
                          ]}
                        >
                          {isCredit ? "+" : "-"}₱
                          {parseFloat(item.amount?.toString() || "0").toFixed(
                            2,
                          )}
                        </Text>
                        <View
                          style={[
                            styles.transactionTypeBadge,
                            {
                              backgroundColor: isCredit
                                ? "rgba(16, 185, 129, 0.1)"
                                : "rgba(239, 68, 68, 0.1)",
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.transactionTypeText,
                              { color: amountColor },
                            ]}
                          >
                            {transactionType}
                          </Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                }}
              />
            ) : (
              <View style={styles.emptyState}>
                <View style={styles.emptyIcon}>
                  <FontAwesome name="credit-card" size={50} color="#E2E8F0" />
                </View>
                <Text style={styles.emptyTitle}>No transactions yet</Text>
                <Text style={styles.emptyText}>
                  Your transaction history will appear here
                </Text>
                <TouchableOpacity
                  style={styles.refreshButton}
                  onPress={fetchWalletData}
                >
                  <FontAwesome name="refresh" size={16} color={oceanBlue} />
                  <Text style={styles.refreshButtonText}>Refresh</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Help Section */}
          <View style={styles.helpCard}>
            <View style={styles.helpIcon}>
              <FontAwesome name="question-circle" size={28} color={oceanBlue} />
            </View>
            <View style={styles.helpContent}>
              <Text style={styles.helpTitle}>Need Help?</Text>
              <Text style={styles.helpText}>
                Having issues with your wallet? Contact our support team for
                assistance.
              </Text>
              <TouchableOpacity
                style={styles.helpButton}
                onPress={() =>
                  Alert.alert(
                    "Support",
                    "Contact support at: support@tripgabay.com",
                  )
                }
              >
                <FontAwesome name="headphones" size={16} color={white} />
                <Text style={styles.helpButtonText}>Contact Support</Text>
              </TouchableOpacity>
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
  header: {
    paddingTop: 80,
    paddingHorizontal: 24,
    paddingBottom: 30,
    backgroundColor: "transparent",
    alignItems: "center",
  },
  backButton: {
    position: "absolute",
    top: 80,
    left: 24,
    zIndex: 10,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 12,
    padding: 8,
  },
  headerTitle: {
    fontSize: 36,
    fontWeight: "800",
    color: white,
    textAlign: "center",
    marginBottom: 8,
    textShadowColor: "rgba(0, 0, 0, 0.2)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  headerSubtitle: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.9)",
    textAlign: "center",
  },
  mainContent: {
    backgroundColor: white,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    paddingTop: 30,
    paddingBottom: 20,
    minHeight: 800,
  },
  balanceCard: {
    marginHorizontal: 20,
    marginBottom: 25,
    padding: 25,
    borderRadius: 24,
    shadowColor: tropicalTeal,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 10,
  },
  balanceHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 25,
    backgroundColor: "transparent",
  },
  balanceIcon: {
    width: 70,
    height: 70,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 20,
  },
  balanceInfo: {
    flex: 1,
    backgroundColor: "transparent",
  },
  balanceLabel: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.9)",
    marginBottom: 4,
    fontWeight: "600",
  },
  balanceAmount: {
    fontSize: 42,
    fontWeight: "800",
    color: white,
  },
  actionButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "transparent",
  },
  actionButton: {
    alignItems: "center",
    flex: 1,
    marginHorizontal: 5,
  },
  actionIcon: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  actionText: {
    fontSize: 12,
    color: white,
    fontWeight: "600",
    textAlign: "center",
  },
  statsContainer: {
    flexDirection: "row",
    backgroundColor: lightGray,
    marginHorizontal: 20,
    marginBottom: 25,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  statCard: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  statContent: {
    marginLeft: 15,
    backgroundColor: "transparent",
  },
  statNumber: {
    fontSize: 20,
    fontWeight: "800",
    color: deepNavy,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: "#64748B",
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: "#E2E8F0",
    marginHorizontal: 20,
  },
  transactionsSection: {
    paddingHorizontal: 20,
    marginBottom: 25,
    backgroundColor: "transparent",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
    backgroundColor: "transparent",
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: deepNavy,
  },
  viewAll: {
    color: oceanBlue,
    fontSize: 14,
    fontWeight: "600",
  },
  loadingContainer: {
    alignItems: "center",
    paddingVertical: 40,
    backgroundColor: "transparent",
  },
  loadingText: {
    fontSize: 14,
    color: "#64748B",
    marginTop: 12,
  },
  transactionsList: {
    paddingBottom: 10,
  },
  transactionItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: lightGray,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  transactionIcon: {
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 15,
  },
  transactionInfo: {
    flex: 1,
    backgroundColor: "transparent",
  },
  transactionDescription: {
    fontSize: 15,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 4,
  },
  transactionTime: {
    fontSize: 12,
    color: "#64748B",
  },
  transactionAmountContainer: {
    alignItems: "flex-end",
    backgroundColor: "transparent",
  },
  transactionAmount: {
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 6,
  },
  transactionTypeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  transactionTypeText: {
    fontSize: 10,
    fontWeight: "700",
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 50,
    backgroundColor: lightGray,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "#E2E8F0",
    borderStyle: "dashed",
  },
  emptyIcon: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: white,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: "#64748B",
    textAlign: "center",
    paddingHorizontal: 40,
    marginBottom: 20,
  },
  refreshButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: lightGray,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  refreshButtonText: {
    color: oceanBlue,
    fontSize: 14,
    fontWeight: "700",
    marginLeft: 8,
  },
  helpCard: {
    flexDirection: "row",
    backgroundColor: lightGray,
    marginHorizontal: 20,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  helpIcon: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: "rgba(26, 115, 232, 0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  helpContent: {
    flex: 1,
    backgroundColor: "transparent",
  },
  helpTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 8,
  },
  helpText: {
    fontSize: 14,
    color: "#64748B",
    lineHeight: 20,
    marginBottom: 16,
  },
  helpButton: {
    backgroundColor: oceanBlue,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    alignSelf: "flex-start",
  },
  helpButtonText: {
    color: white,
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 8,
  },
  spacer: {
    height: 40,
    backgroundColor: "transparent",
  },
});
