#!/usr/bin/env python3
"""
StyleX MVP Backend API Testing Suite
Tests all backend endpoints with proper authentication
"""

import requests
import json
import base64
from datetime import datetime
import uuid

# Configuration
BACKEND_URL = "https://outfit-ai-14.preview.emergentagent.com/api"
SESSION_TOKEN = "test_session_1761126820223"
USER_ID = "test-user-1761126820223"

# Test data
SAMPLE_IMAGE_B64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="

def make_request(method, endpoint, data=None, headers=None):
    """Make authenticated request to backend"""
    url = f"{BACKEND_URL}{endpoint}"
    
    # Default headers with auth
    default_headers = {
        "Authorization": f"Bearer {SESSION_TOKEN}",
        "Content-Type": "application/json"
    }
    
    if headers:
        default_headers.update(headers)
    
    try:
        if method.upper() == "GET":
            response = requests.get(url, headers=default_headers, params=data)
        elif method.upper() == "POST":
            response = requests.post(url, headers=default_headers, json=data)
        elif method.upper() == "PUT":
            response = requests.put(url, headers=default_headers, json=data)
        else:
            raise ValueError(f"Unsupported method: {method}")
        
        return response
    except Exception as e:
        print(f"❌ Request failed: {e}")
        return None

def test_auth_endpoints():
    """Test authentication endpoints"""
    print("\n🔐 Testing Auth Endpoints...")
    
    # Test /auth/me
    print("Testing GET /auth/me...")
    response = make_request("GET", "/auth/me")
    if response and response.status_code == 200:
        user_data = response.json()
        print(f"✅ Auth /me successful - User: {user_data.get('name')}")
        return True
    else:
        print(f"❌ Auth /me failed - Status: {response.status_code if response else 'No response'}")
        if response:
            print(f"   Response: {response.text}")
        return False

def test_marketplace_endpoints():
    """Test marketplace endpoints"""
    print("\n🛍️ Testing Marketplace Endpoints...")
    
    # Test create item
    print("Testing POST /marketplace/items...")
    item_data = {
        "title": "Vintage Denim Jacket",
        "description": "Classic blue denim jacket in excellent condition",
        "price": 45.99,
        "item_type": "buy",
        "category": "tops",
        "size": "M",
        "condition": "like-new",
        "images": [SAMPLE_IMAGE_B64]
    }
    
    response = make_request("POST", "/marketplace/items", item_data)
    if response and response.status_code == 200:
        created_item = response.json()
        item_id = created_item.get("id")
        print(f"✅ Create item successful - ID: {item_id}")
        
        # Test get all items
        print("Testing GET /marketplace/items...")
        response = make_request("GET", "/marketplace/items")
        if response and response.status_code == 200:
            items = response.json()
            print(f"✅ Get items successful - Found {len(items)} items")
        else:
            print(f"❌ Get items failed - Status: {response.status_code if response else 'No response'}")
        
        # Test get single item
        print(f"Testing GET /marketplace/items/{item_id}...")
        response = make_request("GET", f"/marketplace/items/{item_id}")
        if response and response.status_code == 200:
            item = response.json()
            print(f"✅ Get single item successful - Title: {item.get('title')}")
        else:
            print(f"❌ Get single item failed - Status: {response.status_code if response else 'No response'}")
        
        # Test search and category filter
        print("Testing GET /marketplace/items with search...")
        response = make_request("GET", "/marketplace/items", {"search": "denim"})
        if response and response.status_code == 200:
            items = response.json()
            print(f"✅ Search items successful - Found {len(items)} items")
        else:
            print(f"❌ Search items failed - Status: {response.status_code if response else 'No response'}")
        
        # Test purchase item
        print(f"Testing POST /marketplace/items/{item_id}/purchase...")
        response = make_request("POST", f"/marketplace/items/{item_id}/purchase")
        if response and response.status_code == 200:
            purchase_result = response.json()
            print(f"✅ Purchase item successful - Message: {purchase_result.get('message')}")
        else:
            print(f"❌ Purchase item failed - Status: {response.status_code if response else 'No response'}")
        
        return True
    else:
        print(f"❌ Create item failed - Status: {response.status_code if response else 'No response'}")
        if response:
            print(f"   Response: {response.text}")
        return False

