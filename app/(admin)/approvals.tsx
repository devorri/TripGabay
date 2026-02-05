import { Text, View } from "@/components/Themed";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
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
const errorRed = "#EF4444";
const tourismPurple = "#8B5CF6";

const { width, height } = Dimensions.get("window");

export default function ApprovalsScreen() {
  const [pendingDrivers, setPendingDrivers] = useState<any[]>([]);
  const [pendingTourismPass, setPendingTourismPass] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [docModalVisible, setDocModalVisible] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState<any>(null);
  const [selectedDriverDocs, setSelectedDriverDocs] = useState<any>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [currentDocType, setCurrentDocType] = useState<string>("license");

  useEffect(() => {
    fetchPendingApprovals();
  }, []);

  async function fetchPendingApprovals() {
    setRefreshing(true);
    setLoading(true);
    try {
      // Fetch drivers who are NOT yet verified (standard verification)
      const { data: pendingDriversData, error: driversError } = await supabase
        .from("profiles")
        .select(
          `
        id, 
        full_name, 
        phone_number,
        email,
        is_verified,
        created_at,
        driver_details!driver_details_id_fkey (
          license_number,
          vehicle_type,
          plate_number,
          current_toda,
          license_photo_url,
          nbi_clearance_url,
          vehicle_photo_url,
          tourism_pass,
          tourism_pass_verified,
          tourism_pass_photo_url,
          is_available
        )
      `,
        )
        .eq("role", "driver")
        .eq("is_verified", false)
        .order("created_at", { ascending: false });

      if (driversError) {
        console.error("Error fetching pending drivers:", driversError);
      } else {
        setPendingDrivers(pendingDriversData || []);
      }

      // Fetch drivers with pending tourism pass verification
      // Use the specific one-to-one relationship: driver_details_id_fkey
      const { data: pendingTourismData, error: tourismError } = await supabase
        .from("driver_details")
        .select(
          `
        id,
        tourism_pass,
        tourism_pass_verified,
        tourism_pass_photo_url,
        license_number,
        vehicle_type,
        plate_number,
        current_toda,
        license_photo_url,
        nbi_clearance_url,
        vehicle_photo_url,
        is_available,
        profiles!driver_details_id_fkey (
          id,
          full_name,
          phone_number,
          email,
          is_verified,
          created_at
        )
      `,
        )
        .eq("profiles.is_verified", true)
        .eq("tourism_pass", true)
        .eq("tourism_pass_verified", false)
        .order("profiles(created_at)", { ascending: false });

      if (tourismError) {
        console.error("Error fetching pending tourism pass:", tourismError);
      } else {
        const formattedData = (pendingTourismData || []).map((item) => ({
          ...item.profiles,
          driver_details: {
            license_number: item.license_number,
            vehicle_type: item.vehicle_type,
            plate_number: item.plate_number,
            current_toda: item.current_toda,
            license_photo_url: item.license_photo_url,
            nbi_clearance_url: item.nbi_clearance_url,
            vehicle_photo_url: item.vehicle_photo_url,
            tourism_pass: item.tourism_pass,
            tourism_pass_verified: item.tourism_pass_verified,
            tourism_pass_photo_url: item.tourism_pass_photo_url,
            is_available: item.is_available,
          },
        }));

        setPendingTourismPass(formattedData);
      }
    } catch (error) {
      console.error("Error:", error);
      Alert.alert("Error", "Something went wrong");
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }

  async function approveDriver(driverId: string, name: string) {
    Alert.alert(
      "Approve Driver",
      `Are you sure you want to verify ${name} as a driver?\n\nThey will be able to accept standard rides immediately.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Approve",
          style: "default",
          onPress: async () => {
            try {
              // Update profile verification status
              const { error: profileError } = await supabase
                .from("profiles")
                .update({ is_verified: true })
                .eq("id", driverId);

              if (profileError) throw profileError;

              // Set driver as available
              const { error: driverError } = await supabase
                .from("driver_details")
                .update({ is_available: true })
                .eq("id", driverId);

              if (driverError) throw driverError;

              // Remove from pending list
              setPendingDrivers((prev) =>
                prev.filter((driver) => driver.id !== driverId),
              );

              Alert.alert(
                "✅ Approved!",
                `${name} has been verified as a driver.\n\nThey can now accept standard rides!`,
              );
            } catch (error) {
              console.error("Approve driver error:", error);
              Alert.alert("Error", "Failed to approve driver");
            }
          },
        },
      ],
    );
  }

  async function approveTourismPass(driverId: string, name: string) {
    Alert.alert(
      "Approve Tourism Pass",
      `Are you sure you want to approve ${name}'s Tourism Pass?\n\nThey will be able to accept TOUR PACKAGES.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Approve",
          style: "default",
          onPress: async () => {
            try {
              // Get admin user ID
              const { data: adminData } = await supabase.auth.getUser();
              const adminId = adminData.user?.id;

              const { error } = await supabase
                .from("driver_details")
                .update({
                  tourism_pass_verified: true,
                  tourism_pass_verified_at: new Date().toISOString(),
                  tourism_pass_verified_by: adminId,
                })
                .eq("id", driverId);

              if (error) throw error;

              // Immediately remove from pending list
              setPendingTourismPass((prev) =>
                prev.filter((driver) => driver.id !== driverId),
              );

              Alert.alert(
                "✅ Tourism Pass Approved!",
                `${name} can now accept tour package bookings!`,
              );
            } catch (error) {
              console.error("Approve tourism pass error:", error);
              Alert.alert("Error", "Failed to approve tourism pass");
            }
          },
        },
      ],
    );
  }

  function openRejectionModal(driver: any, type: "driver" | "tourism") {
    setSelectedDriver({ ...driver, type });
    setRejectionReason("");
    setModalVisible(true);
  }

  async function submitRejection() {
    if (!selectedDriver || !rejectionReason.trim()) {
      Alert.alert("Error", "Please provide a rejection reason");
      return;
    }

    try {
      if (selectedDriver.type === "driver") {
        // Reject driver application completely
        const { error: driverDetailsError } = await supabase
          .from("driver_details")
          .delete()
          .eq("id", selectedDriver.id);

        const { error: profileError } = await supabase
          .from("profiles")
          .update({ role: "customer" })
          .eq("id", selectedDriver.id);

        if (!driverDetailsError && !profileError) {
          // Remove from pending list
          setPendingDrivers((prev) =>
            prev.filter((driver) => driver.id !== selectedDriver.id),
          );

          Alert.alert(
            "❌ Rejected",
            `${selectedDriver.full_name}'s driver application has been rejected.\n\nReason: ${rejectionReason}`,
          );
          setModalVisible(false);
        }
      } else {
        // Reject only tourism pass (keep driver status)
        const { error } = await supabase
          .from("driver_details")
          .update({
            tourism_pass: false,
            tourism_pass_verified: false,
            tourism_pass_photo_url: null,
          })
          .eq("id", selectedDriver.id);

        if (!error) {
          // Remove from pending list
          setPendingTourismPass((prev) =>
            prev.filter((driver) => driver.id !== selectedDriver.id),
          );

          Alert.alert(
            "❌ Tourism Pass Rejected",
            `${selectedDriver.full_name}'s tourism pass has been rejected.\n\nReason: ${rejectionReason}\n\nThey can still accept standard rides.`,
          );
          setModalVisible(false);
        }
      }
    } catch (error) {
      console.error("Rejection error:", error);
      Alert.alert("Error", "Failed to reject application");
    }
  }

  function openDocumentViewer(driver: any) {
    setSelectedDriverDocs(driver);
    setCurrentDocType("license");
    setDocModalVisible(true);
  }

  function getDocumentTitle(type: string): string {
    switch (type) {
      case "license":
        return "Driver's License";
      case "nbi":
        return "NBI Clearance";
      case "vehicle":
        return "Vehicle Photo";
      case "tourism":
        return "Tourism Pass";
      default:
        return "Document";
    }
  }

  function getDocumentIcon(type: string): string {
    switch (type) {
      case "license":
        return "id-card";
      case "nbi":
        return "document-text";
      case "vehicle":
        return "car";
      case "tourism":
        return "star";
      default:
        return "document";
    }
  }

  function getDocumentUrl(type: string): string | null {
    if (!selectedDriverDocs) return null;

    switch (type) {
      case "license":
        return selectedDriverDocs.driver_details?.license_photo_url || null;
      case "nbi":
        return selectedDriverDocs.driver_details?.nbi_clearance_url || null;
      case "vehicle":
        return selectedDriverDocs.driver_details?.vehicle_photo_url || null;
      case "tourism":
        return (
          selectedDriverDocs.driver_details?.tourism_pass_photo_url || null
        );
      default:
        return null;
    }
  }

  function hasDocument(type: string): boolean {
    const url = getDocumentUrl(type);
    return !!url && url.trim() !== "";
  }

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    fetchPendingApprovals().then(() => setRefreshing(false));
  }, []);

  const DriverCard = ({
    driver,
    type = "standard",
  }: {
    driver: any;
    type?: "standard" | "tourism";
  }) => {
    const isTourism = type === "tourism";

    // Count available documents
    const docCount = [
      driver.driver_details?.license_photo_url,
      driver.driver_details?.nbi_clearance_url,
      driver.driver_details?.vehicle_photo_url,
      isTourism ? driver.driver_details?.tourism_pass_photo_url : null,
    ].filter((url) => url && url.trim() !== "").length;

    return (
      <View style={[styles.driverCard, isTourism && styles.tourismCard]}>
        {isTourism && (
          <View style={styles.tourismPassBadge}>
            <Ionicons name="star" size={14} color={white} />
            <Text style={styles.tourismPassText}>TOURISM PASS PENDING</Text>
          </View>
        )}

        <View style={styles.driverHeader}>
          <View style={styles.avatarContainer}>
            <Ionicons
              name="person-circle-outline"
              size={40}
              color={isTourism ? tourismPurple : oceanBlue}
            />
          </View>
          <View style={styles.driverBasicInfo}>
            <Text style={styles.driverName}>{driver.full_name}</Text>
            <Text style={styles.driverContact}>
              {driver.phone_number || driver.email || "No contact info"}
            </Text>
            <View
              style={[
                styles.todaBadge,
                isTourism && { backgroundColor: tourismPurple },
              ]}
            >
              <Ionicons name="location-outline" size={12} color={white} />
              <Text style={styles.todaText}>
                {driver.driver_details?.current_toda || "No TODA"}
              </Text>
            </View>
          </View>
          <View
            style={[
              styles.statusBadge,
              isTourism && { backgroundColor: tourismPurple },
            ]}
          >
            <Text style={[styles.statusText, isTourism && { color: white }]}>
              {isTourism ? "TOURISM" : "PENDING"}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.driverDetails}>
          <View style={styles.detailRow}>
            <View style={styles.detailItem}>
              <Ionicons name="id-card-outline" size={16} color={deepNavy} />
              <Text style={styles.detailLabel}>License:</Text>
              <Text style={styles.detailValue} numberOfLines={1}>
                {driver.driver_details?.license_number || "N/A"}
              </Text>
            </View>
            <View style={styles.detailItem}>
              <Ionicons name="car-outline" size={16} color={deepNavy} />
              <Text style={styles.detailLabel}>Vehicle:</Text>
              <Text style={styles.detailValue} numberOfLines={1}>
                {driver.driver_details?.vehicle_type || "TRICYCLE"}
              </Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <View style={styles.detailItem}>
              <Ionicons name="keypad-outline" size={16} color={deepNavy} />
              <Text style={styles.detailLabel}>Plate:</Text>
              <Text style={styles.detailValue} numberOfLines={1}>
                {driver.driver_details?.plate_number || "N/A"}
              </Text>
            </View>
            <View style={styles.detailItem}>
              <Ionicons name="calendar-outline" size={16} color={deepNavy} />
              <Text style={styles.detailLabel}>Applied:</Text>
              <Text style={styles.detailValue} numberOfLines={1}>
                {driver.created_at
                  ? new Date(driver.created_at).toLocaleDateString()
                  : "N/A"}
              </Text>
            </View>
          </View>

          {/* View Documents Button */}
          {docCount > 0 && (
            <TouchableOpacity
              style={styles.viewDocumentsButton}
              onPress={() => openDocumentViewer(driver)}
            >
              <LinearGradient
                colors={["#3B82F6", "#1D4ED8"]}
                style={styles.viewDocumentsGradient}
              >
                <Ionicons name="folder-open" size={18} color={white} />
                <Text style={styles.viewDocumentsText}>
                  View Documents ({docCount})
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.divider} />

        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={[styles.actionButton, styles.rejectButton]}
            onPress={() =>
              openRejectionModal(driver, isTourism ? "tourism" : "driver")
            }
          >
            <LinearGradient
              colors={["#FEE2E2", "#FECACA"]}
              style={styles.actionButtonGradient}
            >
              <Ionicons name="close-circle" size={18} color={errorRed} />
              <Text style={[styles.actionButtonText, { color: errorRed }]}>
                {isTourism ? "Reject Tourism" : "Reject Driver"}
              </Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.actionButton,
              isTourism ? styles.approveTourismButton : styles.approveButton,
            ]}
            onPress={() =>
              isTourism
                ? approveTourismPass(driver.id, driver.full_name)
                : approveDriver(driver.id, driver.full_name)
            }
          >
            <LinearGradient
              colors={
                isTourism ? [tourismPurple, "#7C3AED"] : [lushGreen, "#00C853"]
              }
              style={styles.actionButtonGradient}
            >
              <Ionicons name="checkmark-circle" size={18} color={white} />
              <Text style={[styles.actionButtonText, { color: white }]}>
                {isTourism ? "Approve Tourism" : "Approve Driver"}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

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
            <Text style={styles.greeting}>Driver Approvals 👮‍♂️</Text>
            <Text style={styles.subtitle}>
              Review and verify driver applications
            </Text>
          </View>

          {/* Stats Cards */}
          <View style={styles.statsContainer}>
            <View
              style={[
                styles.statCard,
                { backgroundColor: "rgba(255, 255, 255, 0.1)" },
              ]}
            >
              <Text style={styles.statNumber}>{pendingDrivers.length}</Text>
              <Text style={styles.statLabel}>Standard Drivers</Text>
              <Text style={styles.statSubLabel}>Pending Verification</Text>
            </View>

            <View
              style={[
                styles.statCard,
                { backgroundColor: "rgba(139, 92, 246, 0.2)" },
              ]}
            >
              <Text style={styles.statNumber}>{pendingTourismPass.length}</Text>
              <Text
                style={[
                  styles.statLabel,
                  { color: "rgba(255, 255, 255, 0.95)" },
                ]}
              >
                Tourism Pass
              </Text>
              <Text
                style={[
                  styles.statSubLabel,
                  { color: "rgba(255, 255, 255, 0.8)" },
                ]}
              >
                Pending Approval
              </Text>
            </View>
          </View>
        </View>

        {/* Main Content Card */}
        <View style={styles.mainContent}>
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={oceanBlue} />
              <Text style={styles.loadingText}>Loading applications...</Text>
            </View>
          ) : (
            <>
              {/* Pending Tourism Pass Section */}
              {pendingTourismPass.length > 0 && (
                <>
                  <View style={styles.sectionHeader}>
                    <View style={styles.sectionTitleContainer}>
                      <Ionicons name="star" size={24} color={tourismPurple} />
                      <Text
                        style={[styles.sectionTitle, { color: tourismPurple }]}
                      >
                        Tourism Pass Applications ({pendingTourismPass.length})
                      </Text>
                    </View>
                  </View>

                  {pendingTourismPass.map((driver) => (
                    <DriverCard
                      key={`tourism-${driver.id}`}
                      driver={driver}
                      type="tourism"
                    />
                  ))}
                </>
              )}

              {/* Pending Standard Drivers Section */}
              {pendingDrivers.length > 0 && (
                <>
                  <View style={styles.sectionHeader}>
                    <View style={styles.sectionTitleContainer}>
                      <Ionicons name="car-sport" size={24} color={oceanBlue} />
                      <Text style={[styles.sectionTitle, { marginLeft: 8 }]}>
                        Standard Driver Applications ({pendingDrivers.length})
                      </Text>
                    </View>
                  </View>

                  {pendingDrivers.map((driver) => (
                    <DriverCard
                      key={`standard-${driver.id}`}
                      driver={driver}
                      type="standard"
                    />
                  ))}
                </>
              )}

              {/* Empty State */}
              {pendingDrivers.length === 0 &&
                pendingTourismPass.length === 0 && (
                  <View style={styles.emptyState}>
                    <Ionicons
                      name="checkmark-done-circle"
                      size={70}
                      color={lightGray}
                    />
                    <Text style={styles.emptyTitle}>All Clear! 🎉</Text>
                    <Text style={styles.emptySubtitle}>
                      No pending applications at the moment.
                    </Text>
                    <TouchableOpacity
                      style={styles.refreshBtn}
                      onPress={fetchPendingApprovals}
                    >
                      <Ionicons name="refresh" size={18} color={oceanBlue} />
                      <Text style={styles.refreshText}>Refresh</Text>
                    </TouchableOpacity>
                  </View>
                )}
            </>
          )}

          <View style={styles.spacer} />
        </View>
      </ScrollView>

      {/* Rejection Reason Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>
              Reject{" "}
              {selectedDriver?.type === "tourism"
                ? "Tourism Pass"
                : "Driver Application"}
            </Text>
            <Text style={styles.modalSubtitle}>
              Please provide a reason for rejecting {selectedDriver?.full_name}
              's application:
            </Text>

            <TextInput
              style={styles.reasonInput}
              multiline
              numberOfLines={4}
              placeholder="Enter rejection reason here..."
              placeholderTextColor="#94A3B8"
              value={rejectionReason}
              onChangeText={setRejectionReason}
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalCancelButton]}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalButton, styles.modalRejectButton]}
                onPress={submitRejection}
                disabled={!rejectionReason.trim()}
              >
                <Text style={styles.modalRejectText}>Submit Rejection</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Document Viewer Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={docModalVisible}
        onRequestClose={() => setDocModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.documentModalContainer}>
            <View style={styles.documentModalHeader}>
              <Text style={styles.documentModalTitle}>
                {selectedDriverDocs?.full_name}'s Documents
              </Text>
              <TouchableOpacity
                onPress={() => setDocModalVisible(false)}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={28} color={errorRed} />
              </TouchableOpacity>
            </View>

            {/* Document Type Tabs */}
            <View style={styles.docTypeTabs}>
              {hasDocument("license") && (
                <TouchableOpacity
                  style={[
                    styles.docTypeTab,
                    currentDocType === "license" && styles.docTypeTabActive,
                  ]}
                  onPress={() => setCurrentDocType("license")}
                >
                  <Ionicons
                    name="id-card"
                    size={20}
                    color={currentDocType === "license" ? white : deepNavy}
                  />
                  <Text
                    style={[
                      styles.docTypeTabText,
                      currentDocType === "license" &&
                        styles.docTypeTabTextActive,
                    ]}
                  >
                    License
                  </Text>
                </TouchableOpacity>
              )}

              {hasDocument("nbi") && (
                <TouchableOpacity
                  style={[
                    styles.docTypeTab,
                    currentDocType === "nbi" && styles.docTypeTabActive,
                  ]}
                  onPress={() => setCurrentDocType("nbi")}
                >
                  <Ionicons
                    name="document-text"
                    size={20}
                    color={currentDocType === "nbi" ? white : deepNavy}
                  />
                  <Text
                    style={[
                      styles.docTypeTabText,
                      currentDocType === "nbi" && styles.docTypeTabTextActive,
                    ]}
                  >
                    NBI
                  </Text>
                </TouchableOpacity>
              )}

              {hasDocument("vehicle") && (
                <TouchableOpacity
                  style={[
                    styles.docTypeTab,
                    currentDocType === "vehicle" && styles.docTypeTabActive,
                  ]}
                  onPress={() => setCurrentDocType("vehicle")}
                >
                  <Ionicons
                    name="car"
                    size={20}
                    color={currentDocType === "vehicle" ? white : deepNavy}
                  />
                  <Text
                    style={[
                      styles.docTypeTabText,
                      currentDocType === "vehicle" &&
                        styles.docTypeTabTextActive,
                    ]}
                  >
                    Vehicle
                  </Text>
                </TouchableOpacity>
              )}

              {hasDocument("tourism") && (
                <TouchableOpacity
                  style={[
                    styles.docTypeTab,
                    currentDocType === "tourism" && styles.docTypeTabActive,
                  ]}
                  onPress={() => setCurrentDocType("tourism")}
                >
                  <Ionicons
                    name="star"
                    size={20}
                    color={currentDocType === "tourism" ? white : deepNavy}
                  />
                  <Text
                    style={[
                      styles.docTypeTabText,
                      currentDocType === "tourism" &&
                        styles.docTypeTabTextActive,
                    ]}
                  >
                    Tourism
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Document Image */}
            <View style={styles.documentImageContainer}>
              <Image
                source={{ uri: getDocumentUrl(currentDocType) || "" }}
                style={styles.documentImage}
                resizeMode="contain"
                onError={() => {
                  Alert.alert(
                    "Error",
                    "Failed to load document image. The file may have been removed or is inaccessible.",
                  );
                }}
              />
              <Text style={styles.documentTitle}>
                {getDocumentTitle(currentDocType)}
              </Text>
            </View>

            {/* Document Info */}
            <View style={styles.documentInfo}>
              <Text style={styles.driverInfo}>
                Driver: {selectedDriverDocs?.full_name}
              </Text>
              {currentDocType === "license" && (
                <Text style={styles.licenseInfo}>
                  License No:{" "}
                  {selectedDriverDocs?.driver_details?.license_number || "N/A"}
                </Text>
              )}
              {currentDocType === "vehicle" && (
                <Text style={styles.vehicleInfo}>
                  Plate No:{" "}
                  {selectedDriverDocs?.driver_details?.plate_number || "N/A"}
                </Text>
              )}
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
    gap: 16,
    backgroundColor: "transparent",
  },
  statCard: {
    flex: 1,
    borderRadius: 20,
    padding: 20,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  statNumber: {
    fontSize: 36,
    fontWeight: "800",
    color: white,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.9)",
    fontWeight: "700",
    marginBottom: 2,
  },
  statSubLabel: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.7)",
  },
  mainContent: {
    backgroundColor: white,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    paddingTop: 30,
    paddingBottom: 20,
    minHeight: 600,
  },
  sectionHeader: {
    paddingHorizontal: 20,
    marginBottom: 20,
    backgroundColor: "transparent",
  },
  sectionTitleContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  sectionTitle: {
    fontSize: 22,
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
  driverCard: {
    backgroundColor: lightGray,
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 25,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: deepNavy,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  tourismCard: {
    borderColor: tourismPurple,
    borderWidth: 2,
  },
  tourismPassBadge: {
    position: "absolute",
    top: -10,
    right: 20,
    backgroundColor: tourismPurple,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    zIndex: 1,
  },
  tourismPassText: {
    color: white,
    fontSize: 10,
    fontWeight: "700",
    marginLeft: 4,
  },
  driverHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    backgroundColor: "transparent",
  },
  avatarContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "rgba(26, 115, 232, 0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  driverBasicInfo: {
    flex: 1,
    backgroundColor: "transparent",
  },
  driverName: {
    fontSize: 20,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 4,
  },
  driverContact: {
    fontSize: 14,
    color: "#64748B",
    marginBottom: 8,
  },
  todaBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: oceanBlue,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: "flex-start",
  },
  todaText: {
    color: white,
    fontSize: 12,
    fontWeight: "600",
    marginLeft: 4,
  },
  statusBadge: {
    backgroundColor: sunshineYellow,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusText: {
    color: deepNavy,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  divider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: 16,
  },
  driverDetails: {
    marginBottom: 16,
    backgroundColor: "transparent",
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
    backgroundColor: "transparent",
  },
  detailItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 4,
    backgroundColor: "transparent",
  },
  detailLabel: {
    fontSize: 14,
    color: deepNavy,
    fontWeight: "600",
    marginLeft: 8,
    marginRight: 4,
  },
  detailValue: {
    fontSize: 14,
    color: "#64748B",
    flex: 1,
  },
  viewDocumentsButton: {
    borderRadius: 12,
    overflow: "hidden",
    marginTop: 12,
    borderWidth: 2,
    borderColor: "#3B82F6",
  },
  viewDocumentsGradient: {
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  viewDocumentsText: {
    fontSize: 15,
    fontWeight: "700",
    color: white,
    marginLeft: 8,
  },
  actionButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    backgroundColor: "transparent",
  },
  actionButton: {
    flex: 1,
    borderRadius: 14,
    overflow: "hidden",
  },
  rejectButton: {
    borderWidth: 2,
    borderColor: "#FECACA",
  },
  approveButton: {
    overflow: "hidden",
  },
  approveTourismButton: {
    overflow: "hidden",
  },
  actionButtonGradient: {
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  actionButtonText: {
    fontSize: 15,
    fontWeight: "700",
    marginLeft: 8,
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 60,
    paddingHorizontal: 40,
    backgroundColor: "transparent",
  },
  emptyTitle: {
    fontSize: 28,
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
    borderRadius: 20,
    padding: 24,
    width: "100%",
    maxWidth: 500,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: errorRed,
    marginBottom: 8,
    textAlign: "center",
  },
  modalSubtitle: {
    fontSize: 16,
    color: deepNavy,
    marginBottom: 20,
    textAlign: "center",
    lineHeight: 22,
  },
  reasonInput: {
    backgroundColor: lightGray,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#E2E8F0",
    padding: 16,
    fontSize: 16,
    color: deepNavy,
    minHeight: 120,
    textAlignVertical: "top",
    marginBottom: 24,
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  modalCancelButton: {
    backgroundColor: lightGray,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  modalRejectButton: {
    backgroundColor: errorRed,
  },
  modalCancelText: {
    color: deepNavy,
    fontSize: 16,
    fontWeight: "700",
  },
  modalRejectText: {
    color: white,
    fontSize: 16,
    fontWeight: "700",
  },

  // Document Viewer Modal Styles
  documentModalContainer: {
    backgroundColor: white,
    borderRadius: 20,
    width: "100%",
    maxWidth: 500,
    maxHeight: "80%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
    overflow: "hidden",
  },
  documentModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    backgroundColor: deepNavy,
  },
  documentModalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: white,
    flex: 1,
  },
  closeButton: {
    padding: 5,
  },
  docTypeTabs: {
    flexDirection: "row",
    padding: 16,
    backgroundColor: lightGray,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  docTypeTab: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    marginHorizontal: 4,
    backgroundColor: white,
  },
  docTypeTabActive: {
    backgroundColor: oceanBlue,
  },
  docTypeTabText: {
    fontSize: 14,
    fontWeight: "600",
    color: deepNavy,
    marginLeft: 6,
  },
  docTypeTabTextActive: {
    color: white,
  },
  documentImageContainer: {
    height: 300,
    backgroundColor: "#F1F5F9",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  documentImage: {
    width: "100%",
    height: "100%",
    borderRadius: 8,
  },
  documentTitle: {
    position: "absolute",
    bottom: 10,
    left: 10,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    color: white,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    fontSize: 12,
    fontWeight: "600",
  },
  documentInfo: {
    padding: 20,
    backgroundColor: white,
  },
  driverInfo: {
    fontSize: 16,
    fontWeight: "600",
    color: deepNavy,
    marginBottom: 8,
  },
  licenseInfo: {
    fontSize: 14,
    color: "#64748B",
  },
  vehicleInfo: {
    fontSize: 14,
    color: "#64748B",
  },
});
