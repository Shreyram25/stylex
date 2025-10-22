from fastapi import FastAPI, APIRouter, HTTPException, Header, Cookie, Response, UploadFile, File
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import httpx
from emergentintegrations.llm.chat import LlmChat

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Get Emergent LLM key
EMERGENT_LLM_KEY = 'sk-emergent-0FcCf3aFe0a90A5Ab5'

# Create the main app
app = FastAPI()

# Create router with /api prefix
api_router = APIRouter(prefix="/api")

# =============================================================================
# Models
# =============================================================================

# Auth Models
class User(BaseModel):
    id: str = Field(alias="_id")
    email: str
    name: str
    picture: Optional[str] = None
    bio: Optional[str] = None
    followers: List[str] = []
    following: List[str] = []
    badges: List[str] = []
    coins: int = 0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    
    class Config:
        populate_by_name = True

class UserSession(BaseModel):
    user_id: str
    session_token: str
    expires_at: datetime
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Marketplace Models
class MarketplaceItemRequest(BaseModel):
    title: str
    description: str
    price: float
    item_type: str  # buy, rent, swap
    category: str  # tops, bottoms, shoes, accessories, etc.
    size: str
    condition: str  # new, like-new, good, fair
    images: List[str]  # base64 images, max 3

class MarketplaceItem(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    title: str
    description: str
    price: float
    item_type: str  # buy, rent, swap
    category: str  # tops, bottoms, shoes, accessories, etc.
    size: str
    condition: str  # new, like-new, good, fair
    images: List[str]  # base64 images, max 3
    promoted: bool = False
    likes: int = 0
    status: str = "active"  # active, sold, rented
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Outfit Feed Models
class OutfitPostRequest(BaseModel):
    caption: str
    images: List[str]  # base64 images, max 3
    tags: List[str] = []  # style tags for taste matching

class OutfitPost(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    caption: str
    images: List[str]  # base64 images, max 3
    tags: List[str] = []  # style tags for taste matching
    likes: int = 0
    liked_by: List[str] = []
    comments: List[dict] = []
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Wardrobe Models
class WardrobeItemRequest(BaseModel):
    name: str
    category: str  # tops, bottoms, shoes, accessories
    color: str
    image: str  # base64 image

class WardrobeItem(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    category: str  # tops, bottoms, shoes, accessories
    color: str
    image: str  # base64 image
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Message Models
class Message(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    conversation_id: str
    sender_id: str
    receiver_id: str
    content: str
    read: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Conversation(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    participants: List[str]  # user_ids
    last_message: Optional[str] = None
    last_message_at: Optional[datetime] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Transaction Model (Mock payments)
class Transaction(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    buyer_id: str
    seller_id: str
    item_id: str
    amount: float
    status: str = "completed"  # mock: always completed
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# =============================================================================
# Auth Helper
# =============================================================================

async def get_current_user(authorization: Optional[str] = Header(None), session_token: Optional[str] = Cookie(None)) -> Optional[User]:
    """Get current user from session token"""
    token = session_token or (authorization.replace("Bearer ", "") if authorization else None)
    
    if not token:
        return None
    
    # Find session
    session = await db.user_sessions.find_one({
        "session_token": token,
        "expires_at": {"$gt": datetime.now(timezone.utc)}
    })
    
    if not session:
        return None
    
    # Find user
    user_doc = await db.users.find_one({"_id": session["user_id"]})
    if not user_doc:
        return None
    
    return User(**user_doc)

# =============================================================================
# Auth Endpoints
# =============================================================================

@api_router.post("/auth/session")
async def create_session(response: Response, x_session_id: str = Header(..., alias="X-Session-ID")):
    """Exchange session_id for session_token and user data"""
    async with httpx.AsyncClient() as client:
        auth_response = await client.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": x_session_id}
        )
        
        if auth_response.status_code != 200:
            raise HTTPException(status_code=401, detail="Invalid session")
        
        data = auth_response.json()
    
    # Check if user exists
    existing_user = await db.users.find_one({"email": data["email"]})
    
    if not existing_user:
        # Create new user
        user_id = data["id"]
        user_data = {
            "_id": user_id,
            "email": data["email"],
            "name": data["name"],
            "picture": data.get("picture"),
            "bio": "",
            "followers": [],
            "following": [],
            "badges": [],
            "coins": 100,  # Starting coins
            "created_at": datetime.now(timezone.utc)
        }
        await db.users.insert_one(user_data)
    else:
        user_id = existing_user["_id"]
    
    # Create session
    session_token = data["session_token"]
    session_data = {
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
        "created_at": datetime.now(timezone.utc)
    }
    await db.user_sessions.insert_one(session_data)
    
    # Set cookie
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7*24*60*60
    )
    
    # Get user
    user_doc = await db.users.find_one({"_id": user_id})
    return User(**user_doc)

@api_router.get("/auth/me")
async def get_me(authorization: Optional[str] = Header(None), session_token: Optional[str] = Cookie(None)):
    """Get current user"""
    user = await get_current_user(authorization, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user

@api_router.post("/auth/logout")
async def logout(response: Response, session_token: Optional[str] = Cookie(None)):
    """Logout user"""
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
    
    response.delete_cookie(key="session_token", path="/")
    return {"message": "Logged out"}

# =============================================================================
# Marketplace Endpoints
# =============================================================================

@api_router.post("/marketplace/items")
async def create_item(item_request: MarketplaceItemRequest, authorization: Optional[str] = Header(None)):
    """Create a marketplace item"""
    user = await get_current_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Create full item with user_id
    item = MarketplaceItem(
        user_id=user.id,
        **item_request.model_dump()
    )
    item_dict = item.model_dump()
    await db.marketplace_items.insert_one(item_dict)
    
    # Award badge for first listing
    user_items = await db.marketplace_items.count_documents({"user_id": user.id})
    if user_items == 1 and "first_seller" not in user.badges:
        await db.users.update_one(
            {"_id": user.id},
            {"$push": {"badges": "first_seller"}, "$inc": {"coins": 10}}
        )
    
    return item

@api_router.get("/marketplace/items")
async def get_items(category: Optional[str] = None, search: Optional[str] = None):
    """Get marketplace items"""
    query = {"status": "active"}
    
    if category:
        query["category"] = category
    if search:
        query["$or"] = [
            {"title": {"$regex": search, "$options": "i"}},
            {"description": {"$regex": search, "$options": "i"}}
        ]
    
    items = await db.marketplace_items.find(query).sort("created_at", -1).limit(50).to_list(50)
    
    # Get user info for each item
    for item in items:
        user = await db.users.find_one({"_id": item["user_id"]})
        if user:
            item["user_name"] = user["name"]
            item["user_picture"] = user.get("picture")
    
    return items

@api_router.get("/marketplace/items/{item_id}")
async def get_item(item_id: str):
    """Get single marketplace item"""
    item = await db.marketplace_items.find_one({"id": item_id})
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    
    # Get user info
    user = await db.users.find_one({"_id": item["user_id"]})
    if user:
        item["user_name"] = user["name"]
        item["user_picture"] = user.get("picture")
    
    return item

@api_router.post("/marketplace/items/{item_id}/purchase")
async def purchase_item(item_id: str, authorization: Optional[str] = Header(None)):
    """Mock purchase item"""
    user = await get_current_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    item = await db.marketplace_items.find_one({"id": item_id})
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    
    if item["status"] != "active":
        raise HTTPException(status_code=400, detail="Item not available")
    
    # Create mock transaction
    transaction = Transaction(
        buyer_id=user.id,
        seller_id=item["user_id"],
        item_id=item_id,
        amount=item["price"]
    )
    await db.transactions.insert_one(transaction.model_dump())
    
    # Update item status
    await db.marketplace_items.update_one(
        {"id": item_id},
        {"$set": {"status": "sold"}}
    )
    
    # Award badges
    await db.users.update_one(
        {"_id": item["user_id"]},
        {"$inc": {"coins": 5}}
    )
    
    return {"message": "Purchase successful (mock)", "transaction": transaction}

# =============================================================================
# Outfit Feed Endpoints
# =============================================================================

@api_router.post("/feed/posts")
async def create_outfit_post(post_request: OutfitPostRequest, authorization: Optional[str] = Header(None)):
    """Create an outfit post"""
    user = await get_current_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Create full post with user_id
    post = OutfitPost(
        user_id=user.id,
        **post_request.model_dump()
    )
    post_dict = post.model_dump()
    await db.outfit_posts.insert_one(post_dict)
    
    # Award coins for posting
    await db.users.update_one(
        {"_id": user.id},
        {"$inc": {"coins": 2}}
    )
    
    return post

@api_router.get("/feed/posts")
async def get_feed_posts(skip: int = 0, limit: int = 20):
    """Get outfit feed posts"""
    posts = await db.outfit_posts.find().sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    
    # Get user info for each post
    for post in posts:
        user = await db.users.find_one({"_id": post["user_id"]})
        if user:
            post["user_name"] = user["name"]
            post["user_picture"] = user.get("picture")
    
    return posts

@api_router.post("/feed/posts/{post_id}/like")
async def like_post(post_id: str, authorization: Optional[str] = Header(None)):
    """Like an outfit post"""
    user = await get_current_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    post = await db.outfit_posts.find_one({"id": post_id})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    
    # Check if already liked
    if user.id in post.get("liked_by", []):
        # Unlike
        await db.outfit_posts.update_one(
            {"id": post_id},
            {"$pull": {"liked_by": user.id}, "$inc": {"likes": -1}}
        )
        return {"liked": False}
    else:
        # Like
        await db.outfit_posts.update_one(
            {"id": post_id},
            {"$push": {"liked_by": user.id}, "$inc": {"likes": 1}}
        )
        return {"liked": True}

@api_router.post("/feed/posts/{post_id}/comment")
async def comment_on_post(post_id: str, comment: dict, authorization: Optional[str] = Header(None)):
    """Comment on an outfit post"""
    user = await get_current_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    comment_data = {
        "id": str(uuid.uuid4()),
        "user_id": user.id,
        "user_name": user.name,
        "user_picture": user.picture,
        "text": comment.get("text"),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.outfit_posts.update_one(
        {"id": post_id},
        {"$push": {"comments": comment_data}}
    )
    
    return comment_data

# =============================================================================
# Wardrobe Endpoints
# =============================================================================

@api_router.post("/wardrobe/items")
async def add_wardrobe_item(item_request: WardrobeItemRequest, authorization: Optional[str] = Header(None)):
    """Add item to wardrobe"""
    user = await get_current_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Create full item with user_id
    item = WardrobeItem(
        user_id=user.id,
        **item_request.model_dump()
    )
    item_dict = item.model_dump()
    await db.wardrobe_items.insert_one(item_dict)
    
    return item

@api_router.get("/wardrobe/items")
async def get_wardrobe_items(authorization: Optional[str] = Header(None)):
    """Get user's wardrobe items"""
    user = await get_current_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    items = await db.wardrobe_items.find({"user_id": user.id}).to_list(100)
    return items

@api_router.post("/wardrobe/suggest-outfit")
async def suggest_outfit(authorization: Optional[str] = Header(None)):
    """AI-powered outfit suggestion from wardrobe"""
    user = await get_current_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Get user's wardrobe
    items = await db.wardrobe_items.find({"user_id": user.id}).to_list(100)
    
    if len(items) < 2:
        return {"suggestion": "Add more items to your wardrobe to get outfit suggestions!"}
    
    # Create wardrobe description for AI
    wardrobe_desc = "\n".join([f"- {item['name']} ({item['category']}, {item['color']})" for item in items])
    
    # Use Emergent LLM for suggestions
    llm_chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id="wardrobe_suggestion",
        system_message="You are a fashion stylist helping users create trendy outfits from their wardrobe."
    )
    
    prompt = f"""Based on this wardrobe, suggest a stylish outfit combination:

{wardrobe_desc}

Provide a brief, trendy outfit suggestion (2-3 sentences) that combines these items."""
    
    from emergentintegrations.llm.chat import UserMessage
    user_msg = UserMessage(text=prompt)
    llm_chat.chat([user_msg])
    response = llm_chat.messages[-1]["content"]
    
    return {
        "suggestion": response,
        "items_used": [item["id"] for item in items[:3]]  # Return first 3 items as example
    }

# =============================================================================
# Messaging Endpoints
# =============================================================================

class ConversationRequest(BaseModel):
    receiver_id: str

@api_router.post("/messages/conversations")
async def create_conversation(request: ConversationRequest, authorization: Optional[str] = Header(None)):
    """Create or get existing conversation"""
    user = await get_current_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    receiver_id = request.receiver_id
    
    # Check if conversation exists
    existing = await db.conversations.find_one({
        "participants": {"$all": [user.id, receiver_id]}
    })
    
    if existing:
        return existing
    
    # Create new conversation
    conversation = Conversation(
        participants=[user.id, receiver_id]
    )
    conv_dict = conversation.model_dump()
    await db.conversations.insert_one(conv_dict)
    
    return conversation

@api_router.get("/messages/conversations")
async def get_conversations(authorization: Optional[str] = Header(None)):
    """Get user's conversations"""
    user = await get_current_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    conversations = await db.conversations.find(
        {"participants": user.id}
    ).sort("last_message_at", -1).to_list(50)
    
    # Get other participant info
    for conv in conversations:
        other_id = [p for p in conv["participants"] if p != user.id][0]
        other_user = await db.users.find_one({"_id": other_id})
        if other_user:
            conv["other_user"] = {
                "id": other_user["_id"],
                "name": other_user["name"],
                "picture": other_user.get("picture")
            }
    
    return conversations

@api_router.post("/messages/send")
async def send_message(message: Message, authorization: Optional[str] = Header(None)):
    """Send a message"""
    user = await get_current_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    message.sender_id = user.id
    message_dict = message.model_dump()
    await db.messages.insert_one(message_dict)
    
    # Update conversation
    await db.conversations.update_one(
        {"id": message.conversation_id},
        {
            "$set": {
                "last_message": message.content,
                "last_message_at": message.created_at
            }
        }
    )
    
    return message

@api_router.get("/messages/{conversation_id}")
async def get_messages(conversation_id: str, authorization: Optional[str] = Header(None)):
    """Get messages in a conversation"""
    user = await get_current_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    messages = await db.messages.find(
        {"conversation_id": conversation_id}
    ).sort("created_at", 1).to_list(100)
    
    return messages

# =============================================================================
# Profile Endpoints
# =============================================================================

@api_router.get("/profile/{user_id}")
async def get_profile(user_id: str):
    """Get user profile"""
    user = await db.users.find_one({"_id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Get user's stats
    items_count = await db.marketplace_items.count_documents({"user_id": user_id})
    posts_count = await db.outfit_posts.count_documents({"user_id": user_id})
    
    return {
        **user,
        "items_count": items_count,
        "posts_count": posts_count
    }

class ProfileUpdateRequest(BaseModel):
    bio: Optional[str] = None

@api_router.put("/profile")
async def update_profile(request: ProfileUpdateRequest, authorization: Optional[str] = Header(None)):
    """Update user profile"""
    user = await get_current_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    update_data = {}
    if request.bio is not None:
        update_data["bio"] = request.bio
    
    await db.users.update_one(
        {"_id": user.id},
        {"$set": update_data}
    )
    
    return {"message": "Profile updated"}

# =============================================================================
# Include router and middleware
# =============================================================================

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
