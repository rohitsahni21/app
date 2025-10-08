from fastapi import FastAPI, APIRouter, HTTPException, Depends
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import random
from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# ============ Models ============

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    phone: str
    name: str = "User"
    email: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class OTPVerification(BaseModel):
    phone: str
    otp: str

class OTPRequest(BaseModel):
    phone: str

class LoginResponse(BaseModel):
    token: str
    user: User

class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None

class Device(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    type: str  # smart_light, thermostat, camera, sensor, wearable, industrial
    category: str  # Smart Home, Industrial IoT, Wearables
    manufacturer: str
    location: str
    status: str = "online"  # online, offline
    battery: int = 100
    brightness: Optional[int] = None
    temperature: Optional[float] = None
    color_mode: Optional[str] = None
    power_consumption: Optional[float] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    last_updated: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class DeviceCreate(BaseModel):
    name: str
    type: str
    category: str
    manufacturer: str
    location: str
    battery: int = 100

class DeviceControl(BaseModel):
    action: str  # on, off, set_brightness, set_temperature, set_color
    value: Optional[Any] = None

class DeviceHistory(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    device_id: str
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    battery: int
    power_consumption: float
    status: str

class AnalyticsRequest(BaseModel):
    device_ids: List[str]

# ============ Helper Functions ============

def generate_otp():
    return str(random.randint(100000, 999999))

async def get_current_user(token: str) -> User:
    user = await db.users.find_one({"id": token}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid token")
    return User(**user)

# ============ Auth Routes ============

@api_router.post("/auth/send-otp")
async def send_otp(request: OTPRequest):
    """Mock SMS OTP service - generates and stores OTP"""
    otp = generate_otp()
    
    # Store OTP in database (expires in 5 minutes)
    await db.otps.delete_many({"phone": request.phone})  # Remove old OTPs
    await db.otps.insert_one({
        "phone": request.phone,
        "otp": otp,
        "expires_at": (datetime.now(timezone.utc) + timedelta(minutes=5)).isoformat()
    })
    
    return {
        "message": "OTP sent successfully",
        "otp": otp  # In production, this would be sent via SMS
    }

@api_router.post("/auth/verify-otp", response_model=LoginResponse)
async def verify_otp(verification: OTPVerification):
    """Verify OTP and create/login user"""
    otp_record = await db.otps.find_one({
        "phone": verification.phone,
        "otp": verification.otp
    })
    
    if not otp_record:
        raise HTTPException(status_code=400, detail="Invalid OTP")
    
    # Check if OTP expired
    if datetime.fromisoformat(otp_record['expires_at']) < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="OTP expired")
    
    # Delete used OTP
    await db.otps.delete_one({"_id": otp_record["_id"]})
    
    # Check if user exists
    user = await db.users.find_one({"phone": verification.phone}, {"_id": 0})
    
    if not user:
        # Create new user
        user_obj = User(phone=verification.phone, name=f"User {verification.phone[-4:]}")
        user_dict = user_obj.model_dump()
        await db.users.insert_one(user_dict)
        
        # Create mock devices for new user
        await create_mock_devices(user_obj.id)
        user = user_dict
    
    return LoginResponse(
        token=user["id"],
        user=User(**user)
    )

@api_router.get("/auth/profile", response_model=User)
async def get_profile(token: str):
    return await get_current_user(token)

@api_router.put("/auth/profile", response_model=User)
async def update_profile(token: str, update: ProfileUpdate):
    user = await get_current_user(token)
    
    update_data = {k: v for k, v in update.model_dump().items() if v is not None}
    if update_data:
        await db.users.update_one(
            {"id": user.id},
            {"$set": update_data}
        )
    
    updated_user = await db.users.find_one({"id": user.id}, {"_id": 0})
    return User(**updated_user)

# ============ Device Routes ============

@api_router.get("/devices", response_model=List[Device])
async def get_devices(token: str, status: Optional[str] = None, type: Optional[str] = None):
    user = await get_current_user(token)
    
    query = {"user_id": user.id}
    if status:
        query["status"] = status
    if type:
        query["type"] = type
    
    devices = await db.devices.find(query, {"_id": 0}).to_list(1000)
    return [Device(**d) for d in devices]

@api_router.get("/devices/{device_id}", response_model=Device)
async def get_device(device_id: str, token: str):
    user = await get_current_user(token)
    device = await db.devices.find_one({"id": device_id, "user_id": user.id}, {"_id": 0})
    
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")
    
    return Device(**device)

@api_router.post("/devices", response_model=Device)
async def create_device(token: str, device: DeviceCreate):
    user = await get_current_user(token)
    
    device_obj = Device(
        user_id=user.id,
        **device.model_dump()
    )
    
    await db.devices.insert_one(device_obj.model_dump())
    return device_obj

@api_router.put("/devices/{device_id}", response_model=Device)
async def update_device(device_id: str, token: str, update: Dict[str, Any]):
    user = await get_current_user(token)
    
    update["last_updated"] = datetime.now(timezone.utc).isoformat()
    
    await db.devices.update_one(
        {"id": device_id, "user_id": user.id},
        {"$set": update}
    )
    
    device = await db.devices.find_one({"id": device_id}, {"_id": 0})
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")
    
    return Device(**device)

@api_router.delete("/devices/{device_id}")
async def delete_device(device_id: str, token: str):
    user = await get_current_user(token)
    
    result = await db.devices.delete_one({"id": device_id, "user_id": user.id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Device not found")
    
    return {"message": "Device deleted successfully"}

@api_router.post("/devices/{device_id}/control", response_model=Device)
async def control_device(device_id: str, token: str, control: DeviceControl):
    user = await get_current_user(token)
    
    device = await db.devices.find_one({"id": device_id, "user_id": user.id}, {"_id": 0})
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")
    
    update_data = {"last_updated": datetime.now(timezone.utc).isoformat()}
    
    if control.action == "on":
        update_data["status"] = "online"
    elif control.action == "off":
        update_data["status"] = "offline"
    elif control.action == "set_brightness" and control.value is not None:
        update_data["brightness"] = control.value
    elif control.action == "set_temperature" and control.value is not None:
        update_data["temperature"] = control.value
    elif control.action == "set_color" and control.value is not None:
        update_data["color_mode"] = control.value
    
    await db.devices.update_one(
        {"id": device_id},
        {"$set": update_data}
    )
    
    updated_device = await db.devices.find_one({"id": device_id}, {"_id": 0})
    return Device(**updated_device)

@api_router.get("/devices/{device_id}/history", response_model=List[DeviceHistory])
async def get_device_history(device_id: str, token: str, days: int = 7):
    user = await get_current_user(token)
    
    device = await db.devices.find_one({"id": device_id, "user_id": user.id}, {"_id": 0})
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")
    
    history = await db.device_history.find(
        {"device_id": device_id},
        {"_id": 0}
    ).sort("timestamp", -1).limit(days * 24).to_list(1000)
    
    return [DeviceHistory(**h) for h in history]

# ============ Analytics Routes ============

@api_router.post("/analytics/insights")
async def get_ai_insights(token: str, request: AnalyticsRequest):
    user = await get_current_user(token)
    
    # Fetch devices
    devices = await db.devices.find(
        {"id": {"$in": request.device_ids}, "user_id": user.id},
        {"_id": 0}
    ).to_list(1000)
    
    if not devices:
        raise HTTPException(status_code=404, detail="No devices found")
    
    # Prepare device summary for AI
    device_summary = []
    for device in devices:
        summary = {
            "name": device["name"],
            "type": device["type"],
            "status": device["status"],
            "battery": device["battery"],
            "location": device["location"]
        }
        if "brightness" in device and device["brightness"] is not None:
            summary["brightness"] = device["brightness"]
        if "power_consumption" in device and device["power_consumption"] is not None:
            summary["power_consumption"] = device["power_consumption"]
        device_summary.append(summary)
    
    # Use AI to generate insights
    try:
        llm_key = os.environ.get('EMERGENT_LLM_KEY')
        chat = LlmChat(
            api_key=llm_key,
            session_id=f"analytics_{user.id}",
            system_message="You are an IoT device analytics expert. Analyze device data and provide actionable insights about device health, usage patterns, energy optimization, and predictive maintenance recommendations."
        ).with_model("openai", "gpt-4o")
        
        message = UserMessage(
            text=f"Analyze these IoT devices and provide insights on: 1) Device health status 2) Energy optimization opportunities 3) Predictive maintenance recommendations 4) Usage patterns. Devices: {device_summary}"
        )
        
        response = await chat.send_message(message)
        
        return {
            "insights": response,
            "devices_analyzed": len(devices),
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
    except Exception as e:
        logging.error(f"AI Analytics Error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"AI analytics failed: {str(e)}")

# ============ Helper function to create mock devices ============

async def create_mock_devices(user_id: str):
    """Create mock devices for demo"""
    mock_devices = [
        {
            "name": "Living Room Lamp",
            "type": "smart_light",
            "category": "Smart Home",
            "manufacturer": "Philips Hue",
            "location": "Living Room",
            "status": "online",
            "battery": 95,
            "brightness": 80,
            "color_mode": "warm",
            "power_consumption": 5.2
        },
        {
            "name": "Bedroom Light",
            "type": "smart_light",
            "category": "Smart Home",
            "manufacturer": "LIFX",
            "location": "Bedroom",
            "status": "online",
            "battery": 88,
            "brightness": 60,
            "color_mode": "cool",
            "power_consumption": 4.8
        },
        {
            "name": "Kitchen Thermostat",
            "type": "thermostat",
            "category": "Smart Home",
            "manufacturer": "Nest",
            "location": "Kitchen",
            "status": "online",
            "battery": 92,
            "temperature": 22.5,
            "power_consumption": 3.2
        },
        {
            "name": "Front Door Camera",
            "type": "camera",
            "category": "Smart Home",
            "manufacturer": "Ring",
            "location": "Front Door",
            "status": "online",
            "battery": 78,
            "power_consumption": 8.5
        },
        {
            "name": "Garden Sensor",
            "type": "sensor",
            "category": "Smart Home",
            "manufacturer": "Xiaomi",
            "location": "Garden",
            "status": "online",
            "battery": 85,
            "power_consumption": 1.2
        },
        {
            "name": "Fitness Tracker",
            "type": "wearable",
            "category": "Wearables",
            "manufacturer": "Fitbit",
            "location": "Personal",
            "status": "online",
            "battery": 65,
            "power_consumption": 0.5
        },
        {
            "name": "Garage Door Sensor",
            "type": "sensor",
            "category": "Smart Home",
            "manufacturer": "Samsung SmartThings",
            "location": "Garage",
            "status": "offline",
            "battery": 45,
            "power_consumption": 0.8
        },
        {
            "name": "Industrial Pump Monitor",
            "type": "industrial",
            "category": "Industrial IoT",
            "manufacturer": "Siemens",
            "location": "Warehouse",
            "status": "online",
            "battery": 98,
            "power_consumption": 15.5
        },
        {
            "name": "Smart Thermostat",
            "type": "thermostat",
            "category": "Smart Home",
            "manufacturer": "Ecobee",
            "location": "Living Room",
            "status": "online",
            "battery": 90,
            "temperature": 21.0,
            "power_consumption": 2.8
        },
        {
            "name": "Office Desk Light",
            "type": "smart_light",
            "category": "Smart Home",
            "manufacturer": "Yeelight",
            "location": "Office",
            "status": "offline",
            "battery": 30,
            "brightness": 0,
            "color_mode": "daylight",
            "power_consumption": 0.0
        }
    ]
    
    for device_data in mock_devices:
        device_obj = Device(user_id=user_id, **device_data)
        await db.devices.insert_one(device_obj.model_dump())
        
        # Create some historical data
        for i in range(7):
            history = DeviceHistory(
                device_id=device_obj.id,
                battery=device_data["battery"] - random.randint(0, 10),
                power_consumption=device_data.get("power_consumption", 0) * random.uniform(0.8, 1.2),
                status=device_data["status"],
                timestamp=(datetime.now(timezone.utc) - timedelta(days=i)).isoformat()
            )
            await db.device_history.insert_one(history.model_dump())

# ============ System Routes ============

@api_router.get("/")
async def root():
    return {"message": "IoT Platform API", "version": "1.0.0"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()