import { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Smartphone, Lock, Zap } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function LoginPage({ onLogin }) {
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [step, setStep] = useState("phone"); // phone or otp
  const [loading, setLoading] = useState(false);
  const [generatedOtp, setGeneratedOtp] = useState("");

  const handleSendOtp = async () => {
    if (!phone || phone.length < 10) {
      toast.error("Please enter a valid phone number");
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(`${API}/auth/send-otp`, { phone });
      setGeneratedOtp(response.data.otp);
      toast.success(`OTP sent! (Demo: ${response.data.otp})`);
      setStep("otp");
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to send OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const otpString = otp.join("");
    if (otpString.length !== 6) {
      toast.error("Please enter the complete OTP");
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(`${API}/auth/verify-otp`, {
        phone,
        otp: otpString,
      });
      toast.success("Login successful!");
      onLogin(response.data.token, response.data.user);
    } catch (error) {
      toast.error(error.response?.data?.detail || "Invalid OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index, value) => {
    if (value.length > 1) value = value[0];
    if (!/^[0-9]*$/.test(value)) return;

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    // Auto-focus next input
    if (value && index < 5) {
      const nextInput = document.getElementById(`otp-${index + 1}`);
      if (nextInput) nextInput.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      const prevInput = document.getElementById(`otp-${index - 1}`);
      if (prevInput) prevInput.focus();
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full glass-strong mb-4 glow">
            <Zap className="w-8 h-8 text-[#137fec]" />
          </div>
          <h1 className="text-4xl font-bold mb-2 text-glow">IoT Stitch</h1>
          <p className="text-gray-400 text-sm">Unified IoT Device Management Platform</p>
        </div>

        {/* Login Card */}
        <div className="glass-strong rounded-2xl p-8 shadow-2xl">
          {step === "phone" ? (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold mb-2">Welcome Back</h2>
                <p className="text-gray-400 text-sm">Enter your phone number to continue</p>
              </div>

              <div className="space-y-4">
                <div className="relative">
                  <Smartphone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <Input
                    data-testid="phone-input"
                    type="tel"
                    placeholder="Phone Number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="pl-12 h-14 bg-white/5 border-white/10 text-white placeholder:text-gray-500 focus:border-[#137fec] focus:ring-[#137fec]"
                    onKeyDown={(e) => e.key === "Enter" && handleSendOtp()}
                  />
                </div>

                <Button
                  data-testid="send-otp-button"
                  onClick={handleSendOtp}
                  disabled={loading}
                  className="w-full h-14 bg-gradient-to-r from-[#137fec] to-[#0f5fb8] hover:from-[#0f5fb8] hover:to-[#137fec] text-white font-semibold text-lg rounded-xl transition-all duration-300 hover:shadow-lg hover:shadow-[#137fec]/50"
                >
                  {loading ? "Sending..." : "Send OTP"}
                </Button>
              </div>

              <div className="text-center text-sm text-gray-400">
                <p>Demo Mode: OTP will be displayed in the toast</p>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div>
                <button
                  data-testid="back-to-phone-button"
                  onClick={() => setStep("phone")}
                  className="text-[#137fec] hover:text-[#0f5fb8] text-sm mb-4 flex items-center gap-2 transition-colors"
                >
                  ← Back
                </button>
                <h2 className="text-2xl font-bold mb-2">Enter OTP</h2>
                <p className="text-gray-400 text-sm">
                  We sent a 6-digit code to {phone}
                </p>
                {generatedOtp && (
                  <p className="text-[#137fec] text-sm mt-2 font-mono">
                    Demo OTP: {generatedOtp}
                  </p>
                )}
              </div>

              <div className="flex justify-center gap-2 sm:gap-3" data-testid="otp-inputs">
                {otp.map((digit, index) => (
                  <input
                    key={index}
                    id={`otp-${index}`}
                    data-testid={`otp-input-${index}`}
                    type="number"
                    maxLength="1"
                    value={digit}
                    onChange={(e) => handleOtpChange(index, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(index, e)}
                    className="w-12 h-14 sm:w-14 sm:h-16 text-center text-2xl font-bold rounded-xl bg-white/5 border border-white/10 text-white focus:border-[#137fec] focus:ring-2 focus:ring-[#137fec] focus:outline-none transition-all"
                  />
                ))}
              </div>

              <div className="space-y-3">
                <Button
                  data-testid="verify-otp-button"
                  onClick={handleVerifyOtp}
                  disabled={loading}
                  className="w-full h-14 bg-gradient-to-r from-[#137fec] to-[#0f5fb8] hover:from-[#0f5fb8] hover:to-[#137fec] text-white font-semibold text-lg rounded-xl transition-all duration-300 hover:shadow-lg hover:shadow-[#137fec]/50"
                >
                  {loading ? "Verifying..." : "Verify & Login"}
                </Button>

                <button
                  data-testid="resend-otp-button"
                  onClick={handleSendOtp}
                  disabled={loading}
                  className="w-full text-[#137fec] hover:text-[#0f5fb8] text-sm transition-colors"
                >
                  Didn't receive the code? Resend
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-6 text-center text-xs text-gray-500">
          <p>Secure • Fast • Reliable</p>
        </div>
      </div>
    </div>
  );
}