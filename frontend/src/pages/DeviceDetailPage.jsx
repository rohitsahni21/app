import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  ArrowLeft,
  Zap,
  Battery,
  Wifi,
  WifiOff,
  TrendingUp,
} from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function DeviceDetailPage({ token }) {
  const { deviceId } = useParams();
  const navigate = useNavigate();
  const [device, setDevice] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [brightness, setBrightness] = useState(80);
  const [colorMode, setColorMode] = useState("warm");
  const [isOn, setIsOn] = useState(true);

  useEffect(() => {
    fetchDevice();
    fetchHistory();
  }, [deviceId]);

  useEffect(() => {
    if (device) {
      setBrightness(device.brightness || 80);
      setColorMode(device.color_mode || "warm");
      setIsOn(device.status === "online");
    }
  }, [device]);

  const fetchDevice = async () => {
    try {
      const response = await axios.get(`${API}/devices/${deviceId}?token=${token}`);
      setDevice(response.data);
    } catch (error) {
      toast.error("Failed to load device");
      navigate("/dashboard");
    } finally {
      setLoading(false);
    }
  };

  const fetchHistory = async () => {
    try {
      const response = await axios.get(`${API}/devices/${deviceId}/history?token=${token}`);
      setHistory(response.data);
    } catch (error) {
      console.error("Failed to load history", error);
    }
  };

  const handleToggle = async (value) => {
    try {
      await axios.post(
        `${API}/devices/${deviceId}/control?token=${token}`,
        { action: value ? "on" : "off" }
      );
      setIsOn(value);
      toast.success(`Device turned ${value ? "on" : "off"}`);
      fetchDevice();
    } catch (error) {
      toast.error("Failed to control device");
    }
  };

  const handleBrightnessChange = async (value) => {
    setBrightness(value[0]);
  };

  const handleBrightnessCommit = async (value) => {
    try {
      await axios.post(
        `${API}/devices/${deviceId}/control?token=${token}`,
        { action: "set_brightness", value: value[0] }
      );
      toast.success("Brightness updated");
      fetchDevice();
    } catch (error) {
      toast.error("Failed to update brightness");
    }
  };

  const handleColorChange = async (value) => {
    try {
      await axios.post(
        `${API}/devices/${deviceId}/control?token=${token}`,
        { action: "set_color", value }
      );
      setColorMode(value);
      toast.success(`Color mode set to ${value}`);
      fetchDevice();
    } catch (error) {
      toast.error("Failed to update color");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="loading-pulse text-gray-400">Loading device...</div>
      </div>
    );
  }

  if (!device) return null;

  const weeklyData = history.slice(0, 7).reverse();
  const maxConsumption = Math.max(...weeklyData.map((h) => h.power_consumption), 1);

  return (
    <div className="min-h-screen pb-24">
      {/* Header */}
      <header className="glass-strong border-b border-white/10 sticky top-0 z-50 backdrop-blur-xl">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center gap-4">
          <Button
            data-testid="back-button"
            onClick={() => navigate("/dashboard")}
            variant="ghost"
            size="icon"
            className="rounded-full glass hover:bg-white/10"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="text-xl font-bold flex-1" data-testid="device-name">{device.name}</h1>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Device Info */}
        <div className="glass-strong rounded-2xl p-8 text-center border border-white/10">
          <div className="inline-flex items-center justify-center w-32 h-32 rounded-full bg-gradient-to-br from-[#137fec]/20 to-purple-500/20 mb-4 relative">
            <div className="text-6xl">💡</div>
            <div className={`absolute -bottom-2 -right-2 w-8 h-8 rounded-full flex items-center justify-center ${
              device.status === "online" ? "bg-green-500" : "bg-red-500"
            }`}>
              {device.status === "online" ? (
                <Wifi className="w-4 h-4 text-white" />
              ) : (
                <WifiOff className="w-4 h-4 text-white" />
              )}
            </div>
          </div>
          <h2 className="text-2xl font-bold mb-1">{device.name}</h2>
          <p className={`text-sm ${
            device.status === "online" ? "text-green-400" : "text-red-400"
          }`}>
            {device.status === "online" ? "Online" : "Offline"}
          </p>
        </div>

        {/* Status Grid */}
        <div className="grid grid-cols-2 gap-4">
          {device.brightness !== null && device.brightness !== undefined && (
            <div className="glass-strong rounded-2xl p-6 border border-white/10" data-testid="brightness-stat">
              <p className="text-sm text-[#137fec] mb-1">Brightness</p>
              <p className="text-3xl font-bold">{device.brightness}%</p>
            </div>
          )}
          {device.color_mode && (
            <div className="glass-strong rounded-2xl p-6 border border-white/10" data-testid="color-stat">
              <p className="text-sm text-[#137fec] mb-1">Color</p>
              <p className="text-3xl font-bold capitalize">{device.color_mode}</p>
            </div>
          )}
          {device.power_consumption !== null && device.power_consumption !== undefined && (
            <div className="glass-strong rounded-2xl p-6 border border-white/10" data-testid="power-stat">
              <p className="text-sm text-[#137fec] mb-1">Power</p>
              <p className="text-3xl font-bold">{device.power_consumption}W</p>
            </div>
          )}
          <div className="glass-strong rounded-2xl p-6 border border-white/10" data-testid="battery-stat">
            <p className="text-sm text-[#137fec] mb-1">Battery</p>
            <p className="text-3xl font-bold">{device.battery}%</p>
          </div>
        </div>

        {/* Energy Usage Chart */}
        {weeklyData.length > 0 && (
          <div className="glass-strong rounded-2xl p-6 border border-white/10">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-[#137fec]" />
                <h3 className="font-semibold">Energy Consumption</h3>
              </div>
            </div>

            <div className="relative h-48">
              <div className="absolute inset-0 grid grid-rows-4 border-l border-b border-white/10">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="border-t border-white/10" />
                ))}
              </div>
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-around px-2 h-full">
                {weeklyData.map((data, index) => (
                  <div key={index} className="flex flex-col items-center flex-1">
                    <div
                      className="w-4 sm:w-6 rounded-t bg-gradient-to-t from-[#137fec] to-purple-500"
                      style={{
                        height: `${(data.power_consumption / maxConsumption) * 100}%`,
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-around mt-2 text-xs text-gray-400">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].slice(0, weeklyData.length).map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>
          </div>
        )}

        {/* Controls */}
        <div className="space-y-4">
          <h3 className="text-xl font-bold">Controls</h3>

          {/* Power Toggle */}
          <div className="glass-strong rounded-2xl p-6 flex items-center justify-between border border-white/10">
            <span className="font-medium" data-testid="power-toggle-label">Power</span>
            <Switch
              data-testid="power-toggle"
              checked={isOn}
              onCheckedChange={handleToggle}
              className="data-[state=checked]:bg-[#137fec]"
            />
          </div>

          {/* Brightness Control */}
          {device.type === "smart_light" && (
            <div className="glass-strong rounded-2xl p-6 space-y-4 border border-white/10">
              <div className="flex items-center justify-between">
                <span className="font-medium" data-testid="brightness-label">Brightness</span>
                <span className="text-[#137fec] font-bold" data-testid="brightness-value">{brightness}%</span>
              </div>
              <Slider
                data-testid="brightness-slider"
                value={[brightness]}
                onValueChange={handleBrightnessChange}
                onValueCommit={handleBrightnessCommit}
                max={100}
                step={1}
                className="w-full"
              />
            </div>
          )}

          {/* Color Mode */}
          {device.type === "smart_light" && (
            <div className="glass-strong rounded-2xl p-6 space-y-4 border border-white/10">
              <span className="font-medium block" data-testid="color-mode-label">Color Mode</span>
              <RadioGroup value={colorMode} onValueChange={handleColorChange} className="flex gap-3">
                <div className="flex-1">
                  <RadioGroupItem
                    data-testid="color-warm"
                    value="warm"
                    id="warm"
                    className="peer sr-only"
                  />
                  <Label
                    htmlFor="warm"
                    className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-white/5 text-sm font-medium peer-data-[state=checked]:border-[#137fec] peer-data-[state=checked]:bg-[#137fec]/20 peer-data-[state=checked]:text-[#137fec] hover:bg-white/10 transition-all"
                  >
                    Warm
                  </Label>
                </div>
                <div className="flex-1">
                  <RadioGroupItem
                    data-testid="color-cool"
                    value="cool"
                    id="cool"
                    className="peer sr-only"
                  />
                  <Label
                    htmlFor="cool"
                    className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-white/5 text-sm font-medium peer-data-[state=checked]:border-[#137fec] peer-data-[state=checked]:bg-[#137fec]/20 peer-data-[state=checked]:text-[#137fec] hover:bg-white/10 transition-all"
                  >
                    Cool
                  </Label>
                </div>
                <div className="flex-1">
                  <RadioGroupItem
                    data-testid="color-daylight"
                    value="daylight"
                    id="daylight"
                    className="peer sr-only"
                  />
                  <Label
                    htmlFor="daylight"
                    className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-white/5 text-sm font-medium peer-data-[state=checked]:border-[#137fec] peer-data-[state=checked]:bg-[#137fec]/20 peer-data-[state=checked]:text-[#137fec] hover:bg-white/10 transition-all"
                  >
                    Daylight
                  </Label>
                </div>
              </RadioGroup>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}