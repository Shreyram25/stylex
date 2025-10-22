import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, Image, TouchableOpacity, Alert, ActivityIndicator, Modal, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface WardrobeItem {
  id: string;
  user_id: string;
  name: string;
  category: string;
  color: string;
  image: string;
}

export default function WardrobeScreen() {
  const [items, setItems] = useState<WardrobeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [suggestionLoading, setSuggestionLoading] = useState(false);
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newItem, setNewItem] = useState({
    name: '',
    category: 'tops',
    color: '',
    image: '',
  });

  const categories = ['tops', 'bottoms', 'shoes', 'accessories'];

  useEffect(() => {
    loadItems();
  }, []);

  const loadItems = async () => {
    try {
      const token = await AsyncStorage.getItem('session_token');
      const response = await axios.get(`${BACKEND_URL}/api/wardrobe/items`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setItems(response.data);
    } catch (error) {
      console.error('Failed to load wardrobe:', error);
    } finally {
      setLoading(false);
    }
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      setNewItem({ ...newItem, image: result.assets[0].base64 });
    }
  };

  const addItem = async () => {
    if (!newItem.name || !newItem.color || !newItem.image) {
      Alert.alert('Error', 'Please fill all fields and select an image');
      return;
    }

    try {
      const token = await AsyncStorage.getItem('session_token');
      await axios.post(`${BACKEND_URL}/api/wardrobe/items`, newItem, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setShowAddModal(false);
      setNewItem({ name: '', category: 'tops', color: '', image: '' });
      loadItems();
      Alert.alert('Success', 'Item added to wardrobe!');
    } catch (error) {
      console.error('Failed to add item:', error);
      Alert.alert('Error', 'Failed to add item');
    }
  };

  const getOutfitSuggestion = async () => {
    try {
      setSuggestionLoading(true);
      const token = await AsyncStorage.getItem('session_token');
      const response = await axios.post(
        `${BACKEND_URL}/api/wardrobe/suggest-outfit`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setSuggestion(response.data.suggestion);
    } catch (error) {
      console.error('Failed to get suggestion:', error);
      Alert.alert('Error', 'Failed to get outfit suggestion');
    } finally {
      setSuggestionLoading(false);
    }
  };

  const renderItem = ({ item }: { item: WardrobeItem }) => (
    <View style={styles.itemCard}>
      <Image
        source={{ uri: `data:image/jpeg;base64,${item.image}` }}
        style={styles.itemImage}
        resizeMode="cover"
      />
      <View style={styles.itemInfo}>
        <Text style={styles.itemName}>{item.name}</Text>
        <View style={styles.itemTags}>
          <View style={styles.tag}>
            <Text style={styles.tagText}>{item.category}</Text>
          </View>
          <View style={[styles.colorTag, { backgroundColor: item.color || '#999' }]} />
        </View>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#2FD5B7" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>My Wardrobe</Text>
          <Text style={styles.headerSubtitle}>{items.length} items</Text>
        </View>
        <TouchableOpacity style={styles.addButton} onPress={() => setShowAddModal(true)}>
          <Ionicons name="add" size={24} color="#444D56" />
        </TouchableOpacity>
      </View>

      {items.length > 1 && (
        <TouchableOpacity
          style={styles.suggestButton}
          onPress={getOutfitSuggestion}
          disabled={suggestionLoading}
        >
          <Ionicons name="bulb" size={20} color="#444D56" />
          <Text style={styles.suggestButtonText}>
            {suggestionLoading ? 'Generating...' : 'Get AI Outfit Suggestion'}
          </Text>
        </TouchableOpacity>
      )}

      {suggestion && (
        <View style={styles.suggestionCard}>
          <View style={styles.suggestionHeader}>
            <Ionicons name="sparkles" size={20} color="#2FD5B7" />
            <Text style={styles.suggestionTitle}>Style Suggestion</Text>
          </View>
          <Text style={styles.suggestionText}>{suggestion}</Text>
          <TouchableOpacity onPress={() => setSuggestion(null)}>
            <Text style={styles.dismissText}>Dismiss</Text>
          </TouchableOpacity>
        </View>
      )}

      <FlatList
        data={items}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={styles.row}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="shirt-outline" size={64} color="#F5F5F5" opacity={0.3} />
            <Text style={styles.emptyText}>Your wardrobe is empty</Text>
            <Text style={styles.emptySubText}>Add items to get AI outfit suggestions!</Text>
          </View>
        }
      />

      <Modal visible={showAddModal} animationType="slide" transparent>
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Item</Text>
              <TouchableOpacity onPress={() => setShowAddModal(false)}>
                <Ionicons name="close" size={24} color="#F5F5F5" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.input}
              placeholder="Item name"
              placeholderTextColor="#999"
              value={newItem.name}
              onChangeText={(text) => setNewItem({ ...newItem, name: text })}
            />

            <View style={styles.categorySelector}>
              {categories.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[
                    styles.categoryOption,
                    newItem.category === cat && styles.categoryOptionActive,
                  ]}
                  onPress={() => setNewItem({ ...newItem, category: cat })}
                >
                  <Text
                    style={[
                      styles.categoryOptionText,
                      newItem.category === cat && styles.categoryOptionTextActive,
                    ]}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={styles.input}
              placeholder="Color (e.g., #FF0000 or red)"
              placeholderTextColor="#999"
              value={newItem.color}
              onChangeText={(text) => setNewItem({ ...newItem, color: text })}
            />

            <TouchableOpacity style={styles.imagePickerButton} onPress={pickImage}>
              {newItem.image ? (
                <Image
                  source={{ uri: `data:image/jpeg;base64,${newItem.image}` }}
                  style={styles.previewImage}
                />
              ) : (
                <View>
                  <Ionicons name="camera" size={32} color="#2FD5B7" />
                  <Text style={styles.imagePickerText}>Select Image</Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity style={styles.saveButton} onPress={addItem}>
              <Text style={styles.saveButtonText}>Add to Wardrobe</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#444D56',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#444D56',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#3A424A',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#F5F5F5',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#F5F5F5',
    opacity: 0.6,
    marginTop: 4,
  },
  addButton: {
    backgroundColor: '#2FD5B7',
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  suggestButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2FD5B7',
    marginHorizontal: 16,
    marginVertical: 16,
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  suggestButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#444D56',
  },
  suggestionCard: {
    backgroundColor: '#3A424A',
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#2FD5B7',
  },
  suggestionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  suggestionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F5F5F5',
  },
  suggestionText: {
    fontSize: 14,
    color: '#F5F5F5',
    lineHeight: 20,
    marginBottom: 12,
  },
  dismissText: {
    fontSize: 14,
    color: '#2FD5B7',
    fontWeight: '600',
  },
  row: {
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  itemCard: {
    backgroundColor: '#3A424A',
    borderRadius: 12,
    overflow: 'hidden',
    width: '48%',
  },
  itemImage: {
    width: '100%',
    height: 180,
    backgroundColor: '#2A3138',
  },
  itemInfo: {
    padding: 12,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F5F5F5',
    marginBottom: 8,
  },
  itemTags: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tag: {
    backgroundColor: '#2A3138',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  tagText: {
    fontSize: 10,
    color: '#F5F5F5',
    fontWeight: '500',
  },
  colorTag: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#F5F5F5',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 100,
  },
  emptyText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#F5F5F5',
    marginTop: 16,
  },
  emptySubText: {
    fontSize: 14,
    color: '#F5F5F5',
    opacity: 0.6,
    marginTop: 8,
    textAlign: 'center',
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalContent: {
    backgroundColor: '#444D56',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#F5F5F5',
  },
  input: {
    backgroundColor: '#3A424A',
    color: '#F5F5F5',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    fontSize: 16,
  },
  categorySelector: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  categoryOption: {
    backgroundColor: '#3A424A',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
  },
  categoryOptionActive: {
    backgroundColor: '#2FD5B7',
  },
  categoryOptionText: {
    color: '#F5F5F5',
    fontSize: 14,
    fontWeight: '500',
  },
  categoryOptionTextActive: {
    color: '#444D56',
    fontWeight: '600',
  },
  imagePickerButton: {
    backgroundColor: '#3A424A',
    height: 200,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#2FD5B7',
    borderStyle: 'dashed',
  },
  previewImage: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
  },
  imagePickerText: {
    color: '#2FD5B7',
    fontSize: 14,
    marginTop: 8,
  },
  saveButton: {
    backgroundColor: '#2FD5B7',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#444D56',
  },
});