def test_feed_endpoints():
    """Test outfit feed endpoints"""
    print("\n📸 Testing Outfit Feed Endpoints...")
    
    # Test create post
    print("Testing POST /feed/posts...")
    post_data = {
        "caption": "My favorite winter outfit! ❄️",
        "images": [SAMPLE_IMAGE_B64],
        "tags": ["winter", "cozy", "casual"]
    }
    
    response = make_request("POST", "/feed/posts", post_data)
    if response and response.status_code == 200:
        created_post = response.json()
        post_id = created_post.get("id")
        print(f"✅ Create post successful - ID: {post_id}")
        
        # Test get feed posts
        print("Testing GET /feed/posts...")
        response = make_request("GET", "/feed/posts")
        if response and response.status_code == 200:
            posts = response.json()
            print(f"✅ Get feed posts successful - Found {len(posts)} posts")
        else:
            print(f"❌ Get feed posts failed - Status: {response.status_code if response else 'No response'}")
        
        # Test like post
        print(f"Testing POST /feed/posts/{post_id}/like...")
        response = make_request("POST", f"/feed/posts/{post_id}/like")
        if response and response.status_code == 200:
            like_result = response.json()
            print(f"✅ Like post successful - Liked: {like_result.get('liked')}")
        else:
            print(f"❌ Like post failed - Status: {response.status_code if response else 'No response'}")
        
        # Test comment on post
        print(f"Testing POST /feed/posts/{post_id}/comment...")
        comment_data = {"text": "Love this outfit! Where did you get the jacket?"}
        response = make_request("POST", f"/feed/posts/{post_id}/comment", comment_data)
        if response and response.status_code == 200:
            comment_result = response.json()
            print(f"✅ Comment on post successful - Comment ID: {comment_result.get('id')}")
        else:
            print(f"❌ Comment on post failed - Status: {response.status_code if response else 'No response'}")
        
        return True
    else:
        print(f"❌ Create post failed - Status: {response.status_code if response else 'No response'}")
        if response:
            print(f"   Response: {response.text}")
        return False

def test_wardrobe_endpoints():
    """Test wardrobe endpoints"""
    print("\n👗 Testing Wardrobe Endpoints...")
    
    # Test add wardrobe items (multiple for AI suggestion)
    wardrobe_items = [
        {
            "name": "Black Leather Jacket",
            "category": "tops",
            "color": "black",
            "image": SAMPLE_IMAGE_B64
        },
        {
            "name": "Blue Skinny Jeans",
            "category": "bottoms", 
            "color": "blue",
            "image": SAMPLE_IMAGE_B64
        },
        {
            "name": "White Sneakers",
            "category": "shoes",
            "color": "white", 
            "image": SAMPLE_IMAGE_B64
        }
    ]
    
    item_ids = []
    for item in wardrobe_items:
        print(f"Testing POST /wardrobe/items - Adding {item['name']}...")
        response = make_request("POST", "/wardrobe/items", item)
        if response and response.status_code == 200:
            created_item = response.json()
            item_ids.append(created_item.get("id"))
            print(f"✅ Add wardrobe item successful - {item['name']}")
        else:
            print(f"❌ Add wardrobe item failed - Status: {response.status_code if response else 'No response'}")
            if response:
                print(f"   Response: {response.text}")
    
    # Test get wardrobe items
    print("Testing GET /wardrobe/items...")
    response = make_request("GET", "/wardrobe/items")
    if response and response.status_code == 200:
        items = response.json()
        print(f"✅ Get wardrobe items successful - Found {len(items)} items")
        
        # Test AI outfit suggestion (only if we have items)
        if len(items) >= 2:
            print("Testing POST /wardrobe/suggest-outfit...")
            response = make_request("POST", "/wardrobe/suggest-outfit")
            if response and response.status_code == 200:
                suggestion = response.json()
                print(f"✅ AI outfit suggestion successful")
                print(f"   Suggestion: {suggestion.get('suggestion')[:100]}...")
                return True
            else:
                print(f"❌ AI outfit suggestion failed - Status: {response.status_code if response else 'No response'}")
                if response:
                    print(f"   Response: {response.text}")
                return False
        else:
            print("⚠️ Not enough wardrobe items for AI suggestion test")
            return True
    else:
        print(f"❌ Get wardrobe items failed - Status: {response.status_code if response else 'No response'}")
        return False

