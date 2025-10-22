import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, Image, TouchableOpacity, TextInput, RefreshControl, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface MarketplaceItem {
  id: string;
  user_id: string;
  user_name?: string;
  user_picture?: string;
  title: string;
  description: string;
  price: number;
  item_type: string;
  category: string;
  size: string;
  condition: string;
  images: string[];
  promoted: boolean;
  likes: number;
  status: string;
}

export default function MarketplaceScreen() {
  const [items, setItems] = useState<MarketplaceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const categories = ['all', 'tops', 'bottoms', 'shoes', 'accessories'];

  useEffect(() => {
    loadItems();
  }, [selectedCategory]);

  const loadItems = async () => {
    try {
      let url = `${BACKEND_URL}/api/marketplace/items`;
      const params: any = {};
      
      if (selectedCategory && selectedCategory !== 'all') {
        params.category = selectedCategory;
      }
      if (searchQuery) {
        params.search = searchQuery;
      }

      const response = await axios.get(url, { params });
      setItems(response.data);
    } catch (error) {
      console.error('Failed to load items:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handlePurchase = async (itemId: string, price: number) => {
    try {
      const token = await AsyncStorage.getItem('session_token');
      await axios.post(
        `${BACKEND_URL}/api/marketplace/items/${itemId}/purchase`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      alert(`Purchase successful! Mock payment of $${price} completed.`);
      loadItems();
    } catch (error: any) {
      alert(error.response?.data?.detail || 'Purchase failed');
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadItems();
  };

  const renderItem = ({ item }: { item: MarketplaceItem }) => (
    <View style={styles.itemCard}>
      {item.images && item.images.length > 0 && (
        <Image
          source={{ uri: `data:image/jpeg;base64,${item.images[0]}` }}
          style={styles.itemImage}
          resizeMode="cover"
        />
      )}
      
      {item.promoted && (
        <View style={styles.promotedBadge}>
          <Ionicons name="flash" size={16} color="#444D56" />
          <Text style={styles.promotedText}>Promoted</Text>
        </View>
      )}

      <View style={styles.itemInfo}>
        <View style={styles.itemHeader}>
          <Text style={styles.itemTitle}>{item.title}</Text>
          <Text style={styles.itemPrice}>${item.price}</Text>
        </View>
        
        <Text style={styles.itemDescription} numberOfLines={2}>
          {item.description}
        </Text>

        <View style={styles.itemDetails}>
          <View style={styles.detailBadge}>
            <Text style={styles.detailText}>{item.size}</Text>
          </View>
          <View style={styles.detailBadge}>
            <Text style={styles.detailText}>{item.condition}</Text>
          </View>
          <View style={[styles.detailBadge, { backgroundColor: '#2FD5B7' }]}>
            <Text style={[styles.detailText, { color: '#444D56' }]}>
              {item.item_type}
            </Text>
          </View>
        </View>

        <View style={styles.itemFooter}>
          <View style={styles.sellerInfo}>
            {item.user_picture ? (
              <Image source={{ uri: item.user_picture }} style={styles.sellerAvatar} />
            ) : (
              <View style={styles.sellerAvatarPlaceholder}>
                <Ionicons name="person" size={12} color="#F5F5F5" />
              </View>
            )}
            <Text style={styles.sellerName}>{item.user_name || 'Seller'}</Text>
          </View>

          {item.status === 'active' ? (
            <TouchableOpacity
              style={styles.buyButton}
              onPress={() => handlePurchase(item.id, item.price)}
            >
              <Text style={styles.buyButtonText}>Buy Now</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.soldBadge}>
              <Text style={styles.soldText}>Sold</Text>
            </View>
          )}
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
      <View style={styles.searchBar}>
        <Ionicons name="search" size={20} color="#F5F5F5" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search items..."
          placeholderTextColor="#999"
          value={searchQuery}
          onChangeText={setSearchQuery}
          onSubmitEditing={loadItems}
        />
      </View>

      <View style={styles.categoriesContainer}>
        {categories.map((category) => (
          <TouchableOpacity
            key={category}
            style={[
              styles.categoryButton,
              (selectedCategory === category || (selectedCategory === null && category === 'all')) &&
                styles.categoryButtonActive,
            ]}
            onPress={() => setSelectedCategory(category === 'all' ? null : category)}
          >
            <Text
              style={[
                styles.categoryText,
                (selectedCategory === category || (selectedCategory === null && category === 'all')) &&
                  styles.categoryTextActive,
              ]}
            >
              {category.charAt(0).toUpperCase() + category.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={items}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={styles.row}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2FD5B7" />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="cart-outline" size={64} color="#F5F5F5" opacity={0.3} />
            <Text style={styles.emptyText}>No items found</Text>
            <Text style={styles.emptySubText}>Try adjusting your search or filters</Text>
          </View>
        }
      />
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
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3A424A',
    margin: 16,
    paddingHorizontal: 16,
    borderRadius: 12,
    height: 48,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: '#F5F5F5',
    fontSize: 16,
  },
  categoriesContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginBottom: 16,
    gap: 8,
  },
  categoryButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#3A424A',
  },
  categoryButtonActive: {
    backgroundColor: '#2FD5B7',
  },
  categoryText: {
    color: '#F5F5F5',
    fontSize: 14,
    fontWeight: '500',
  },
  categoryTextActive: {
    color: '#444D56',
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
  promotedBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#2FD5B7',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  promotedText: {
    color: '#444D56',
    fontSize: 10,
    fontWeight: '600',
  },
  itemInfo: {
    padding: 12,
  },
  itemHeader: {
    marginBottom: 4,
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F5F5F5',
    marginBottom: 4,
  },
  itemPrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2FD5B7',
  },
  itemDescription: {
    fontSize: 12,
    color: '#F5F5F5',
    opacity: 0.7,
    marginBottom: 8,
  },
  itemDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginBottom: 12,
  },
  detailBadge: {
    backgroundColor: '#2A3138',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  detailText: {
    fontSize: 10,
    color: '#F5F5F5',
    fontWeight: '500',
  },
  itemFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sellerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sellerAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginRight: 6,
  },
  sellerAvatarPlaceholder: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#2FD5B7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 6,
  },
  sellerName: {
    fontSize: 12,
    color: '#F5F5F5',
    opacity: 0.8,
  },
  buyButton: {
    backgroundColor: '#2FD5B7',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 8,
  },
  buyButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#444D56',
  },
  soldBadge: {
    backgroundColor: '#FF6B6B',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  soldText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#F5F5F5',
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
  },
});
