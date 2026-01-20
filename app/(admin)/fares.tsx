import React, { useEffect, useState } from 'react';
import { StyleSheet, FlatList, TouchableOpacity, TextInput, Modal, Alert } from 'react-native';
import { Text, View } from '@/components/Themed';
import { supabase } from '@/lib/supabase';
import { FontAwesome } from '@expo/vector-icons';

const brandBlue = '#1D63B4';
const brandGold = '#EBC351';

export default function FareMatrixScreen() {
  const [barangays, setBarangays] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedBarangay, setSelectedBarangay] = useState<any>(null);
  const [newFare, setNewFare] = useState('');
  const [modalVisible, setModalVisible] = useState(false);

  useEffect(() => {
    fetchFares();
  }, []);

  async function fetchFares() {
    setLoading(true);
    const { data, error } = await supabase
      .from('fare_matrix')
      .select('*')
      .order('barangay_name', { ascending: true });

    if (data) setBarangays(data);
    setLoading(false);
  }

  const openEditModal = (item: any) => {
    setSelectedBarangay(item);
    setNewFare(item.base_fare.toString());
    setModalVisible(true);
  };

  async function updateFare() {
    const { error } = await supabase
      .from('fare_matrix')
      .update({ base_fare: parseFloat(newFare) })
      .eq('id', selectedBarangay.id);

    if (!error) {
      Alert.alert("Success", `${selectedBarangay.barangay_name} fare updated.`);
      setModalVisible(false);
      fetchFares();
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Bustos Fare Matrix</Text>
        <Text style={styles.subtitle}>Manage base fares for all 14 Barangays</Text>
      </View>

      <FlatList
        data={barangays}
        keyExtractor={(item) => item.id.toString()}
        refreshing={loading}
        onRefresh={fetchFares}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View style={styles.fareCard}>
            <View style={styles.info}>
              <Text style={styles.barangayName}>{item.barangay_name}</Text>
              <Text style={styles.fareAmount}>Base Fare: ₱{item.base_fare}</Text>
            </View>
            <TouchableOpacity style={styles.editBtn} onPress={() => openEditModal(item)}>
              <FontAwesome name="edit" size={18} color={brandBlue} />
            </TouchableOpacity>
          </View>
        )}
      />

      {/* EDIT MODAL */}
      <Modal visible={modalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Update Fare: {selectedBarangay?.barangay_name}</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={newFare}
              onChangeText={setNewFare}
              placeholder="Enter new amount"
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={updateFare}>
                <Text style={styles.saveText}>Save Changes</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  header: { padding: 20, borderBottomWidth: 1, borderBottomColor: '#F2F2F2' },
  title: { fontSize: 22, fontWeight: '800', color: brandBlue },
  subtitle: { fontSize: 14, color: '#666', marginTop: 4 },
  list: { padding: 20 },
  fareCard: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#FFFFFF', 
    padding: 15, 
    borderRadius: 12, 
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  info: { flex: 1 },
  barangayName: { fontSize: 16, fontWeight: '700', color: brandBlue },
  fareAmount: { fontSize: 14, color: '#666', marginTop: 2 },
  editBtn: { backgroundColor: brandGold, padding: 10, borderRadius: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: '#FFF', width: '85%', padding: 25, borderRadius: 20 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: brandBlue, marginBottom: 20 },
  input: { borderWidth: 1, borderColor: '#DDD', borderRadius: 10, padding: 12, fontSize: 18, marginBottom: 20 },
  modalButtons: { flexDirection: 'row', justifyContent: 'flex-end' },
  cancelBtn: { padding: 12, marginRight: 10 },
  cancelText: { color: '#999', fontWeight: 'bold' },
  saveBtn: { backgroundColor: brandBlue, paddingVertical: 12, paddingHorizontal: 20, borderRadius: 10 },
  saveText: { color: '#FFF', fontWeight: 'bold' }
});