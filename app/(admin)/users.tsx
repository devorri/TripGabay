import { Text, View } from "@/components/Themed";
import { supabase } from "@/lib/supabase";
import { FontAwesome, Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Dimensions,
    Modal,
    RefreshControl,
    ScrollView,
    StyleSheet,
    TextInput,
    TouchableOpacity,
} from "react-native";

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
const tourismPurple = "#8B5CF6";
const errorRed = "#EF4444";

const { width } = Dimensions.get("window");

interface User {
  id: string;
  full_name: string;
  phone_number: string;
  email: string;
  role: "customer" | "driver" | "admin";
  is_verified: boolean;
  created_at: string;
  profile_photo_url?: string;
  driver_details?: {
    current_toda?: string;
    vehicle_type?: string;
    tourism_pass?: boolean;
    tourism_pass_verified?: boolean;
    is_available?: boolean;
  };
  wallet?: {
    balance: number;
  };
}

// Type for FontAwesome icon names
type FontAwesomeName = React.ComponentProps<typeof FontAwesome>["name"];

export default function AdminUsersScreen() {
  const [users, setUsers] = useState<User[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<
    "all" | "customer" | "driver" | "admin"
  >("all");
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editForm, setEditForm] = useState({
    full_name: "",
    email: "",
    phone_number: "",
    role: "" as "customer" | "driver" | "admin",
  });
  const [editing, setEditing] = useState(false);
  const router = useRouter();

  useEffect(() => {
    fetchUsers();
  }, []);

  useEffect(() => {
    filterUsers();
  }, [users, searchQuery, roleFilter]);

  async function fetchUsers() {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select(
          `
        id,
        full_name,
        phone_number,
        email,
        role,
        is_verified,
        created_at,
        profile_photo_url,
        driver_details!driver_details_id_fkey (
          current_toda,
          vehicle_type,
          tourism_pass,
          tourism_pass_verified,
          is_available
        ),
        wallets (
          balance
        )
      `,
        )
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching users:", error);
        Alert.alert("Error", "Failed to load users");
        return;
      }

      const formattedUsers: User[] = (data || []).map((user: any) => ({
        id: user.id,
        full_name: user.full_name,
        phone_number: user.phone_number,
        email: user.email || "",
        role: user.role,
        is_verified: user.is_verified,
        created_at: user.created_at,
        profile_photo_url: user.profile_photo_url,
        driver_details: user.driver_details
          ? {
              current_toda: user.driver_details[0]?.current_toda,
              vehicle_type: user.driver_details[0]?.vehicle_type,
              tourism_pass: user.driver_details[0]?.tourism_pass,
              tourism_pass_verified:
                user.driver_details[0]?.tourism_pass_verified,
              is_available: user.driver_details[0]?.is_available,
            }
          : undefined,
        wallet: user.wallets
          ? { balance: user.wallets[0]?.balance || 0 }
          : { balance: 0 },
      }));

      setUsers(formattedUsers);
    } catch (error) {
      console.error("Error:", error);
      Alert.alert("Error", "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  function filterUsers() {
    let filtered = users;

    // Apply role filter
    if (roleFilter !== "all") {
      filtered = filtered.filter((user) => user.role === roleFilter);
    }

    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (user) =>
          user.full_name.toLowerCase().includes(query) ||
          user.email.toLowerCase().includes(query) ||
          user.phone_number.includes(query),
      );
    }

    setFilteredUsers(filtered);
  }

  function getRoleColor(role: string) {
    switch (role) {
      case "admin":
        return errorRed;
      case "driver":
        return tropicalTeal;
      case "customer":
      default:
        return oceanBlue;
    }
  }

  function getRoleIcon(role: string): FontAwesomeName {
    switch (role) {
      case "admin":
        return "shield";
      case "driver":
        return "car";
      case "customer":
      default:
        return "user";
    }
  }

  function openUserDetails(user: User) {
    setSelectedUser(user);
    setModalVisible(true);
  }

  function openEditUser(user: User) {
    setSelectedUser(user);
    setEditForm({
      full_name: user.full_name,
      email: user.email,
      phone_number: user.phone_number,
      role: user.role,
    });
    setEditModalVisible(true);
  }

  async function updateUser() {
    if (!selectedUser) return;

    setEditing(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: editForm.full_name,
          email: editForm.email,
          phone_number: editForm.phone_number,
          role: editForm.role,
        })
        .eq("id", selectedUser.id);

      if (error) throw error;

      Alert.alert("Success", "User updated successfully!", [
        {
          text: "OK",
          onPress: () => {
            setEditModalVisible(false);
            fetchUsers();
          },
        },
      ]);
    } catch (error) {
      console.error("Error updating user:", error);
      Alert.alert("Error", "Failed to update user");
    } finally {
      setEditing(false);
    }
  }

  async function toggleUserVerification(user: User) {
    Alert.alert(
      user.is_verified ? "Unverify User" : "Verify User",
      `Are you sure you want to ${user.is_verified ? "unverify" : "verify"} ${user.full_name}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: user.is_verified ? "Unverify" : "Verify",
          style: user.is_verified ? "destructive" : "default",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("profiles")
                .update({ is_verified: !user.is_verified })
                .eq("id", user.id);

              if (error) throw error;

              Alert.alert(
                "Success",
                `User ${user.is_verified ? "unverified" : "verified"}!`,
                [{ text: "OK", onPress: () => fetchUsers() }],
              );
            } catch (error) {
              console.error("Error updating verification:", error);
              Alert.alert("Error", "Failed to update verification");
            }
          },
        },
      ],
    );
  }

  async function deleteUser(user: User) {
    Alert.alert(
      "Delete User",
      `Are you sure you want to delete ${user.full_name}? This action cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              // Delete driver details first if user is a driver
              if (user.role === "driver") {
                await supabase
                  .from("driver_details")
                  .delete()
                  .eq("id", user.id);
              }

              // Delete wallet
              await supabase.from("wallets").delete().eq("owner_id", user.id);

              // Delete profile
              const { error } = await supabase
                .from("profiles")
                .delete()
                .eq("id", user.id);

              if (error) throw error;

              Alert.alert("Success", "User deleted successfully!", [
                { text: "OK", onPress: () => fetchUsers() },
              ]);
            } catch (error) {
              console.error("Error deleting user:", error);
              Alert.alert("Error", "Failed to delete user");
            }
          },
        },
      ],
    );
  }

  function getStats() {
    const totalUsers = users.length;
    const customers = users.filter((u) => u.role === "customer").length;
    const drivers = users.filter((u) => u.role === "driver").length;
    const admins = users.filter((u) => u.role === "admin").length;
    const verified = users.filter((u) => u.is_verified).length;

    return { totalUsers, customers, drivers, admins, verified };
  }

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    fetchUsers().then(() => setRefreshing(false));
  }, []);

  const stats = getStats();

  const FilterButton = ({ label, value, active }: any) => (
    <TouchableOpacity
      style={[styles.filterButton, active && styles.filterButtonActive]}
      onPress={() => setRoleFilter(value)}
    >
      <Text
        style={[
          styles.filterButtonText,
          active && styles.filterButtonTextActive,
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );

  const StatCard = ({ icon, value, label, color }: any) => (
    <View
      style={[
        styles.statCard,
        { backgroundColor: `${color}15`, borderColor: `${color}30` },
      ]}
    >
      <FontAwesome name={icon as FontAwesomeName} size={20} color={color} />
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );

  const UserCard = ({ user }: { user: User }) => (
    <TouchableOpacity
      style={styles.userCard}
      onPress={() => openUserDetails(user)}
      activeOpacity={0.7}
    >
      <View style={styles.userHeader}>
        <View style={styles.userAvatar}>
          {user.profile_photo_url ? (
            <View
              style={[
                styles.avatarIcon,
                { backgroundColor: getRoleColor(user.role) },
              ]}
            >
              <FontAwesome name="user" size={20} color={white} />
            </View>
          ) : (
            <FontAwesome
              name={getRoleIcon(user.role)}
              size={24}
              color={getRoleColor(user.role)}
            />
          )}
        </View>
        <View style={styles.userInfo}>
          <Text style={styles.userName} numberOfLines={1}>
            {user.full_name}
          </Text>
          <Text style={styles.userContact} numberOfLines={1}>
            {user.phone_number} {user.email ? `• ${user.email}` : ""}
          </Text>
          <View style={styles.userMeta}>
            <View
              style={[
                styles.roleBadge,
                { backgroundColor: getRoleColor(user.role) },
              ]}
            >
              <Text style={styles.roleText}>{user.role.toUpperCase()}</Text>
            </View>
            {!user.is_verified && (
              <View style={styles.unverifiedBadge}>
                <Ionicons name="warning" size={10} color={sunshineYellow} />
                <Text style={styles.unverifiedText}>Unverified</Text>
              </View>
            )}
            {user.driver_details?.tourism_pass_verified && (
              <View style={styles.tourismBadge}>
                <FontAwesome name="star" size={10} color={white} />
                <Text style={styles.tourismText}>Tour Guide</Text>
              </View>
            )}
          </View>
        </View>
        <View style={styles.userBalance}>
          <Text style={styles.balanceLabel}>Balance</Text>
          <Text style={styles.balanceAmount}>
            ₱{user.wallet?.balance.toFixed(2)}
          </Text>
        </View>
      </View>

      <View style={styles.userFooter}>
        <Text style={styles.joinedDate}>
          Joined: {new Date(user.created_at).toLocaleDateString()}
        </Text>
        <View style={styles.userActions}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={(e) => {
              e.stopPropagation();
              openEditUser(user);
            }}
          >
            <Ionicons name="create" size={16} color={oceanBlue} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={(e) => {
              e.stopPropagation();
              toggleUserVerification(user);
            }}
          >
            <Ionicons
              name={user.is_verified ? "checkmark-circle" : "close-circle"}
              size={16}
              color={user.is_verified ? lushGreen : sunshineYellow}
            />
          </TouchableOpacity>
          {user.role !== "admin" && (
            <TouchableOpacity
              style={[
                styles.actionButton,
                { backgroundColor: `${errorRed}15` },
              ]}
              onPress={(e) => {
                e.stopPropagation();
                deleteUser(user);
              }}
            >
              <Ionicons name="trash" size={16} color={errorRed} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );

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
          <View style={styles.headerTextContainer}>
            <Text style={styles.greeting}>User Management 👥</Text>
            <Text style={styles.subtitle}>
              Manage all users, drivers, and administrators
            </Text>
          </View>

          {/* Quick Stats */}
          <View style={styles.statsContainer}>
            <StatCard
              icon="users"
              value={stats.totalUsers}
              label="Total"
              color={oceanBlue}
            />
            <StatCard
              icon="user"
              value={stats.customers}
              label="Customers"
              color={tropicalTeal}
            />
            <StatCard
              icon="car"
              value={stats.drivers}
              label="Drivers"
              color={lushGreen}
            />
            <StatCard
              icon="shield"
              value={stats.admins}
              label="Admins"
              color={errorRed}
            />
          </View>
        </View>

        {/* Main Content */}
        <View style={styles.mainContent}>
          {/* Search and Filters */}
          <View style={styles.filtersSection}>
            <View style={styles.searchContainer}>
              <Ionicons
                name="search"
                size={20}
                color="#94A3B8"
                style={styles.searchIcon}
              />
              <TextInput
                style={styles.searchInput}
                placeholder="Search users by name, phone, or email..."
                placeholderTextColor="#94A3B8"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery ? (
                <TouchableOpacity onPress={() => setSearchQuery("")}>
                  <Ionicons name="close-circle" size={20} color="#94A3B8" />
                </TouchableOpacity>
              ) : null}
            </View>

            <View style={styles.filterRow}>
              <FilterButton
                label="All"
                value="all"
                active={roleFilter === "all"}
              />
              <FilterButton
                label="Customers"
                value="customer"
                active={roleFilter === "customer"}
              />
              <FilterButton
                label="Drivers"
                value="driver"
                active={roleFilter === "driver"}
              />
              <FilterButton
                label="Admins"
                value="admin"
                active={roleFilter === "admin"}
              />
            </View>
          </View>

          {/* Users List */}
          <View style={styles.usersSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                {filteredUsers.length}{" "}
                {roleFilter === "all" ? "Users" : roleFilter + "s"}
              </Text>
            </View>

            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={oceanBlue} />
                <Text style={styles.loadingText}>Loading users...</Text>
              </View>
            ) : filteredUsers.length > 0 ? (
              filteredUsers.map((user) => (
                <UserCard key={user.id} user={user} />
              ))
            ) : (
              <View style={styles.emptyState}>
                <FontAwesome name="user-times" size={70} color={lightGray} />
                <Text style={styles.emptyTitle}>No Users Found</Text>
                <Text style={styles.emptySubtitle}>
                  {searchQuery
                    ? "No users match your search criteria"
                    : roleFilter !== "all"
                      ? `No ${roleFilter}s found`
                      : "No users in the system yet"}
                </Text>
                <TouchableOpacity
                  style={styles.refreshBtn}
                  onPress={fetchUsers}
                >
                  <FontAwesome name="refresh" size={16} color={oceanBlue} />
                  <Text style={styles.refreshText}>Refresh</Text>
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.spacer} />
          </View>
        </View>
      </ScrollView>

      {/* User Details Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            {selectedUser && (
              <>
                <View style={styles.modalHeader}>
                  <View style={styles.modalAvatar}>
                    <FontAwesome
                      name={getRoleIcon(selectedUser.role)}
                      size={40}
                      color={white}
                    />
                  </View>
                  <Text style={styles.modalUserName}>
                    {selectedUser.full_name}
                  </Text>
                  <View
                    style={[
                      styles.modalRoleBadge,
                      { backgroundColor: getRoleColor(selectedUser.role) },
                    ]}
                  >
                    <Text style={styles.modalRoleText}>
                      {selectedUser.role.toUpperCase()}
                    </Text>
                  </View>
                </View>

                <View style={styles.modalDetails}>
                  <View style={styles.detailRow}>
                    <Ionicons name="call" size={16} color="#64748B" />
                    <Text style={styles.detailLabel}>Phone:</Text>
                    <Text style={styles.detailValue}>
                      {selectedUser.phone_number}
                    </Text>
                  </View>
                  {selectedUser.email && (
                    <View style={styles.detailRow}>
                      <Ionicons name="mail" size={16} color="#64748B" />
                      <Text style={styles.detailLabel}>Email:</Text>
                      <Text style={styles.detailValue}>
                        {selectedUser.email}
                      </Text>
                    </View>
                  )}
                  <View style={styles.detailRow}>
                    <Ionicons name="calendar" size={16} color="#64748B" />
                    <Text style={styles.detailLabel}>Joined:</Text>
                    <Text style={styles.detailValue}>
                      {new Date(selectedUser.created_at).toLocaleDateString()}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Ionicons name="wallet" size={16} color="#64748B" />
                    <Text style={styles.detailLabel}>Balance:</Text>
                    <Text
                      style={[
                        styles.detailValue,
                        { color: lushGreen, fontWeight: "700" },
                      ]}
                    >
                      ₱{selectedUser.wallet?.balance.toFixed(2)}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Ionicons
                      name="shield-checkmark"
                      size={16}
                      color="#64748B"
                    />
                    <Text style={styles.detailLabel}>Status:</Text>
                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor: selectedUser.is_verified
                            ? `${lushGreen}20`
                            : `${sunshineYellow}20`,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          {
                            color: selectedUser.is_verified
                              ? lushGreen
                              : sunshineYellow,
                          },
                        ]}
                      >
                        {selectedUser.is_verified ? "Verified" : "Unverified"}
                      </Text>
                    </View>
                  </View>

                  {/* Driver Specific Details */}
                  {selectedUser.role === "driver" &&
                    selectedUser.driver_details && (
                      <>
                        <View style={styles.sectionDivider} />
                        <Text style={styles.driverSectionTitle}>
                          Driver Information
                        </Text>
                        {selectedUser.driver_details.current_toda && (
                          <View style={styles.detailRow}>
                            <Ionicons
                              name="location"
                              size={16}
                              color="#64748B"
                            />
                            <Text style={styles.detailLabel}>TODA:</Text>
                            <Text style={styles.detailValue}>
                              {selectedUser.driver_details.current_toda}
                            </Text>
                          </View>
                        )}
                        {selectedUser.driver_details.vehicle_type && (
                          <View style={styles.detailRow}>
                            <Ionicons name="car" size={16} color="#64748B" />
                            <Text style={styles.detailLabel}>Vehicle:</Text>
                            <Text style={styles.detailValue}>
                              {selectedUser.driver_details.vehicle_type}
                            </Text>
                          </View>
                        )}
                        {selectedUser.driver_details.tourism_pass && (
                          <View style={styles.detailRow}>
                            <Ionicons name="star" size={16} color="#64748B" />
                            <Text style={styles.detailLabel}>
                              Tourism Pass:
                            </Text>
                            <View
                              style={[
                                styles.statusBadge,
                                {
                                  backgroundColor: selectedUser.driver_details
                                    .tourism_pass_verified
                                    ? `${tourismPurple}20`
                                    : `${sunshineYellow}20`,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.statusText,
                                  {
                                    color: selectedUser.driver_details
                                      .tourism_pass_verified
                                      ? tourismPurple
                                      : sunshineYellow,
                                  },
                                ]}
                              >
                                {selectedUser.driver_details
                                  .tourism_pass_verified
                                  ? "Verified"
                                  : "Pending"}
                              </Text>
                            </View>
                          </View>
                        )}
                      </>
                    )}
                </View>

                <View style={styles.modalButtons}>
                  <TouchableOpacity
                    style={[styles.modalButton, styles.editButton]}
                    onPress={() => {
                      setModalVisible(false);
                      openEditUser(selectedUser);
                    }}
                  >
                    <Ionicons name="create" size={18} color={oceanBlue} />
                    <Text style={styles.editButtonText}>Edit User</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.modalButton, styles.closeButton]}
                    onPress={() => setModalVisible(false)}
                  >
                    <Text style={styles.closeButtonText}>Close</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* Edit User Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={editModalVisible}
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Edit User</Text>

            <View style={styles.editForm}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Full Name</Text>
                <TextInput
                  style={styles.textInput}
                  value={editForm.full_name}
                  onChangeText={(text) =>
                    setEditForm({ ...editForm, full_name: text })
                  }
                  placeholder="Enter full name"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Email</Text>
                <TextInput
                  style={styles.textInput}
                  value={editForm.email}
                  onChangeText={(text) =>
                    setEditForm({ ...editForm, email: text })
                  }
                  placeholder="Enter email address"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Phone Number</Text>
                <TextInput
                  style={styles.textInput}
                  value={editForm.phone_number}
                  onChangeText={(text) =>
                    setEditForm({ ...editForm, phone_number: text })
                  }
                  placeholder="Enter phone number"
                  keyboardType="phone-pad"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Role</Text>
                <View style={styles.roleOptions}>
                  {["customer", "driver", "admin"].map((role) => (
                    <TouchableOpacity
                      key={role}
                      style={[
                        styles.roleOption,
                        editForm.role === role && {
                          backgroundColor: getRoleColor(role),
                          borderColor: getRoleColor(role),
                        },
                      ]}
                      onPress={() =>
                        setEditForm({ ...editForm, role: role as any })
                      }
                    >
                      <FontAwesome
                        name={getRoleIcon(role)}
                        size={16}
                        color={
                          editForm.role === role ? white : getRoleColor(role)
                        }
                      />
                      <Text
                        style={[
                          styles.roleOptionText,
                          editForm.role === role && { color: white },
                        ]}
                      >
                        {role.charAt(0).toUpperCase() + role.slice(1)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setEditModalVisible(false)}
                disabled={editing}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.saveButton]}
                onPress={updateUser}
                disabled={editing}
              >
                {editing ? (
                  <ActivityIndicator size="small" color={white} />
                ) : (
                  <>
                    <Ionicons name="checkmark" size={18} color={white} />
                    <Text style={styles.saveButtonText}>Save Changes</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  headerSection: {
    paddingTop: 60,
    paddingBottom: 40,
    paddingHorizontal: 24,
    backgroundColor: "transparent",
  },
  headerTextContainer: {
    backgroundColor: "transparent",
    alignItems: "center",
    marginBottom: 30,
  },
  greeting: {
    fontSize: 36,
    fontWeight: "800",
    color: white,
    marginBottom: 12,
    textAlign: "center",
    textShadowColor: "rgba(0, 0, 0, 0.2)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  subtitle: {
    fontSize: 18,
    color: white,
    lineHeight: 24,
    textAlign: "center",
    opacity: 0.95,
    fontWeight: "500",
  },
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "transparent",
    gap: 12,
  },
  statCard: {
    flex: 1,
    alignItems: "center",
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
  },
  statValue: {
    fontSize: 20,
    fontWeight: "800",
    marginTop: 8,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: white,
    fontWeight: "600",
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
  filtersSection: {
    paddingHorizontal: 20,
    marginBottom: 20,
    backgroundColor: "transparent",
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: lightGray,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: deepNavy,
    padding: 0,
  },
  filterRow: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: "transparent",
  },
  filterButton: {
    backgroundColor: lightGray,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  filterButtonActive: {
    backgroundColor: oceanBlue,
    borderColor: oceanBlue,
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: deepNavy,
  },
  filterButtonTextActive: {
    color: white,
  },
  usersSection: {
    paddingHorizontal: 20,
    backgroundColor: "transparent",
  },
  sectionHeader: {
    marginBottom: 20,
    backgroundColor: "transparent",
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: deepNavy,
  },
  loadingContainer: {
    alignItems: "center",
    justifyContent: "center",
    padding: 40,
    backgroundColor: "transparent",
  },
  loadingText: {
    fontSize: 16,
    color: deepNavy,
    marginTop: 16,
    fontWeight: "600",
  },
  userCard: {
    backgroundColor: lightGray,
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  userHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    backgroundColor: "transparent",
  },
  userAvatar: {
    marginRight: 16,
  },
  avatarIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
  },
  userInfo: {
    flex: 1,
    backgroundColor: "transparent",
  },
  userName: {
    fontSize: 18,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 4,
  },
  userContact: {
    fontSize: 14,
    color: "#64748B",
    marginBottom: 8,
  },
  userMeta: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    backgroundColor: "transparent",
  },
  roleBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  roleText: {
    color: white,
    fontSize: 11,
    fontWeight: "700",
  },
  unverifiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: `${sunshineYellow}20`,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  unverifiedText: {
    color: sunshineYellow,
    fontSize: 11,
    fontWeight: "700",
  },
  tourismBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: tourismPurple,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  tourismText: {
    color: white,
    fontSize: 11,
    fontWeight: "700",
  },
  userBalance: {
    alignItems: "flex-end",
    backgroundColor: "transparent",
  },
  balanceLabel: {
    fontSize: 12,
    color: "#64748B",
    marginBottom: 4,
  },
  balanceAmount: {
    fontSize: 18,
    fontWeight: "800",
    color: lushGreen,
  },
  userFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  joinedDate: {
    fontSize: 12,
    color: "#94A3B8",
  },
  userActions: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: "transparent",
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: lightGray,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 60,
    backgroundColor: "transparent",
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: deepNavy,
    marginTop: 20,
    marginBottom: 12,
  },
  emptySubtitle: {
    fontSize: 16,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 24,
  },
  refreshBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: lightGray,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  refreshText: {
    color: oceanBlue,
    fontSize: 14,
    fontWeight: "700",
    marginLeft: 8,
  },
  spacer: {
    height: 40,
    backgroundColor: "transparent",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContainer: {
    backgroundColor: white,
    borderRadius: 24,
    padding: 24,
    width: "100%",
    maxWidth: 500,
    maxHeight: "80%",
  },
  modalHeader: {
    alignItems: "center",
    marginBottom: 24,
    backgroundColor: "transparent",
  },
  modalAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: oceanBlue,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  modalUserName: {
    fontSize: 24,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 12,
    textAlign: "center",
  },
  modalRoleBadge: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
  },
  modalRoleText: {
    color: white,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  modalDetails: {
    backgroundColor: "transparent",
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    backgroundColor: "transparent",
  },
  detailLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#64748B",
    marginLeft: 12,
    marginRight: 8,
    minWidth: 60,
  },
  detailValue: {
    flex: 1,
    fontSize: 14,
    color: deepNavy,
    fontWeight: "500",
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "700",
  },
  sectionDivider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: 20,
  },
  driverSectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 16,
  },
  modalButtons: {
    flexDirection: "row",
    gap: 12,
    marginTop: 24,
    backgroundColor: "transparent",
  },
  modalButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  editButton: {
    backgroundColor: `${oceanBlue}15`,
    borderWidth: 2,
    borderColor: oceanBlue,
  },
  editButtonText: {
    color: oceanBlue,
    fontSize: 16,
    fontWeight: "700",
  },
  closeButton: {
    backgroundColor: lightGray,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  closeButtonText: {
    color: deepNavy,
    fontSize: 16,
    fontWeight: "700",
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 24,
    textAlign: "center",
  },
  editForm: {
    backgroundColor: "transparent",
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 20,
    backgroundColor: "transparent",
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: deepNavy,
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: lightGray,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#E2E8F0",
    padding: 16,
    fontSize: 16,
    color: deepNavy,
  },
  roleOptions: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: "transparent",
  },
  roleOption: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#E2E8F0",
    gap: 8,
  },
  roleOptionText: {
    fontSize: 14,
    fontWeight: "600",
  },
  cancelButton: {
    backgroundColor: lightGray,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  cancelButtonText: {
    color: deepNavy,
    fontSize: 16,
    fontWeight: "700",
  },
  saveButton: {
    backgroundColor: lushGreen,
    borderWidth: 2,
    borderColor: lushGreen,
  },
  saveButtonText: {
    color: white,
    fontSize: 16,
    fontWeight: "700",
  },
});