def test_messaging_endpoints():
    """Test messaging endpoints"""
    print("\n💬 Testing Messaging Endpoints...")
    
    # Create a second test user for messaging
    print("Creating second test user for messaging...")
    import subprocess
    result = subprocess.run([
        "mongosh", "--eval", 
        """
        use('test_database');
        var userId2 = 'test-user-2-' + Date.now();
        db.users.insertOne({
          _id: userId2,
          email: 'test.user.2.' + Date.now() + '@example.com',
          name: 'Test User 2',
          picture: 'https://via.placeholder.com/150',
          bio: '',
          followers: [],
          following: [],
          badges: [],
          coins: 100,
          created_at: new Date()
        });
        print('User 2 ID: ' + userId2);
        """
    ], capture_output=True, text=True)
    
    if result.returncode == 0:
        # Extract user2 ID from output
        user2_id = None
        for line in result.stdout.split('\n'):
            if 'User 2 ID:' in line:
                user2_id = line.split('User 2 ID: ')[1].strip()
                break
        
        if user2_id:
            print(f"✅ Created second user: {user2_id}")
            
            # Test create conversation
            print("Testing POST /messages/conversations...")
            response = make_request("POST", "/messages/conversations", {"receiver_id": user2_id})
            if response and response.status_code == 200:
                conversation = response.json()
                conv_id = conversation.get("id")
                print(f"✅ Create conversation successful - ID: {conv_id}")
                
                # Test send message
                print("Testing POST /messages/send...")
                message_data = {
                    "conversation_id": conv_id,
                    "receiver_id": user2_id,
                    "content": "Hey! Love your style, where did you get that jacket?"
                }
                response = make_request("POST", "/messages/send", message_data)
                if response and response.status_code == 200:
                    message = response.json()
                    print(f"✅ Send message successful - ID: {message.get('id')}")
                else:
                    print(f"❌ Send message failed - Status: {response.status_code if response else 'No response'}")
                
                # Test get conversations
                print("Testing GET /messages/conversations...")
                response = make_request("GET", "/messages/conversations")
                if response and response.status_code == 200:
                    conversations = response.json()
                    print(f"✅ Get conversations successful - Found {len(conversations)} conversations")
                else:
                    print(f"❌ Get conversations failed - Status: {response.status_code if response else 'No response'}")
                
                # Test get messages
                print(f"Testing GET /messages/{conv_id}...")
                response = make_request("GET", f"/messages/{conv_id}")
                if response and response.status_code == 200:
                    messages = response.json()
                    print(f"✅ Get messages successful - Found {len(messages)} messages")
                    return True
                else:
                    print(f"❌ Get messages failed - Status: {response.status_code if response else 'No response'}")
                    return False
            else:
                print(f"❌ Create conversation failed - Status: {response.status_code if response else 'No response'}")
                return False
        else:
            print("❌ Failed to extract second user ID")
            return False
    else:
        print(f"❌ Failed to create second user: {result.stderr}")
        return False

def test_profile_endpoints():
    """Test profile endpoints"""
    print("\n👤 Testing Profile Endpoints...")
    
    # Test get profile
    print(f"Testing GET /profile/{USER_ID}...")
    response = make_request("GET", f"/profile/{USER_ID}")
    if response and response.status_code == 200:
        profile = response.json()
        print(f"✅ Get profile successful - Name: {profile.get('name')}")
        print(f"   Items count: {profile.get('items_count')}, Posts count: {profile.get('posts_count')}")
        
        # Test update profile
        print("Testing PUT /profile...")
        update_data = {"bio": "Fashion enthusiast and thrift lover! 🌟"}
        response = make_request("PUT", "/profile", update_data)
        if response and response.status_code == 200:
            result = response.json()
            print(f"✅ Update profile successful - Message: {result.get('message')}")
            return True
        else:
            print(f"❌ Update profile failed - Status: {response.status_code if response else 'No response'}")
            return False
    else:
        print(f"❌ Get profile failed - Status: {response.status_code if response else 'No response'}")
        return False

def main():
    """Run all backend tests"""
    print("🚀 Starting StyleX MVP Backend API Tests")
    print(f"Backend URL: {BACKEND_URL}")
    print(f"Session Token: {SESSION_TOKEN}")
    print(f"User ID: {USER_ID}")
    
    results = {}
    
    # Test all endpoints
    results['auth'] = test_auth_endpoints()
    results['marketplace'] = test_marketplace_endpoints()
    results['feed'] = test_feed_endpoints()
    results['wardrobe'] = test_wardrobe_endpoints()
    results['messaging'] = test_messaging_endpoints()
    results['profile'] = test_profile_endpoints()
    
    # Summary
    print("\n📊 Test Results Summary:")
    print("=" * 50)
    
    passed = 0
    total = len(results)
    
    for endpoint, success in results.items():
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{endpoint.upper():12} {status}")
        if success:
            passed += 1
    
    print("=" * 50)
    print(f"Overall: {passed}/{total} endpoint groups passed")
    
    if passed == total:
        print("🎉 All backend tests passed!")
        return True
    else:
        print("⚠️ Some tests failed - check logs above")
        return False

if __name__ == "__main__":
    main()