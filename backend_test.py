import requests
import sys
import json
from datetime import datetime

class IoTPlatformTester:
    def __init__(self, base_url="https://iot-hub.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.token = None
        self.user = None
        self.test_phone = f"1234567{datetime.now().strftime('%H%M%S')}"
        self.tests_run = 0
        self.tests_passed = 0
        self.device_id = None

    def log_test(self, name, success, details=""):
        """Log test results"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name} - PASSED")
        else:
            print(f"❌ {name} - FAILED: {details}")
        return success

    def make_request(self, method, endpoint, data=None, expected_status=200):
        """Make HTTP request with error handling"""
        url = f"{self.api_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        if self.token:
            # Add token as query parameter as per the API design
            separator = '&' if '?' in url else '?'
            url = f"{url}{separator}token={self.token}"

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=30)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=30)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=30)

            success = response.status_code == expected_status
            return success, response.json() if response.content else {}, response.status_code

        except requests.exceptions.Timeout:
            return False, {"error": "Request timeout"}, 0
        except requests.exceptions.ConnectionError:
            return False, {"error": "Connection error"}, 0
        except Exception as e:
            return False, {"error": str(e)}, 0

    def test_root_endpoint(self):
        """Test API root endpoint"""
        success, response, status = self.make_request('GET', '')
        return self.log_test(
            "Root Endpoint", 
            success and "IoT Platform API" in response.get("message", ""),
            f"Status: {status}, Response: {response}"
        )

    def test_send_otp(self):
        """Test OTP sending"""
        success, response, status = self.make_request(
            'POST', 
            'auth/send-otp', 
            {"phone": self.test_phone}
        )
        
        if success and "otp" in response:
            self.otp = response["otp"]
            return self.log_test("Send OTP", True)
        else:
            return self.log_test("Send OTP", False, f"Status: {status}, Response: {response}")

    def test_verify_otp(self):
        """Test OTP verification and login"""
        if not hasattr(self, 'otp'):
            return self.log_test("Verify OTP", False, "No OTP available")

        success, response, status = self.make_request(
            'POST', 
            'auth/verify-otp', 
            {"phone": self.test_phone, "otp": self.otp}
        )
        
        if success and "token" in response and "user" in response:
            self.token = response["token"]
            self.user = response["user"]
            return self.log_test("Verify OTP & Login", True)
        else:
            return self.log_test("Verify OTP & Login", False, f"Status: {status}, Response: {response}")

    def test_get_profile(self):
        """Test profile retrieval"""
        if not self.token:
            return self.log_test("Get Profile", False, "No token available")

        success, response, status = self.make_request('GET', 'auth/profile')
        
        if success and "phone" in response:
            return self.log_test("Get Profile", True)
        else:
            return self.log_test("Get Profile", False, f"Status: {status}, Response: {response}")

    def test_update_profile(self):
        """Test profile update"""
        if not self.token:
            return self.log_test("Update Profile", False, "No token available")

        update_data = {
            "name": "Test User Updated",
            "email": "test@example.com"
        }
        
        success, response, status = self.make_request('PUT', 'auth/profile', update_data)
        
        if success and response.get("name") == update_data["name"]:
            return self.log_test("Update Profile", True)
        else:
            return self.log_test("Update Profile", False, f"Status: {status}, Response: {response}")

    def test_get_devices(self):
        """Test device listing"""
        if not self.token:
            return self.log_test("Get Devices", False, "No token available")

        success, response, status = self.make_request('GET', 'devices')
        
        if success and isinstance(response, list) and len(response) > 0:
            self.device_id = response[0]["id"]  # Store first device ID for further tests
            return self.log_test("Get Devices", True, f"Found {len(response)} devices")
        else:
            return self.log_test("Get Devices", False, f"Status: {status}, Response: {response}")

    def test_get_device_detail(self):
        """Test individual device retrieval"""
        if not self.token or not self.device_id:
            return self.log_test("Get Device Detail", False, "No token or device ID available")

        success, response, status = self.make_request('GET', f'devices/{self.device_id}')
        
        if success and "id" in response and response["id"] == self.device_id:
            return self.log_test("Get Device Detail", True)
        else:
            return self.log_test("Get Device Detail", False, f"Status: {status}, Response: {response}")

    def test_device_control(self):
        """Test device control functionality"""
        if not self.token or not self.device_id:
            return self.log_test("Device Control", False, "No token or device ID available")

        # Test turning device on
        success, response, status = self.make_request(
            'POST', 
            f'devices/{self.device_id}/control', 
            {"action": "on"}
        )
        
        if success and response.get("status") == "online":
            return self.log_test("Device Control (On)", True)
        else:
            return self.log_test("Device Control (On)", False, f"Status: {status}, Response: {response}")

    def test_device_brightness_control(self):
        """Test device brightness control"""
        if not self.token or not self.device_id:
            return self.log_test("Brightness Control", False, "No token or device ID available")

        # Test setting brightness
        success, response, status = self.make_request(
            'POST', 
            f'devices/{self.device_id}/control', 
            {"action": "set_brightness", "value": 75}
        )
        
        if success and response.get("brightness") == 75:
            return self.log_test("Brightness Control", True)
        else:
            return self.log_test("Brightness Control", False, f"Status: {status}, Response: {response}")

    def test_device_color_control(self):
        """Test device color control"""
        if not self.token or not self.device_id:
            return self.log_test("Color Control", False, "No token or device ID available")

        # Test setting color mode
        success, response, status = self.make_request(
            'POST', 
            f'devices/{self.device_id}/control', 
            {"action": "set_color", "value": "cool"}
        )
        
        if success and response.get("color_mode") == "cool":
            return self.log_test("Color Control", True)
        else:
            return self.log_test("Color Control", False, f"Status: {status}, Response: {response}")

    def test_device_history(self):
        """Test device history retrieval"""
        if not self.token or not self.device_id:
            return self.log_test("Device History", False, "No token or device ID available")

        success, response, status = self.make_request('GET', f'devices/{self.device_id}/history')
        
        if success and isinstance(response, list):
            return self.log_test("Device History", True, f"Found {len(response)} history records")
        else:
            return self.log_test("Device History", False, f"Status: {status}, Response: {response}")

    def test_ai_insights(self):
        """Test AI insights functionality"""
        if not self.token or not self.device_id:
            return self.log_test("AI Insights", False, "No token or device ID available")

        success, response, status = self.make_request(
            'POST', 
            'analytics/insights', 
            {"device_ids": [self.device_id]}
        )
        
        if success and "insights" in response:
            return self.log_test("AI Insights", True, "AI insights generated successfully")
        else:
            return self.log_test("AI Insights", False, f"Status: {status}, Response: {response}")

    def test_device_filters(self):
        """Test device filtering"""
        if not self.token:
            return self.log_test("Device Filters", False, "No token available")

        # Test status filter
        success, response, status = self.make_request('GET', 'devices?status=online')
        
        if success and isinstance(response, list):
            online_devices = [d for d in response if d["status"] == "online"]
            if len(online_devices) == len(response):
                return self.log_test("Device Filters (Status)", True)
            else:
                return self.log_test("Device Filters (Status)", False, "Filter not working correctly")
        else:
            return self.log_test("Device Filters (Status)", False, f"Status: {status}, Response: {response}")

    def run_all_tests(self):
        """Run all tests in sequence"""
        print("🚀 Starting IoT Platform API Tests")
        print(f"📡 Testing against: {self.base_url}")
        print(f"📱 Test phone: {self.test_phone}")
        print("-" * 50)

        # Authentication flow
        self.test_root_endpoint()
        self.test_send_otp()
        self.test_verify_otp()
        
        # Profile management
        self.test_get_profile()
        self.test_update_profile()
        
        # Device management
        self.test_get_devices()
        self.test_get_device_detail()
        self.test_device_control()
        self.test_device_brightness_control()
        self.test_device_color_control()
        self.test_device_history()
        self.test_device_filters()
        
        # AI features
        self.test_ai_insights()

        print("-" * 50)
        print(f"📊 Tests completed: {self.tests_passed}/{self.tests_run} passed")
        
        if self.tests_passed == self.tests_run:
            print("🎉 All tests passed!")
            return 0
        else:
            print(f"⚠️  {self.tests_run - self.tests_passed} tests failed")
            return 1

def main():
    tester = IoTPlatformTester()
    return tester.run_all_tests()

if __name__ == "__main__":
    sys.exit(main())