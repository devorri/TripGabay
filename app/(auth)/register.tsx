import { Text, View } from "@/components/Themed";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  TouchableOpacity,
} from "react-native";

// Consistent color scheme
const oceanBlue = "#1A73E8";
const oceanDeep = "#0D47A1";
const tropicalTeal = "#00B4D8";
const tealLight = "#4CC9F0";
const sunshineYellow = "#FFD166";
const lushGreen = "#06D6A0";
const deepNavy = "#0A2463";
const lightGray = "#F8F9FA";
const white = "#FFFFFF";

// TODA Options from schema
const TODA_OPTIONS = ["Tibagan", "Malamig", "Poblacion"];
const VEHICLE_TYPES = ["TRICYCLE", "MOTORCYCLE", "CAR"];

const { width, height } = Dimensions.get("window");

// Type definitions
interface CustomDropdownProps {
  value: string;
  options: string[];
  onSelect: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

// Custom Dropdown Component
const CustomDropdown: React.FC<CustomDropdownProps> = ({
  value,
  options,
  onSelect,
  placeholder = "Select an option",
  disabled = false,
}) => {
  const [showDropdown, setShowDropdown] = useState(false);

  return (
    <>
      <TouchableOpacity
        style={[styles.dropdownContainer, disabled && { opacity: 0.5 }]}
        onPress={() => !disabled && setShowDropdown(true)}
        disabled={disabled}
      >
        <Text style={[styles.dropdownText, !value && { color: "#94A3B8" }]}>
          {value || placeholder}
        </Text>
        <Ionicons
          name={showDropdown ? "chevron-up" : "chevron-down"}
          size={20}
          color="#94A3B8"
        />
      </TouchableOpacity>

      <Modal
        visible={showDropdown}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDropdown(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowDropdown(false)}
        >
          <View style={styles.dropdownModal}>
            <FlatList
              data={options}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.dropdownItem,
                    value === item && styles.dropdownItemSelected,
                  ]}
                  onPress={() => {
                    onSelect(item);
                    setShowDropdown(false);
                  }}
                >
                  <Text
                    style={[
                      styles.dropdownItemText,
                      value === item && styles.dropdownItemTextSelected,
                    ]}
                  >
                    {item}
                  </Text>
                  {value === item && (
                    <Ionicons name="checkmark" size={20} color={oceanBlue} />
                  )}
                </TouchableOpacity>
              )}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
};

interface RegisterForm {
  full_name: string;
  phone_number: string;
  password: string;
  email: string;
  profile_photo_url: string;
  license_number: string;
  vehicle_type: string;
  plate_number: string;
  vehicle_photo_url: string;
  current_toda: string;
  license_photo_url: string;
  nbi_clearance_url: string;
  tourism_pass: boolean; // NEW: Tourism pass field
  tourism_pass_photo_url: string; // NEW: Tourism pass photo
}

