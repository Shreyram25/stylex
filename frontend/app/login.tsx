import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, SafeAreaView } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function Login() {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    // Listen for redirect from auth
    const subscription = Linking.addEventListener('url', handleDeepLink);
    
    // Check if app was opened with a URL
    Linking.getInitialURL().then((url) => {
      if (url) {
        handleDeepLink({ url });
      }
    });

    return () => subscription.remove();
  }, []);

  const handleDeepLink = async ({ url }: { url: string }) => {
    const sessionIdMatch = url.match(/#session_id=([^&]+)/);
    
    if (sessionIdMatch) {
      const sessionId = sessionIdMatch[1];
      await exchangeSessionId(sessionId);
    }
  };

  const exchangeSessionId = async (sessionId: string) => {
    try {
      setLoading(true);
      const response = await axios.post(
        `${BACKEND_URL}/api/auth/session`,
        {},
        {
          headers: { 'X-Session-ID': sessionId }
        }
      );

      if (response.data) {
        // Store session token
        await AsyncStorage.setItem('session_token', response.data.session_token || sessionId);
        await AsyncStorage.setItem('user_data', JSON.stringify(response.data));
        
        // Navigate to main app
        router.replace('/main');
      }
    } catch (error) {
      console.error('Session exchange failed:', error);
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      setLoading(true);
      const redirectUrl = Linking.createURL('/');
      const authUrl = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
      
      await WebBrowser.openBrowserAsync(authUrl);
    } catch (error) {
      console.error('Login failed:', error);
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.logo}>StyleX</Text>
        <Text style={styles.tagline}>Thrift. Style. Sustain.</Text>
        
        <View style={styles.features}>
          <Text style={styles.featureText}>🛍️ Buy, Sell & Rent Thrifted Fashion</Text>
          <Text style={styles.featureText}>👗 Discover Trending Outfits</Text>
          <Text style={styles.featureText}>🤖 AI-Powered Wardrobe Suggestions</Text>
          <Text style={styles.featureText}>🌱 Earn Eco Badges & Coins</Text>
        </View>

        <TouchableOpacity 
          style={styles.loginButton}
          onPress={handleGoogleLogin}
          disabled={loading}
        >
          <Text style={styles.loginButtonText}>
            {loading ? 'Loading...' : 'Continue with Google'}
          </Text>
        </TouchableOpacity>
        
        <Text style={styles.footer}>Join the sustainable fashion revolution</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#444D56',
  },
  content: {
    flex: 1,
    paddingHorizontal: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logo: {
    fontSize: 56,
    fontWeight: 'bold',
    color: '#2FD5B7',
    marginBottom: 8,
  },
  tagline: {
    fontSize: 18,
    color: '#F5F5F5',
    marginBottom: 48,
    opacity: 0.8,
  },
  features: {
    marginBottom: 48,
    alignItems: 'flex-start',
    width: '100%',
  },
  featureText: {
    fontSize: 16,
    color: '#F5F5F5',
    marginBottom: 16,
    lineHeight: 24,
  },
  loginButton: {
    backgroundColor: '#2FD5B7',
    paddingVertical: 16,
    paddingHorizontal: 48,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
    marginBottom: 24,
  },
  loginButtonText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#444D56',
  },
  footer: {
    fontSize: 14,
    color: '#F5F5F5',
    opacity: 0.6,
    textAlign: 'center',
  },
});
