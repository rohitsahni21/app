import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Search,
  Plus,
  Lightbulb,
  Thermometer,
  Camera,
  Activity,
  Watch,
  Factory,
  Wifi,
  WifiOff,
  ChevronDown,
  User,
  Sparkles,
  Battery,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const deviceIcons = {
  smart_light: Lightbulb,
  thermostat: Thermometer,
  camera: Camera,
  sensor: Activity,
  wearable: Watch,
  industrial: Factory,
};

export default function DashboardPage({ token, user, onLogout }) {
  const navigate = useNavigate();
  const [devices, setDevices] = useState([]);
  const [filteredDevices, setFilteredDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [showAIInsights, setShowAIInsights] = useState(false);
  const [aiInsights, setAiInsights] = useState("");
  const [loadingInsights, setLoadingInsights] = useState(false);

  useEffect(() => {
    fetchDevices();
  }, []);

  useEffect(() => {
    filterDevices();
  }, [devices, searchQuery, statusFilter, typeFilter]);

  const fetchDevices = async () => {
    try {
      const response = await axios.get(`${API}/devices?token=${token}`);
      setDevices(response.data);
    } catch (error) {
      toast.error("Failed to load devices");
    } finally {
      setLoading(false);
    }
  };

  const filterDevices = () => {
    let filtered = [...devices];

    if (searchQuery) {
      filtered = filtered.filter(
        (device) =>
          device.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          device.location.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    if (statusFilter !== "all") {
      filtered = filtered.filter((device) => device.status === statusFilter);
    }

    if (typeFilter !== "all") {
      filtered = filtered.filter((device) => device.type === typeFilter);
    }

    setFilteredDevices(filtered);
  };

  const getAIInsights = async () => {
    if (devices.length === 0) {
      toast.error("No devices to analyze");
      return;
    }

    setShowAIInsights(true);
    setLoadingInsights(true);

    try {
      const deviceIds = devices.map((d) => d.id);
      const response = await axios.post(
        `${API}/analytics/insights?token=${token}`,
        { device_ids: deviceIds }
      );
      setAiInsights(response.data.insights);
    } catch (error) {
      toast.error("Failed to generate insights");
      setAiInsights("Unable to generate insights at this time.");
    } finally {
      setLoadingInsights(false);
    }
  };

  const onlineDevices = devices.filter((d) => d.status === "online").length;
  const offlineDevices = devices.filter((d) => d.status === "offline").length;
  const lowBatteryDevices = devices.filter((d) => d.battery < 50).length;

  const DeviceIcon = ({ type }) => {
    const Icon = deviceIcons[type] || Activity;
    return <Icon className="w-6 h-6" />;
  };

  return (
    <div className="min-h-screen pb-24">
      {/* Header */}
      <header className="glass-strong border-b border-white/10 sticky top-0 z-50 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-glow" data-testid="dashboard-title">My Devices</h1>
          <div className="flex items-center gap-3">
            <Button
              data-testid="ai-insights-button"
              onClick={getAIInsights}
              className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 rounded-full px-4"
            >
              <Sparkles className="w-4 h-4 mr-2" />
              AI Insights
            </Button>
            <Button
              data-testid="profile-button"
              onClick={() => navigate("/profile")}
              variant="ghost"
              size="icon"
              className="rounded-full glass hover:bg-white/10"
            >
              <User className="w-5 h-5" />
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Search and Filters */}
        <div className="space-y-4">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <Input
              data-testid="search-devices-input"
              type="text"
              placeholder="Search devices..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-12 h-14 bg-white/5 border-white/10 text-white placeholder:text-gray-500 rounded-full focus:border-[#137fec] focus:ring-[#137fec]"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button data-testid="status-filter-button" variant="outline" className="glass border-white/10 text-white hover:bg-white/10 rounded-full">
                  Status: {statusFilter === "all" ? "All" : statusFilter}
                  <ChevronDown className="w-4 h-4 ml-2" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="bg-[#101922] border-white/10">
                <DropdownMenuItem data-testid="filter-all" onClick={() => setStatusFilter("all")} className="text-white hover:bg-white/10">
                  All
                </DropdownMenuItem>
                <DropdownMenuItem data-testid="filter-online" onClick={() => setStatusFilter("online")} className="text-white hover:bg-white/10">
                  Online
                </DropdownMenuItem>
                <DropdownMenuItem data-testid="filter-offline" onClick={() => setStatusFilter("offline")} className="text-white hover:bg-white/10">
                  Offline
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button data-testid="type-filter-button" variant="outline" className="glass border-white/10 text-white hover:bg-white/10 rounded-full">
                  Type: {typeFilter === "all" ? "All" : typeFilter.replace("_", " ")}
                  <ChevronDown className="w-4 h-4 ml-2" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="bg-[#101922] border-white/10">
                <DropdownMenuItem onClick={() => setTypeFilter("all")} className="text-white hover:bg-white/10">
                  All Types
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setTypeFilter("smart_light")} className="text-white hover:bg-white/10">
                  Smart Lights
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setTypeFilter("thermostat")} className="text-white hover:bg-white/10">
                  Thermostats
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setTypeFilter("camera")} className="text-white hover:bg-white/10">
                  Cameras
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setTypeFilter("sensor")} className="text-white hover:bg-white/10">
                  Sensors
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setTypeFilter("wearable")} className="text-white hover:bg-white/10">
                  Wearables
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setTypeFilter("industrial")} className="text-white hover:bg-white/10">
                  Industrial
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="glass-strong rounded-2xl p-6 border border-white/10" data-testid="online-devices-stat">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-full bg-green-500/20">
                <Wifi className="w-6 h-6 text-green-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">{onlineDevices}</p>
                <p className="text-sm text-gray-400">Online</p>
              </div>
            </div>
          </div>

          <div className="glass-strong rounded-2xl p-6 border border-white/10" data-testid="offline-devices-stat">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-full bg-red-500/20">
                <WifiOff className="w-6 h-6 text-red-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">{offlineDevices}</p>
                <p className="text-sm text-gray-400">Offline</p>
              </div>
            </div>
          </div>

          <div className="glass-strong rounded-2xl p-6 border border-white/10" data-testid="low-battery-stat">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-full bg-yellow-500/20">
                <Battery className="w-6 h-6 text-yellow-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">{lowBatteryDevices}</p>
                <p className="text-sm text-gray-400">Low Battery</p>
              </div>
            </div>
          </div>
        </div>

        {/* Devices List */}
        <div>
          <h2 className="text-xl font-bold mb-4" data-testid="devices-section-title">All Devices ({filteredDevices.length})</h2>
          {loading ? (
            <div className="text-center py-12">
              <div className="loading-pulse text-gray-400">Loading devices...</div>
            </div>
          ) : filteredDevices.length === 0 ? (
            <div className="text-center py-12 glass-strong rounded-2xl" data-testid="no-devices-message">
              <Activity className="w-12 h-12 mx-auto mb-4 text-gray-500" />
              <p className="text-gray-400">No devices found</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredDevices.map((device) => (
                <div
                  key={device.id}
                  data-testid={`device-card-${device.id}`}
                  onClick={() => navigate(`/device/${device.id}`)}
                  className="device-card glass-strong rounded-2xl p-6 cursor-pointer border border-white/10 hover:border-[#137fec]/50"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="p-3 rounded-full bg-[#137fec]/20">
                      <DeviceIcon type={device.type} />
                    </div>
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${
                        device.status === "online" ? "bg-green-400 status-online" : "bg-red-400"
                      }`} />
                      <span className={`text-xs capitalize ${
                        device.status === "online" ? "text-green-400" : "text-red-400"
                      }`}>
                        {device.status}
                      </span>
                    </div>
                  </div>

                  <h3 className="font-semibold mb-1">{device.name}</h3>
                  <p className="text-sm text-gray-400 mb-3">{device.location}</p>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-400">{device.manufacturer}</span>
                    <div className="flex items-center gap-1">
                      <Battery className={`w-4 h-4 ${
                        device.battery < 30 ? "text-red-400" :
                        device.battery < 50 ? "text-yellow-400" :
                        "text-green-400"
                      }`} />
                      <span className={device.battery < 50 ? "text-yellow-400" : "text-gray-400"}>
                        {device.battery}%
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* AI Insights Dialog */}
      <Dialog open={showAIInsights} onOpenChange={setShowAIInsights}>
        <DialogContent className="bg-[#101922] border-white/10 text-white max-w-2xl max-h-[80vh] overflow-y-auto custom-scrollbar">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-2xl">
              <Sparkles className="w-6 h-6 text-purple-400" />
              AI-Powered Device Insights
            </DialogTitle>
          </DialogHeader>
          <div className="mt-4" data-testid="ai-insights-content">
            {loadingInsights ? (
              <div className="text-center py-12">
                <div className="loading-pulse text-gray-400">Analyzing your devices...</div>
              </div>
            ) : (
              <div className="prose prose-invert max-w-none">
                <div className="whitespace-pre-wrap text-gray-300 leading-relaxed">
                  {aiInsights}
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}