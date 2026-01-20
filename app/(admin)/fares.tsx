import React, { useEffect, useState } from 'react';
import { 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  TextInput, 
  Modal, 
  Alert, 
  RefreshControl,
  Dimensions
} from 'react-native';
import { Text, View } from '@/components/Themed';
import { supabase } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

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

export default function FareMatrixScreen() {
  const [fareMatrix, setFareMatrix] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedFare, setSelectedFare] = useState<any>(null);
  const [newFare, setNewFare] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [filter, setFilter] = useState('all'); // 'all', 'Tibagan', 'Malamig', 'Poblacion'

  useEffect(() => {
    fetchFareMatrix();
  }, []);

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    fetchFareMatrix().then(() => setRefreshing(false));
  }, []);

  async function fetchFareMatrix() {
    setLoading(true);
    try {
      let query = supabase
        .from('fare_matrix')
        .select('*')
        .order('origin_toda', { ascending: true })
        .order('destination_brgy', { ascending: true });

      // Apply filter if not 'all'
      if (filter !== 'all') {
        query = query.eq('origin_toda', filter);
      }

      const { data, error } = await query;

      if (error) {
        console.error('Error fetching fare matrix:', error);
        Alert.alert('Error', 'Failed to load fare matrix');
      } else {
        setFareMatrix(data || []);
      }
    } catch (error) {
      console.error('Error:', error);
      Alert.alert('Error', 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchFareMatrix();
  }, [filter]);

  const openEditModal = (item: any) => {
    setSelectedFare(item);
    setNewFare(item.base_fare.toString());
    setModalVisible(true);
  };

  async function updateFare() {
    if (!newFare || isNaN(parseFloat(newFare))) {
      Alert.alert('Invalid Input', 'Please enter a valid fare amount');
      return;
    }

    const { error } = await supabase
      .from('fare_matrix')
      .update({ base_fare: parseFloat(newFare) })
      .eq('id', selectedFare.id);

    if (error) {
      Alert.alert("Error", "Failed to update fare.");
      console.error(error);
    } else {
      Alert.alert("Success", 
        `${selectedFare.origin_toda} → ${selectedFare.destination_brgy} fare updated to ₱${newFare}.`,
        [{ text: "OK", onPress: () => {
          setModalVisible(false);
          fetchFareMatrix();
        }}]
      );
    }
  }

  const TODAFilterButton = ({ name, active }: { name: string; active: boolean }) => (
    <TouchableOpacity 
      style={[styles.filterButton, active && styles.filterButtonActive]}
      onPress={() => setFilter(name === 'All TODAs' ? 'all' : name)}
    >
      <Text style={[styles.filterButtonText, active && styles.filterButtonTextActive]}>
        {name}
      </Text>
    </TouchableOpacity>
  );

  const FareCard = ({ item }: { item: any }) => (
    <View style={styles.fareCard}>
      <View style={styles.routeInfo}>
        <View style={styles.routeHeader}>
          <View style={[styles.todaBadge, { backgroundColor: getTODAColor(item.origin_toda) }]}>
            <Ionicons name="location-outline" size={12} color={white} />
            <Text style={styles.todaText}>{item.origin_toda}</Text>
          </View>
          <Ionicons name="arrow-forward" size={16} color="#94A3B8" style={styles.arrowIcon} />
          <View style={styles.destinationBadge}>
            <Ionicons name="flag-outline" size={12} color={deepNavy} />
            <Text style={styles.destinationText}>{item.destination_brgy}</Text>
          </View>
        </View>
        
        <View style={styles.distanceInfo}>
          <Ionicons name="analytics-outline" size={14} color="#94A3B8" />
          <Text style={styles.distanceText}>{item.distance_category || 'Standard Distance'}</Text>
        </View>
      </View>

      <View style={styles.fareInfo}>
        <Text style={styles.fareAmount}>₱{item.base_fare}</Text>
        <Text style={styles.fareLabel}>Base Fare</Text>
      </View>

      <TouchableOpacity 
        style={styles.editButton}
        onPress={() => openEditModal(item)}
      >
        <LinearGradient
          colors={[oceanDeep, oceanBlue]}
          style={styles.editButtonGradient}
        >
          <Ionicons name="pencil" size={18} color={white} />
        </LinearGradient>
      </TouchableOpacity>
    </View>
  );

  const getTODAColor = (toda: string) => {
    switch(toda) {
      case 'Tibagan': return oceanBlue;
      case 'Malamig': return tropicalTeal;
      case 'Poblacion': return sunshineYellow;
      default: return oceanBlue;
    }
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
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Header Section */}
        <View style={styles.headerSection}>
          {/* Decorative Travel Icons */}
          <View style={styles.decorativeIcons}>
            <Ionicons name="map-outline" size={40} color="rgba(255, 255, 255, 0.15)" style={styles.icon1} />
            <Ionicons name="cash-outline" size={36} color="rgba(255, 255, 255, 0.12)" style={styles.icon2} />
            <Ionicons name="calculator-outline" size={32} color="rgba(255, 255, 255, 0.15)" style={styles.icon3} />
            <Ionicons name="location-outline" size={38} color="rgba(255, 255, 255, 0.12)" style={styles.icon4} />
            <Ionicons name="navigate-outline" size={34} color="rgba(255, 255, 255, 0.15)" style={styles.icon5} />
            <Ionicons name="layers-outline" size={30} color="rgba(255, 255, 255, 0.12)" style={styles.icon6} />
          </View>
          
          <View style={styles.headerTextContainer}>
            <Text style={styles.greeting}>Fare Matrix 🗺️</Text>
            <Text style={styles.subtitle}>
              Manage tricycle fares across Bustos
            </Text>
          </View>

          {/* Stats Card */}
          <View style={styles.statsCard}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{fareMatrix.length}</Text>
              <Text style={styles.statLabel}>Fare Routes</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Ionicons name="swap-horizontal" size={24} color={sunshineYellow} />
              <Text style={styles.statLabel}>3 TODAs × 14 Barangays</Text>
            </View>
          </View>
        </View>

        {/* Main Content */}
        <View style={styles.mainContent}>
          {/* TODA Filters */}
          <View style={styles.filtersSection}>
            <Text style={styles.sectionTitle}>Filter by TODA</Text>
            <View style={styles.filtersRow}>
              {['All TODAs', 'Tibagan', 'Malamig', 'Poblacion'].map((toda) => (
                <TODAFilterButton 
                  key={toda}
                  name={toda}
                  active={filter === (toda === 'All TODAs' ? 'all' : toda)}
                />
              ))}
            </View>
          </View>

          {/* Fare List */}
          <View style={styles.fareListSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                {filter === 'all' ? 'All Fare Routes' : `${filter} TODA Routes`}
              </Text>
              <Text style={styles.routeCount}>{fareMatrix.length} routes</Text>
            </View>

            {fareMatrix.length > 0 ? (
              fareMatrix.map((item) => (
                <FareCard key={item.id} item={item} />
              ))
            ) : (
              <View style={styles.emptyState}>
                <Ionicons name="receipt-outline" size={70} color={lightGray} />
                <Text style={styles.emptyTitle}>No Fare Routes Found</Text>
                <Text style={styles.emptySubtitle}>
                  {filter !== 'all' 
                    ? `No fare routes for ${filter} TODA yet.`
                    : 'No fare matrix data available.'
                  }
                </Text>
                <TouchableOpacity 
                  style={styles.refreshBtn}
                  onPress={fetchFareMatrix}
                >
                  <Ionicons name="refresh" size={18} color={oceanBlue} />
                  <Text style={styles.refreshText}>Refresh</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          <View style={styles.spacer} />
        </View>
      </ScrollView>

      {/* Edit Fare Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <LinearGradient
              colors={[oceanDeep, oceanBlue]}
              style={styles.modalHeader}
            >
              <Text style={styles.modalTitle}>Update Fare</Text>
              <TouchableOpacity 
                style={styles.modalCloseButton}
                onPress={() => setModalVisible(false)}
              >
                <Ionicons name="close" size={24} color={white} />
              </TouchableOpacity>
            </LinearGradient>

            <View style={styles.modalBody}>
              {selectedFare && (
                <>
                  <View style={styles.routeDisplay}>
                    <View style={styles.modalRouteBadge}>
                      <Ionicons name="location" size={14} color={white} />
                      <Text style={styles.modalRouteText}>{selectedFare.origin_toda}</Text>
                    </View>
                    <Ionicons name="arrow-forward" size={20} color="#94A3B8" style={styles.modalArrow} />
                    <View style={styles.modalRouteBadge}>
                      <Ionicons name="flag" size={14} color={white} />
                      <Text style={styles.modalRouteText}>{selectedFare.destination_brgy}</Text>
                    </View>
                  </View>

                  <View style={styles.inputContainer}>
                    <Text style={styles.inputLabel}>New Base Fare (₱)</Text>
                    <TextInput
                      style={styles.input}
                      keyboardType="numeric"
                      value={newFare}
                      onChangeText={setNewFare}
                      placeholder="Enter amount"
                      placeholderTextColor="#94A3B8"
                    />
                    <Text style={styles.inputHelp}>
                      Current: ₱{selectedFare.base_fare}
                    </Text>
                  </View>
                </>
              )}

              <View style={styles.modalButtons}>
                <TouchableOpacity 
                  style={[styles.modalButton, styles.cancelButton]}
                  onPress={() => setModalVisible(false)}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.modalButton, styles.saveButton]}
                  onPress={updateFare}
                >
                  <LinearGradient
                    colors={[lushGreen, '#00C853']}
                    style={styles.saveButtonGradient}
                  >
                    <Ionicons name="checkmark" size={18} color={white} />
                    <Text style={styles.saveButtonText}>Save Changes</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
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
    marginBottom: 30,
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
  statsCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 20,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  statItem: {
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  statNumber: {
    fontSize: 36,
    fontWeight: '800',
    color: white,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '600',
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  mainContent: {
    backgroundColor: white,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    paddingTop: 30,
    paddingBottom: 20,
    minHeight: 600,
  },
  filtersSection: {
    paddingHorizontal: 20,
    marginBottom: 20,
    backgroundColor: 'transparent',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: deepNavy,
    marginBottom: 15,
  },
  filtersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    backgroundColor: 'transparent',
  },
  filterButton: {
    backgroundColor: lightGray,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  filterButtonActive: {
    backgroundColor: oceanBlue,
    borderColor: oceanBlue,
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: deepNavy,
  },
  filterButtonTextActive: {
    color: white,
  },
  fareListSection: {
    paddingHorizontal: 20,
    backgroundColor: 'transparent',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
    backgroundColor: 'transparent',
  },
  routeCount: {
    fontSize: 14,
    color: oceanBlue,
    fontWeight: '700',
  },
  fareCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: lightGray,
    borderRadius: 20,
    padding: 20,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  routeInfo: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  routeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    backgroundColor: 'transparent',
  },
  todaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  todaText: {
    color: white,
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 4,
  },
  arrowIcon: {
    marginHorizontal: 8,
  },
  destinationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(26, 115, 232, 0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  destinationText: {
    color: deepNavy,
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 4,
  },
  distanceInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  distanceText: {
    fontSize: 13,
    color: '#64748B',
    marginLeft: 6,
  },
  fareInfo: {
    alignItems: 'center',
    marginHorizontal: 16,
    backgroundColor: 'transparent',
  },
  fareAmount: {
    fontSize: 22,
    fontWeight: '800',
    color: oceanBlue,
  },
  fareLabel: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
    fontWeight: '600',
  },
  editButton: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  editButtonGradient: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 40,
    backgroundColor: 'transparent',
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: deepNavy,
    marginTop: 20,
    marginBottom: 12,
  },
  emptySubtitle: {
    fontSize: 16,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: lightGray,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  refreshText: {
    color: oceanBlue,
    fontSize: 14,
    fontWeight: '700',
    marginLeft: 8,
  },
  spacer: {
    height: 40,
    backgroundColor: 'transparent',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    backgroundColor: white,
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: deepNavy,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 25,
    elevation: 15,
  },
  modalHeader: {
    padding: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: white,
  },
  modalCloseButton: {
    padding: 4,
  },
  modalBody: {
    padding: 24,
    backgroundColor: 'transparent',
  },
  routeDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    backgroundColor: 'transparent',
  },
  modalRouteBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: oceanBlue,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  modalRouteText: {
    color: white,
    fontSize: 14,
    fontWeight: '700',
    marginLeft: 6,
  },
  modalArrow: {
    marginHorizontal: 16,
  },
  inputContainer: {
    marginBottom: 24,
    backgroundColor: 'transparent',
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: deepNavy,
    marginBottom: 8,
  },
  input: {
    backgroundColor: lightGray,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 16,
    fontSize: 18,
    color: deepNavy,
    fontWeight: '600',
  },
  inputHelp: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 8,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: 'transparent',
  },
  modalButton: {
    flex: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  cancelButton: {
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  saveButton: {
    overflow: 'hidden',
  },
  cancelButtonText: {
    paddingVertical: 16,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: '#64748B',
  },
  saveButtonGradient: {
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonText: {
    color: white,
    fontSize: 16,
    fontWeight: '700',
    marginLeft: 8,
  },
});