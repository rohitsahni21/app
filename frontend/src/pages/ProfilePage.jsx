import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, User, Mail, Phone, LogOut } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function ProfilePage({ token, user, onLogout }) {
  const navigate = useNavigate();
  const [profile, setProfile] = useState({ name: "", email: "", phone: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const response = await axios.get(`${API}/auth/profile?token=${token}`);
      setProfile(response.data);
    } catch (error) {
      toast.error("Failed to load profile");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await axios.put(`${API}/auth/profile?token=${token}`, {
        name: profile.name,
        email: profile.email,
      });
      toast.success("Profile updated successfully");
    } catch (error) {
      toast.error("Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    onLogout();
    navigate("/login");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="loading-pulse text-gray-400">Loading profile...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-24">
      {/* Header */}
      <header className="glass-strong border-b border-white/10 sticky top-0 z-50 backdrop-blur-xl">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-4 flex items-center gap-4">
          <Button
            data-testid="back-button"
            onClick={() => navigate("/dashboard")}
            variant="ghost"
            size="icon"
            className="rounded-full glass hover:bg-white/10"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="text-xl font-bold flex-1" data-testid="profile-title">Profile</h1>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Profile Avatar */}
        <div className="glass-strong rounded-2xl p-8 text-center border border-white/10">
          <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-gradient-to-br from-[#137fec]/20 to-purple-500/20 mb-4">
            <User className="w-12 h-12 text-[#137fec]" />
          </div>
          <h2 className="text-2xl font-bold" data-testid="profile-name">{profile.name}</h2>
          <p className="text-sm text-gray-400" data-testid="profile-phone">{profile.phone}</p>
        </div>

        {/* Profile Form */}
        <div className="glass-strong rounded-2xl p-6 space-y-6 border border-white/10">
          <div className="space-y-2">
            <Label htmlFor="name" className="text-sm font-medium flex items-center gap-2">
              <User className="w-4 h-4" />
              Name
            </Label>
            <Input
              data-testid="name-input"
              id="name"
              type="text"
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              className="h-12 bg-white/5 border-white/10 text-white placeholder:text-gray-500 focus:border-[#137fec] focus:ring-[#137fec]"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email" className="text-sm font-medium flex items-center gap-2">
              <Mail className="w-4 h-4" />
              Email
            </Label>
            <Input
              data-testid="email-input"
              id="email"
              type="email"
              value={profile.email || ""}
              onChange={(e) => setProfile({ ...profile, email: e.target.value })}
              placeholder="Enter your email"
              className="h-12 bg-white/5 border-white/10 text-white placeholder:text-gray-500 focus:border-[#137fec] focus:ring-[#137fec]"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone" className="text-sm font-medium flex items-center gap-2">
              <Phone className="w-4 h-4" />
              Phone Number
            </Label>
            <Input
              id="phone"
              type="tel"
              value={profile.phone}
              disabled
              className="h-12 bg-white/5 border-white/10 text-gray-400 cursor-not-allowed"
            />
            <p className="text-xs text-gray-500">Phone number cannot be changed</p>
          </div>

          <Button
            data-testid="save-profile-button"
            onClick={handleSave}
            disabled={saving}
            className="w-full h-12 bg-gradient-to-r from-[#137fec] to-[#0f5fb8] hover:from-[#0f5fb8] hover:to-[#137fec] text-white font-semibold rounded-xl"
          >
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>

        {/* Logout */}
        <Button
          data-testid="logout-button"
          onClick={handleLogout}
          variant="outline"
          className="w-full h-12 glass border-red-500/50 text-red-400 hover:bg-red-500/20 rounded-xl flex items-center justify-center gap-2"
        >
          <LogOut className="w-5 h-5" />
          Logout
        </Button>
      </div>
    </div>
  );
}