export default function RegisterScreen() {
  const [loading, setLoading] = useState(false);
  const [role, setRole] = useState<"customer" | "driver">("customer");
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<RegisterForm>({
    // Common fields
    full_name: "",
    phone_number: "",
    password: "",
    email: "",
    profile_photo_url: "",

    // Driver fields
    license_number: "",
    vehicle_type: "TRICYCLE",
    plate_number: "",
    vehicle_photo_url: "",
    current_toda: TODA_OPTIONS[0],
    license_photo_url: "",
    nbi_clearance_url: "",
    tourism_pass: false, // NEW: Default false
    tourism_pass_photo_url: "", // NEW: Empty by default
  });

  const [uploading, setUploading] = useState<string | null>(null);
  const router = useRouter();

  // Base64 to ArrayBuffer helper
  const base64ToArrayBuffer = (base64: string) => {
    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  };

  // Image upload function - USING EXISTING BUCKETS
  const uploadImage = async (
    type: "profile" | "vehicle" | "license" | "nbi" | "tourism_pass",
  ) => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Permission needed",
          "Please allow access to your photo library.",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: type === "profile" ? [1, 1] : [4, 3],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets[0].base64) {
        setUploading(type);

        const fileName = `${Date.now()}_${type}.jpg`;

        // USE ONLY EXISTING BUCKETS FROM YOUR SCHEMA
        let bucketName = "avatars";
        let filePath = "";

        if (type === "profile") {
          bucketName = "avatars";
          filePath = `profile_photos/${fileName}`;
        } else if (type === "vehicle") {
          bucketName = "vehicles";
          filePath = `vehicle_photos/${fileName}`;
        } else {
          // All documents (license, nbi, tourism_pass) go to 'documents' bucket
          bucketName = "documents";
          if (type === "license") {
            filePath = `licenses/${fileName}`;
          } else if (type === "nbi") {
            filePath = `nbi_clearances/${fileName}`;
          } else if (type === "tourism_pass") {
            filePath = `tourism_passes/${fileName}`;
          }
        }

        const base64 = result.assets[0].base64;
        const arrayBuffer = base64ToArrayBuffer(base64);

        // Upload to Supabase Storage
        const { error } = await supabase.storage
          .from(bucketName)
          .upload(filePath, arrayBuffer, {
            contentType: "image/jpeg",
            upsert: true,
          });

        if (error) {
          console.error("Upload error:", error);
          throw error;
        }

        // Get public URL
        const { data } = supabase.storage
          .from(bucketName)
          .getPublicUrl(filePath);

        // Set the correct field based on type
        let fieldName: keyof RegisterForm = "profile_photo_url";
        if (type === "profile") fieldName = "profile_photo_url";
        else if (type === "vehicle") fieldName = "vehicle_photo_url";
        else if (type === "license") fieldName = "license_photo_url";
        else if (type === "nbi") fieldName = "nbi_clearance_url";
        else if (type === "tourism_pass") fieldName = "tourism_pass_photo_url";

        setForm({ ...form, [fieldName]: data.publicUrl });
        setUploading(null);
      }
    } catch (error) {
      console.error("Upload error:", error);
      Alert.alert("Upload Failed", "Failed to upload image. Please try again.");
      setUploading(null);
    }
  };

  const validateForm = () => {
    // Common validation
    if (!form.full_name || !form.phone_number || !form.password) {
      Alert.alert("Error", "Please fill in all required fields.");
      return false;
    }

    // Email validation (optional)
    if (form.email && !/\S+@\S+\.\S+/.test(form.email)) {
      Alert.alert("Error", "Please enter a valid email address.");
      return false;
    }

    if (role === "driver") {
      // Driver validation
      if (!form.license_number || !form.plate_number) {
        Alert.alert("Error", "Please fill in license and plate number.");
        return false;
      }

      // Required documents for all drivers
      if (
        !form.vehicle_photo_url ||
        !form.license_photo_url ||
        !form.nbi_clearance_url
      ) {
        Alert.alert("Error", "Please upload all required documents.");
        return false;
      }

      // If tourism pass is selected, require photo
      if (form.tourism_pass && !form.tourism_pass_photo_url) {
        Alert.alert(
          "Error",
          "Please upload your Tourism Pass if you selected this option.",
        );
        return false;
      }
    }

    return true;
  };

  async function handleRegister() {
    if (!validateForm()) return;

    setLoading(true);

    try {
      // Generate a UUID for the user (React Native compatible)
      const userId = generateUUID();

      // 1. Create profile in public.profiles directly
      const { error: profileError } = await supabase.from("profiles").insert([
        {
          id: userId,
          full_name: form.full_name,
          phone_number: form.phone_number,
          email: form.email || null,
          profile_photo_url: form.profile_photo_url || null,
          role: role,
          is_verified: false,
          data_privacy_consent: true,
          password: form.password,
        },
      ]);

      if (profileError) {
        console.error("Profile Error:", profileError);
        Alert.alert("Profile Creation Failed", profileError.message);
        setLoading(false);
        return;
      }

      // 2. If Driver, create driver_details WITH TOURISM PASS
      if (role === "driver") {
        const driverDetails: any = {
          id: userId,
          license_number: form.license_number,
          vehicle_type: form.vehicle_type,
          plate_number: form.plate_number,
          vehicle_photo_url: form.vehicle_photo_url,
          current_toda: form.current_toda,
          license_photo_url: form.license_photo_url,
          nbi_clearance_url: form.nbi_clearance_url,
          // TOURISM PASS FIELDS - ALL SAVED TO DATABASE
          tourism_pass: form.tourism_pass,
          tourism_pass_verified: false,
          tourism_pass_verified_at: null,
          tourism_pass_verified_by: null,
          tourism_pass_photo_url: form.tourism_pass_photo_url || null,
          is_available: false, // Not available until verified
        };

        const { error: driverError } = await supabase
          .from("driver_details")
          .insert([driverDetails]);

        if (driverError) {
          console.error("Driver Detail Error:", driverError);
          Alert.alert("Driver Setup Failed", driverError.message);
          setLoading(false);
          return;
        }
      }

      // 3. Create wallet for ALL users (but with different initial balances)
      const initialBalance = role === "customer" ? 2500.0 : 0.0; // ₱2,500 only for customers

      const { data: walletData, error: walletError } = await supabase
        .from("wallets")
        .insert([
          {
            owner_id: userId,
            balance: initialBalance,
            updated_at: new Date().toISOString(),
          },
        ])
        .select()
        .single();

      if (walletError) {
        console.error("Wallet Creation Error:", walletError);
        // Don't fail registration if wallet fails, just log it
      } else if (role === "customer") {
        // 4. Create a transaction record ONLY for customers (welcome bonus)
        const { error: transactionError } = await supabase
          .from("transactions")
          .insert([
            {
              wallet_id: walletData.id,
              amount: 2500.0,
              type: "topup",
              description: "Welcome Bonus - New Account Registration",
              created_at: new Date().toISOString(),
            },
          ]);

        if (transactionError) {
          console.error("Transaction Creation Error:", transactionError);
        }
      }

      let successMessage = "Your account has been created! Please log in.";
      let bonusMessage = "";

      // Add bonus message ONLY for customers
      if (role === "customer") {
        bonusMessage =
          "\n\n🎁 ₱2,500 welcome bonus has been added to your wallet!";
      }

      if (role === "driver") {
        if (form.tourism_pass) {
          successMessage =
            "Driver account submitted with Tourism Pass! Both your driver license and tourism pass will be verified within 24-48 hours.";
        } else {
          successMessage =
            "Standard driver account submitted! Your account will be verified within 24 hours.";
        }
      }

      Alert.alert("Success! 🎉", successMessage + bonusMessage, [
        {
          text: "Go to Login",
          onPress: () => router.replace("/(auth)/login"),
        },
      ]);
      setLoading(false);
    } catch (error) {
      console.error("Registration error:", error);
      Alert.alert("Registration Failed", "An unexpected error occurred.");
      setLoading(false);
    }
  }

  // UUID generation function for React Native
  function generateUUID(): string {
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(
      /[xy]/g,
      function (c) {
        const r = (Math.random() * 16) | 0;
        const v = c === "x" ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      },
    );
  }

  const renderStep1 = () => (
    <>
      {/* Role Selection */}
      <View style={styles.roleSection}>
        <Text style={styles.sectionTitle}>Join as:</Text>
        <View style={styles.roleContainer}>
          <TouchableOpacity
            style={[
              styles.roleOption,
              role === "customer" && styles.activeRoleOption,
            ]}
            onPress={() => setRole("customer")}
            activeOpacity={0.8}
          >
            <View
              style={[
                styles.roleIconContainer,
                role === "customer" && styles.activeRoleIcon,
              ]}
            >
              <Ionicons
                name="person"
                size={24}
                color={role === "customer" ? white : oceanBlue}
              />
            </View>
            <Text
              style={[
                styles.roleLabel,
                role === "customer" && styles.activeRoleLabel,
              ]}
            >
              Passenger
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.roleOption,
              role === "driver" && styles.activeRoleOption,
            ]}
            onPress={() => setRole("driver")}
            activeOpacity={0.8}
          >
            <View
              style={[
                styles.roleIconContainer,
                role === "driver" && styles.activeRoleIcon,
              ]}
            >
              <Ionicons
                name="car-sport"
                size={24}
                color={role === "driver" ? white : oceanBlue}
              />
            </View>
            <Text
              style={[
                styles.roleLabel,
                role === "driver" && styles.activeRoleLabel,
              ]}
            >
              Driver
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Profile Photo */}
      <View style={styles.profilePhotoSection}>
        <Text style={styles.inputLabel}>Profile Photo (Optional)</Text>
        <TouchableOpacity
          style={styles.profilePhotoContainer}
          onPress={() => uploadImage("profile")}
          disabled={loading || uploading === "profile"}
        >
          {uploading === "profile" ? (
            <ActivityIndicator color={oceanBlue} size="large" />
          ) : form.profile_photo_url ? (
            <View style={styles.profilePhotoUploaded}>
              <Ionicons name="checkmark-circle" size={32} color={lushGreen} />
              <Text style={styles.profilePhotoText}>Profile photo added</Text>
            </View>
          ) : (
            <View style={styles.profilePhotoPlaceholder}>
              <Ionicons name="camera" size={40} color={oceanBlue} />
              <Text style={styles.profilePhotoText}>Tap to add photo</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Common Fields */}
      <View style={styles.formSection}>
        <Text style={styles.sectionTitle}>Basic Information</Text>

        <View style={styles.inputWrapper}>
          <Text style={styles.inputLabel}>Full Name *</Text>
          <View style={styles.inputContainer}>
            <Ionicons
              name="person-outline"
              size={20}
              color="#94A3B8"
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.input}
              placeholder="Juan Dela Cruz"
              placeholderTextColor="#94A3B8"
              value={form.full_name}
              onChangeText={(v) => setForm({ ...form, full_name: v })}
              editable={!loading}
            />
          </View>
        </View>

        <View style={styles.inputWrapper}>
          <Text style={styles.inputLabel}>Phone Number *</Text>
          <View style={styles.inputContainer}>
            <Text style={styles.countryCode}>+63</Text>
            <TextInput
              style={styles.input}
              placeholder="912 345 6789"
              placeholderTextColor="#94A3B8"
              keyboardType="phone-pad"
              value={form.phone_number}
              onChangeText={(v) => setForm({ ...form, phone_number: v })}
              editable={!loading}
              maxLength={10}
            />
          </View>
        </View>

        <View style={styles.inputWrapper}>
          <Text style={styles.inputLabel}>Email (Optional)</Text>
          <View style={styles.inputContainer}>
            <Ionicons
              name="mail-outline"
              size={20}
              color="#94A3B8"
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.input}
              placeholder="juan@example.com"
              placeholderTextColor="#94A3B8"
              keyboardType="email-address"
              autoCapitalize="none"
              value={form.email}
              onChangeText={(v) => setForm({ ...form, email: v })}
              editable={!loading}
            />
          </View>
        </View>

        <View style={styles.inputWrapper}>
          <Text style={styles.inputLabel}>Password *</Text>
          <View style={styles.inputContainer}>
            <Ionicons
              name="lock-closed-outline"
              size={20}
              color="#94A3B8"
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.input}
              secureTextEntry
              placeholder="Minimum 6 characters"
              placeholderTextColor="#94A3B8"
              value={form.password}
              onChangeText={(v) => setForm({ ...form, password: v })}
              editable={!loading}
            />
          </View>
        </View>

        <TouchableOpacity
          style={styles.nextButton}
          onPress={() => {
            if (!form.full_name || !form.phone_number || !form.password) {
              Alert.alert("Error", "Please fill in all required fields.");
              return;
            }
            setStep(2);
          }}
          disabled={loading}
        >
          <LinearGradient
            colors={[tropicalTeal, tealLight]}
            style={styles.nextGradient}
          >
            <Text style={styles.nextButtonText}>
              Next: {role === "driver" ? "Driver Details" : "Finish"}
            </Text>
            <Ionicons name="arrow-forward" size={20} color={white} />
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </>
  );

  const renderStep2 = () => {
    if (role === "customer") {
      return (
        <>
          <View style={styles.formSection}>
            <Text style={styles.sectionTitle}>Almost Done!</Text>
            <Text style={styles.description}>
              Review your information and create your account.
            </Text>

            <View style={styles.reviewBox}>
              <Text style={styles.reviewLabel}>Name:</Text>
              <Text style={styles.reviewValue}>{form.full_name}</Text>

              <Text style={styles.reviewLabel}>Phone:</Text>
              <Text style={styles.reviewValue}>+63{form.phone_number}</Text>

              {form.email && (
                <>
                  <Text style={styles.reviewLabel}>Email:</Text>
                  <Text style={styles.reviewValue}>{form.email}</Text>
                </>
              )}

              <Text style={styles.reviewLabel}>Account Type:</Text>
              <Text style={styles.reviewValue}>Passenger</Text>
            </View>

            <TouchableOpacity
              style={styles.backButtonSecondary}
              onPress={() => setStep(1)}
            >
              <Ionicons name="arrow-back" size={20} color={oceanBlue} />
              <Text style={styles.backButtonText}>Back</Text>
            </TouchableOpacity>
          </View>
        </>
      );
    }

    // Driver Step 2
    return (
      <>
        <View style={styles.formSection}>
          <Text style={styles.sectionTitle}>Driver Information</Text>

          <View style={styles.inputWrapper}>
            <Text style={styles.inputLabel}>License Number *</Text>
            <View style={styles.inputContainer}>
              <Ionicons
                name="card-outline"
                size={20}
                color="#94A3B8"
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="A01-23-456789"
                placeholderTextColor="#94A3B8"
                value={form.license_number}
                onChangeText={(v) => setForm({ ...form, license_number: v })}
                editable={!loading}
              />
            </View>
          </View>

          <View style={styles.inputWrapper}>
            <Text style={styles.inputLabel}>Plate Number *</Text>
            <View style={styles.inputContainer}>
              <Ionicons
                name="document-text-outline"
                size={20}
                color="#94A3B8"
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="ABC 123"
                placeholderTextColor="#94A3B8"
                autoCapitalize="characters"
                value={form.plate_number}
                onChangeText={(v) => setForm({ ...form, plate_number: v })}
                editable={!loading}
              />
            </View>
          </View>

          <View style={styles.inputWrapper}>
            <Text style={styles.inputLabel}>Vehicle Type</Text>
            <View style={styles.inputContainer}>
              <CustomDropdown
                value={form.vehicle_type}
                options={VEHICLE_TYPES}
                onSelect={(value: string) =>
                  setForm({ ...form, vehicle_type: value })
                }
                placeholder="Select vehicle type"
                disabled={loading}
              />
            </View>
          </View>

          <View style={styles.inputWrapper}>
            <Text style={styles.inputLabel}>TODA Affiliation *</Text>
            <View style={styles.inputContainer}>
              <CustomDropdown
                value={form.current_toda}
                options={TODA_OPTIONS}
                onSelect={(value: string) =>
                  setForm({ ...form, current_toda: value })
                }
                placeholder="Select TODA"
                disabled={loading}
              />
            </View>
          </View>

          {/* NEW: Tourism Pass Toggle */}
          <View style={styles.inputWrapper}>
            <View style={styles.switchContainer}>
              <Text style={styles.switchLabel}>
                Tourism Pass (For Tour Guides)
              </Text>
              <Switch
                value={form.tourism_pass}
                onValueChange={(value) =>
                  setForm({ ...form, tourism_pass: value })
                }
                trackColor={{ false: "#E2E8F0", true: lushGreen }}
                thumbColor={white}
                ios_backgroundColor="#E2E8F0"
                disabled={loading}
              />
            </View>
            <Text style={styles.switchDescription}>
              Enable this if you have a tourism guide certification to accept
              tour package bookings
            </Text>
          </View>

          <TouchableOpacity
            style={styles.nextButton}
            onPress={() => setStep(3)}
            disabled={loading || !form.license_number || !form.plate_number}
          >
            <LinearGradient
              colors={[tropicalTeal, tealLight]}
              style={styles.nextGradient}
            >
              <Text style={styles.nextButtonText}>Next: Upload Documents</Text>
              <Ionicons name="arrow-forward" size={20} color={white} />
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.backButtonSecondary}
            onPress={() => setStep(1)}
          >
            <Ionicons name="arrow-back" size={20} color={oceanBlue} />
            <Text style={styles.backButtonText}>Back to Basic Info</Text>
          </TouchableOpacity>
        </View>
      </>
    );
  };

  const renderStep3 = () => {
    if (role === "customer") return null;

    return (
      <>
        <View style={styles.formSection}>
          <Text style={styles.sectionTitle}>Required Documents</Text>
          <Text style={styles.description}>
            Please upload clear photos of the following documents:
          </Text>

          {/* Vehicle Photo */}
          <View style={styles.uploadSection}>
            <Text style={styles.uploadLabel}>Vehicle Photo *</Text>
            <TouchableOpacity
              style={styles.uploadButton}
              onPress={() => uploadImage("vehicle")}
              disabled={loading || uploading === "vehicle"}
            >
              {uploading === "vehicle" ? (
                <ActivityIndicator color={oceanBlue} />
              ) : form.vehicle_photo_url ? (
                <View style={styles.uploadSuccess}>
                  <Ionicons
                    name="checkmark-circle"
                    size={24}
                    color={lushGreen}
                  />
                  <Text style={styles.uploadSuccessText}>
                    Vehicle photo uploaded
                  </Text>
                </View>
              ) : (
                <View style={styles.uploadContent}>
                  <Ionicons name="camera" size={28} color={oceanBlue} />
                  <Text style={styles.uploadButtonText}>
                    Upload Vehicle Photo
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* Driver's License */}
          <View style={styles.uploadSection}>
            <Text style={styles.uploadLabel}>Driver's License *</Text>
            <TouchableOpacity
              style={styles.uploadButton}
              onPress={() => uploadImage("license")}
              disabled={loading || uploading === "license"}
            >
              {uploading === "license" ? (
                <ActivityIndicator color={oceanBlue} />
              ) : form.license_photo_url ? (
                <View style={styles.uploadSuccess}>
                  <Ionicons
                    name="checkmark-circle"
                    size={24}
                    color={lushGreen}
                  />
                  <Text style={styles.uploadSuccessText}>License uploaded</Text>
                </View>
              ) : (
                <View style={styles.uploadContent}>
                  <Ionicons name="card" size={28} color={oceanBlue} />
                  <Text style={styles.uploadButtonText}>Upload License</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* NBI Clearance */}
          <View style={styles.uploadSection}>
            <Text style={styles.uploadLabel}>NBI Clearance *</Text>
            <TouchableOpacity
              style={styles.uploadButton}
              onPress={() => uploadImage("nbi")}
              disabled={loading || uploading === "nbi"}
            >
              {uploading === "nbi" ? (
                <ActivityIndicator color={oceanBlue} />
              ) : form.nbi_clearance_url ? (
                <View style={styles.uploadSuccess}>
                  <Ionicons
                    name="checkmark-circle"
                    size={24}
                    color={lushGreen}
                  />
                  <Text style={styles.uploadSuccessText}>
                    NBI Clearance uploaded
                  </Text>
                </View>
              ) : (
                <View style={styles.uploadContent}>
                  <Ionicons name="document-text" size={28} color={oceanBlue} />
                  <Text style={styles.uploadButtonText}>
                    Upload NBI Clearance
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* NEW: Tourism Pass Photo (Conditional) */}
          {form.tourism_pass && (
            <View style={styles.uploadSection}>
              <Text style={styles.uploadLabel}>Tourism Pass *</Text>
              <Text style={styles.uploadDescription}>
                Upload your Tourism Guide Certification
              </Text>
              <TouchableOpacity
                style={styles.uploadButton}
                onPress={() => uploadImage("tourism_pass")}
                disabled={loading || uploading === "tourism_pass"}
              >
                {uploading === "tourism_pass" ? (
                  <ActivityIndicator color={oceanBlue} />
                ) : form.tourism_pass_photo_url ? (
                  <View style={styles.uploadSuccess}>
                    <Ionicons
                      name="checkmark-circle"
                      size={24}
                      color={lushGreen}
                    />
                    <Text style={styles.uploadSuccessText}>
                      Tourism Pass uploaded
                    </Text>
                  </View>
                ) : (
                  <View style={styles.uploadContent}>
                    <Ionicons name="ribbon" size={28} color={oceanBlue} />
                    <Text style={styles.uploadButtonText}>
                      Upload Tourism Pass
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          )}

          <Text style={styles.noteText}>
            {form.tourism_pass
              ? "* Standard driver documents will be verified within 24 hours. Tourism pass verification may take additional 24 hours."
              : "* All documents will be verified within 24 hours. You cannot accept rides until verification is complete."}
          </Text>

          <TouchableOpacity
            style={styles.backButtonSecondary}
            onPress={() => setStep(2)}
          >
            <Ionicons name="arrow-back" size={20} color={oceanBlue} />
            <Text style={styles.backButtonText}>Back to Driver Info</Text>
          </TouchableOpacity>
        </View>
      </>
    );
  };

  return (
    <LinearGradient
      colors={[oceanDeep, oceanBlue, tropicalTeal]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.gradientBackground}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.container}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => {
                if (step > 1) {
                  setStep(step - 1);
                } else {
                  router.back();
                }
              }}
            >
              <Ionicons name="arrow-back" size={24} color={white} />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Join TripGabay</Text>
            <Text style={styles.headerSubtitle}>
              Step {step} of {role === "driver" ? 3 : 2}
            </Text>
          </View>

          {/* Main Form Card */}
          <View style={styles.formCard}>
            {/* Progress Indicator */}
            <View style={styles.progressContainer}>
              <View style={styles.progressStep}>
                <View
                  style={[
                    styles.progressDot,
                    step >= 1 && styles.progressDotActive,
                  ]}
                />
                <Text
                  style={[
                    styles.progressText,
                    step >= 1 && styles.progressTextActive,
                  ]}
                >
                  Basic Info
                </Text>
              </View>
              <View style={styles.progressLine} />
              <View style={styles.progressStep}>
                <View
                  style={[
                    styles.progressDot,
                    step >= 2 && styles.progressDotActive,
                  ]}
                />
                <Text
                  style={[
                    styles.progressText,
                    step >= 2 && styles.progressTextActive,
                  ]}
                >
                  {role === "driver" ? "Driver Info" : "Review"}
                </Text>
              </View>
              {role === "driver" && (
                <>
                  <View style={styles.progressLine} />
                  <View style={styles.progressStep}>
                    <View
                      style={[
                        styles.progressDot,
                        step >= 3 && styles.progressDotActive,
                      ]}
                    />
                    <Text
                      style={[
                        styles.progressText,
                        step >= 3 && styles.progressTextActive,
                      ]}
                    >
                      Documents
                    </Text>
                  </View>
                </>
              )}
            </View>

            {step === 1 && renderStep1()}
            {step === 2 && renderStep2()}
            {step === 3 && renderStep3()}

            {/* Final Register Button */}
            {(step === 2 && role === "customer") ||
            (step === 3 && role === "driver") ? (
              <TouchableOpacity
                style={styles.registerButton}
                onPress={handleRegister}
                disabled={loading || uploading !== null}
                activeOpacity={0.9}
              >
                <LinearGradient
                  colors={[oceanDeep, oceanBlue]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[
                    styles.gradientBtn,
                    (loading || uploading) && { opacity: 0.7 },
                  ]}
                >
                  {loading ? (
                    <ActivityIndicator color={white} size="small" />
                  ) : (
                    <>
                      <Ionicons name="person-add" size={22} color={white} />
                      <Text style={styles.registerButtonText}>
                        {role === "driver"
                          ? "Submit for Verification"
                          : "Create Account"}
                      </Text>
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            ) : null}

            {/* Login Link */}
            {step === 1 && (
              <View style={styles.loginContainer}>
                <Text style={styles.loginText}>Already have an account? </Text>
                <TouchableOpacity
                  onPress={() => router.replace("/(auth)/login")}
                >
                  <Text style={styles.loginLink}>Sign In</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              Your information is secure and protected by our Privacy Policy
            </Text>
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
  header: {
    paddingTop: 60,
    paddingHorizontal: 24,
    paddingBottom: 20,
    backgroundColor: "transparent",
  },
  backButton: {
    position: "absolute",
    top: 60,
    left: 24,
    zIndex: 10,
  },
  headerTitle: {
    fontSize: 34,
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
    marginBottom: 20,
  },
  formCard: {
    backgroundColor: white,
    marginHorizontal: 20,
    borderRadius: 32,
    padding: 30,
    shadowColor: deepNavy,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 25,
    elevation: 15,
    marginBottom: 20,
  },
  progressContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
    marginBottom: 30,
  },
  progressStep: {
    alignItems: "center",
    backgroundColor: "transparent",
  },
  progressDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#E2E8F0",
    marginBottom: 8,
  },
  progressDotActive: {
    backgroundColor: oceanBlue,
  },
  progressLine: {
    width: 40,
    height: 2,
    backgroundColor: "#E2E8F0",
    marginHorizontal: 10,
  },
  progressText: {
    fontSize: 12,
    color: "#94A3B8",
    fontWeight: "600",
  },
  progressTextActive: {
    color: oceanBlue,
  },
  roleSection: {
    backgroundColor: "transparent",
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 20,
  },
  roleContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "transparent",
    gap: 15,
  },
  roleOption: {
    flex: 1,
    backgroundColor: lightGray,
    borderRadius: 20,
    padding: 20,
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  activeRoleOption: {
    backgroundColor: "rgba(26, 115, 232, 0.05)",
    borderColor: oceanBlue,
  },
  roleIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "rgba(26, 115, 232, 0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  activeRoleIcon: {
    backgroundColor: oceanBlue,
  },
  roleLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: deepNavy,
  },
  activeRoleLabel: {
    color: oceanBlue,
  },
  profilePhotoSection: {
    marginBottom: 30,
    backgroundColor: "transparent",
    alignItems: "center",
  },
  profilePhotoContainer: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: lightGray,
    borderWidth: 3,
    borderColor: oceanBlue,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  profilePhotoPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
  },
  profilePhotoUploaded: {
    alignItems: "center",
    justifyContent: "center",
  },
  profilePhotoText: {
    marginTop: 8,
    fontSize: 12,
    color: oceanBlue,
    fontWeight: "600",
  },
  formSection: {
    backgroundColor: "transparent",
  },
  description: {
    fontSize: 14,
    color: "#64748B",
    marginBottom: 25,
    lineHeight: 20,
  },
  inputWrapper: {
    marginBottom: 22,
    backgroundColor: "transparent",
  },
  inputLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: deepNavy,
    marginBottom: 10,
    marginLeft: 5,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: lightGray,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: "#E2E8F0",
    paddingHorizontal: 18,
    minHeight: 60,
  },
  inputIcon: {
    marginRight: 12,
  },
  countryCode: {
    fontSize: 16,
    fontWeight: "600",
    color: oceanDeep,
    marginRight: 10,
  },
  input: {
    flex: 1,
    padding: 18,
    fontSize: 16,
    color: deepNavy,
    backgroundColor: "transparent",
  },
  dropdownContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 18,
    backgroundColor: "transparent",
  },
  dropdownText: {
    fontSize: 16,
    color: deepNavy,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  dropdownModal: {
    backgroundColor: white,
    borderRadius: 16,
    padding: 16,
    width: width * 0.8,
    maxHeight: height * 0.5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 5,
  },
  dropdownItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  dropdownItemSelected: {
    backgroundColor: "rgba(26, 115, 232, 0.05)",
  },
  dropdownItemText: {
    fontSize: 16,
    color: deepNavy,
  },
  dropdownItemTextSelected: {
    color: oceanBlue,
    fontWeight: "600",
  },
  switchContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 15,
    backgroundColor: lightGray,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: "#E2E8F0",
    paddingHorizontal: 18,
  },
  switchLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: deepNavy,
    flex: 1,
  },
  switchDescription: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 8,
    marginLeft: 5,
    lineHeight: 16,
  },
  nextButton: {
    marginTop: 20,
    marginBottom: 15,
    borderRadius: 18,
    overflow: "hidden",
    shadowColor: tropicalTeal,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 8,
  },
  nextGradient: {
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  nextButtonText: {
    color: white,
    fontSize: 16,
    fontWeight: "700",
    marginRight: 10,
  },
  backButtonSecondary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 15,
    backgroundColor: "transparent",
  },
  backButtonText: {
    color: oceanBlue,
    fontSize: 15,
    fontWeight: "600",
    marginLeft: 8,
  },
  reviewBox: {
    backgroundColor: lightGray,
    borderRadius: 16,
    padding: 20,
    marginBottom: 25,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  reviewLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#64748B",
    marginBottom: 4,
  },
  reviewValue: {
    fontSize: 16,
    fontWeight: "700",
    color: deepNavy,
    marginBottom: 16,
  },
  uploadSection: {
    marginBottom: 25,
    backgroundColor: "transparent",
  },
  uploadLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: deepNavy,
    marginBottom: 8,
  },
  uploadDescription: {
    fontSize: 12,
    color: "#64748B",
    marginBottom: 12,
  },
  uploadButton: {
    backgroundColor: lightGray,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "#E2E8F0",
    borderStyle: "dashed",
    padding: 25,
    alignItems: "center",
    justifyContent: "center",
  },
  uploadContent: {
    alignItems: "center",
    backgroundColor: "transparent",
  },
  uploadButtonText: {
    marginTop: 10,
    fontSize: 14,
    fontWeight: "600",
    color: oceanBlue,
  },
  uploadSuccess: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  uploadSuccessText: {
    marginLeft: 10,
    fontSize: 14,
    fontWeight: "600",
    color: lushGreen,
  },
  noteText: {
    fontSize: 12,
    color: "#94A3B8",
    fontStyle: "italic",
    marginTop: 10,
    marginBottom: 25,
    lineHeight: 18,
  },
  registerButton: {
    marginTop: 10,
    marginBottom: 25,
    borderRadius: 22,
    overflow: "hidden",
    shadowColor: oceanDeep,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  gradientBtn: {
    padding: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  registerButtonText: {
    color: white,
    fontSize: 18,
    fontWeight: "700",
    marginLeft: 12,
    letterSpacing: 0.5,
  },
  loginContainer: {
    flexDirection: "row",
    justifyContent: "center",
    backgroundColor: "transparent",
    marginBottom: 10,
  },
  loginText: {
    color: "#64748B",
    fontSize: 15,
  },
  loginLink: {
    color: oceanBlue,
    fontSize: 15,
    fontWeight: "700",
  },
  footer: {
    alignItems: "center",
    paddingHorizontal: 30,
    backgroundColor: "transparent",
  },
  footerText: {
    color: "rgba(255, 255, 255, 0.8)",
    fontSize: 12,
    textAlign: "center",
    lineHeight: 18,
  },
});
