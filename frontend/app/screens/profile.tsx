import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface UserProfile {
  id: string;
  name: string;
  email: string;
  picture?: string;
  bio?: string;
  followers: string[];
  following: string[];
  badges: string[];
  coins: number;
  items_count: number;
  posts_count: number;
}

const BADGE_INFO: Record<string, { icon: string; name: string; description: string }> = {
  first_seller: {
    icon: 'trophy',
    name: 'First Sale',
    description: 'Listed your first item',
  },
  eco_warrior: {
    icon: 'leaf',
    name: 'Eco Warrior',
    description: 'Promoting sustainable fashion',
  },
  style_icon: {
    icon: 'star',
    name: 'Style Icon',
    description: '10+ outfit posts',
  },
};

export default function ProfileScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const token = await AsyncStorage.getItem('session_token');
      const response = await axios.get(`${BACKEND_URL}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      // Get profile stats
      const userId = response.data.id || response.data._id;
      const statsResponse = await axios.get(`${BACKEND_URL}/api/profile/${userId}`);
      
      setProfile(statsResponse.data);
    } catch (error) {
      console.error('Failed to load profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          try {
            const token = await AsyncStorage.getItem('session_token');
            await axios.post(
              `${BACKEND_URL}/api/auth/logout`,
              {},
              { headers: { Authorization: `Bearer ${token}` } }
            );
          } catch (error) {
            console.error('Logout error:', error);
          } finally {
            await AsyncStorage.clear();
            router.replace('/login');
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#2FD5B7" />
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>Failed to load profile</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        {profile.picture ? (
          <Image source={{ uri: profile.picture }} style={styles.profileImage} />
        ) : (
          <View style={styles.profileImagePlaceholder}>
            <Ionicons name="person" size={48} color="#F5F5F5" />
          </View>
        )}
        
        <Text style={styles.name}>{profile.name}</Text>
        <Text style={styles.email}>{profile.email}</Text>
        
        {profile.bio && <Text style={styles.bio}>{profile.bio}</Text>}

        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{profile.items_count}</Text>
            <Text style={styles.statLabel}>Listings</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{profile.posts_count}</Text>
            <Text style={styles.statLabel}>Posts</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{profile.followers.length}</Text>
            <Text style={styles.statLabel}>Followers</Text>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Ionicons name="wallet" size={24} color="#2FD5B7" />
          <Text style={styles.sectionTitle}>StyleX Coins</Text>
        </View>
        <View style={styles.coinsCard}>
          <Text style={styles.coinsValue}>{profile.coins}</Text>
          <Text style={styles.coinsLabel}>coins</Text>
          <Text style={styles.coinsInfo}>Earn coins by selling, posting & engaging!</Text>
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Ionicons name="medal" size={24} color="#2FD5B7" />
          <Text style={styles.sectionTitle}>Badges</Text>
        </View>
        
        {profile.badges && profile.badges.length > 0 ? (
          <View style={styles.badgesContainer}>
            {profile.badges.map((badgeId) => {
              const badge = BADGE_INFO[badgeId];
              if (!badge) return null;
              
              return (
                <View key={badgeId} style={styles.badgeCard}>
                  <View style={styles.badgeIcon}>
                    <Ionicons name={badge.icon as any} size={28} color="#2FD5B7" />
                  </View>
                  <Text style={styles.badgeName}>{badge.name}</Text>
                  <Text style={styles.badgeDescription}>{badge.description}</Text>
                </View>
              );
            })}
          </View>
        ) : (
          <View style={styles.noBadges}>
            <Text style={styles.noBadgesText}>No badges yet</Text>
            <Text style={styles.noBadgesSubtext}>Start selling and posting to earn badges!</Text>
          </View>
        )}
      </View>

      <View style={styles.section}>
        <TouchableOpacity style={styles.menuItem}>
          <Ionicons name="settings-outline" size={24} color="#F5F5F5" />
          <Text style={styles.menuItemText}>Settings</Text>
          <Ionicons name="chevron-forward" size={20} color="#F5F5F5" opacity={0.5} />
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.menuItem}>
          <Ionicons name="help-circle-outline" size={24} color="#F5F5F5" />
          <Text style={styles.menuItemText}>Help & Support</Text>
          <Ionicons name="chevron-forward" size={20} color="#F5F5F5" opacity={0.5} />
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.menuItem}>
          <Ionicons name="information-circle-outline" size={24} color="#F5F5F5" />
          <Text style={styles.menuItemText}>About StyleX</Text>
          <Ionicons name="chevron-forward" size={20} color="#F5F5F5" opacity={0.5} />
        </TouchableOpacity>
        
        <TouchableOpacity style={[styles.menuItem, styles.logoutItem]} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={24} color="#FF6B6B" />
          <Text style={[styles.menuItemText, styles.logoutText]}>Logout</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>StyleX v1.0.0</Text>
        <Text style={styles.footerText}>Sustainable Fashion Marketplace</Text>
      </View>
    </ScrollView>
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
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#3A424A',
  },
  profileImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
    marginBottom: 16,
  },
  profileImagePlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#2FD5B7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  name: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#F5F5F5',
    marginBottom: 4,
  },
  email: {
    fontSize: 14,
    color: '#F5F5F5',
    opacity: 0.7,
    marginBottom: 16,
  },
  bio: {
    fontSize: 14,
    color: '#F5F5F5',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2FD5B7',
  },
  statLabel: {
    fontSize: 12,
    color: '#F5F5F5',
    opacity: 0.7,
    marginTop: 4,
  },
  statDivider: {
    width: 1,
    height: '100%',
    backgroundColor: '#3A424A',
  },
  section: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#3A424A',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#F5F5F5',
  },
  coinsCard: {
    backgroundColor: '#3A424A',
    padding: 24,
    borderRadius: 12,
    alignItems: 'center',
  },
  coinsValue: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#2FD5B7',
  },
  coinsLabel: {
    fontSize: 16,
    color: '#F5F5F5',
    opacity: 0.8,
    marginTop: 4,
  },
  coinsInfo: {
    fontSize: 12,
    color: '#F5F5F5',
    opacity: 0.6,
    marginTop: 12,
    textAlign: 'center',
  },
  badgesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  badgeCard: {
    backgroundColor: '#3A424A',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    width: '48%',
  },
  badgeIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#444D56',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  badgeName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F5F5F5',
    marginBottom: 4,
    textAlign: 'center',
  },
  badgeDescription: {
    fontSize: 11,
    color: '#F5F5F5',
    opacity: 0.6,
    textAlign: 'center',
  },
  noBadges: {
    backgroundColor: '#3A424A',
    padding: 32,
    borderRadius: 12,
    alignItems: 'center',
  },
  noBadgesText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F5F5F5',
    marginBottom: 8,
  },
  noBadgesSubtext: {
    fontSize: 12,
    color: '#F5F5F5',
    opacity: 0.6,
    textAlign: 'center',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    gap: 12,
  },
  menuItemText: {
    flex: 1,
    fontSize: 16,
    color: '#F5F5F5',
  },
  logoutItem: {
    borderTopWidth: 1,
    borderTopColor: '#3A424A',
    marginTop: 8,
  },
  logoutText: {
    color: '#FF6B6B',
  },
  footer: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  footerText: {
    fontSize: 12,
    color: '#F5F5F5',
    opacity: 0.5,
    marginBottom: 4,
  },
  errorText: {
    color: '#FF6B6B',
    fontSize: 16,
  },
});
