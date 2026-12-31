"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { API_BASE_URL } from "../../lib/api";

function StrengthBar({ password }: { password: string }) {
  let score = 0;
  if (password.length >= 8)          score++;
  if (/[A-Z]/.test(password))        score++;
  if (/[0-9]/.test(password))        score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  const colors = ["#ef4444","#f59e0b","#3b82f6","#22c55e"];
  const labels = ["Weak","Fair","Good","Strong"];

  return password ? (
    <div className="flex items-center gap-2 mt-1">
      <div className="flex gap-1 flex-1">
        {[0,1,2,3].map(i => (
          <div key={i} className="h-1 flex-1 rounded-full transition-all duration-300"
            style={{ background: i < score ? colors[score-1] : "rgba(37,99,235,0.15)" }}/>
        ))}
      </div>
      <span className="text-xs" style={{ color: score > 0 ? colors[score-1] : "#475569" }}>
        {score > 0 ? labels[score-1] : ""}
      </span>
    </div>
  ) : null;
}

export default function RegisterPage() {
  const router = useRouter();
  const [username, setUsername]   = useState("");
  const [email, setEmail]         = useState("");
  const [password, setPassword]   = useState("");
  const [confirm, setConfirm]     = useState("");
  const [showPw, setShowPw]       = useState(false);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username))
      errs.username = "3-20 chars, letters, numbers and underscores only";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      errs.email = "Enter a valid email address";
    if (password.length < 8)
      errs.password = "Password must be at least 8 characters";
    if (!/[0-9]/.test(password))
      errs.password = "Password must contain at least one number";
    if (password !== confirm)
      errs.confirm = "Passwords do not match";
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setError("");

    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Registration failed. Please try again.");
      } else {
        localStorage.setItem("cf_token", data.access_token);
        localStorage.setItem("cf_user", JSON.stringify(data.user));
        router.push("/dashboard");
      }
    } catch {
      setError("Cannot reach the server. Make sure the backend is running.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden py-12">
      <div className="aurora"/>
      <div className="fixed inset-0 z-0" style={{
        background: "radial-gradient(ellipse 80% 60% at 50% -20%, rgba(37,99,235,0.18) 0%, transparent 70%)"
      }}/>

      <div className="relative z-10 w-full max-w-md px-4">
        {/* Logo */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2 nav-logo gradient-text">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
              <circle cx="16" cy="16" r="14" fill="url(#reg-lg)"/>
              <path d="M10 16l4 4 8-8" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
              <defs>
                <linearGradient id="reg-lg" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#1d4ed8"/><stop offset="1" stopColor="#0ea5e9"/>
                </linearGradient>
              </defs>
            </svg>
            CourseFusion
          </Link>
          <h1 className="text-2xl font-bold text-white mt-4">Create your account</h1>
          <p className="text-slate-400 text-sm mt-1">Join the developer marketplace — it&apos;s free</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="glass p-8 rounded-3xl border border-blue-500/20 shadow-2xl flex flex-col gap-5"
          style={{ background: "rgba(8,18,38,0.85)" }}
          id="register-form"
        >
          {error && (
            <div className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm text-red-300 border border-red-500/25"
              style={{ background: "rgba(239,68,68,0.08)" }}>
              <svg width="16" height="16" fill="none" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M12 8v4m0 4h.01"/></svg>
              {error}
            </div>
          )}

          {/* Username */}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-slate-300">Username</label>
            <div className="relative">
              <input
                id="reg-username"
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="johndoe"
                className={`input-dark pl-11 ${fieldErrors.username ? "border-red-500/50" : ""}`}
                autoComplete="username"
                required
              />
              <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" width="16" height="16" fill="none" viewBox="0 0 24 24">
                <path stroke="currentColor" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
              </svg>
            </div>
            {fieldErrors.username && <p className="text-xs text-red-400">{fieldErrors.username}</p>}
          </div>

          {/* Email */}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-slate-300">Email</label>
            <div className="relative">
              <input
                id="reg-email"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={`input-dark pl-11 ${fieldErrors.email ? "border-red-500/50" : ""}`}
                autoComplete="email"
                required
              />
              <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" width="16" height="16" fill="none" viewBox="0 0 24 24">
                <path stroke="currentColor" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
              </svg>
            </div>
            {fieldErrors.email && <p className="text-xs text-red-400">{fieldErrors.email}</p>}
          </div>

          {/* Password */}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-slate-300">Password</label>
            <div className="relative">
              <input
                id="reg-password"
                type={showPw ? "text" : "password"}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Min 8 chars + 1 number"
                className={`input-dark pl-11 pr-11 ${fieldErrors.password ? "border-red-500/50" : ""}`}
                required
              />
              <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" width="16" height="16" fill="none" viewBox="0 0 24 24">
                <rect x="3" y="11" width="18" height="11" rx="2" stroke="currentColor" strokeWidth="2"/>
                <path stroke="currentColor" strokeWidth="2" d="M7 11V7a5 5 0 0110 0v4"/>
              </svg>
              <button type="button" onClick={() => setShowPw(p => !p)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors">
                <svg width="16" height="16" fill="none" viewBox="0 0 24 24">
                  {showPw
                    ? <path stroke="currentColor" strokeWidth="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"/>
                    : <><path stroke="currentColor" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke="currentColor" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></>
                  }
                </svg>
              </button>
            </div>
            <StrengthBar password={password}/>
            {fieldErrors.password && <p className="text-xs text-red-400">{fieldErrors.password}</p>}
          </div>

          {/* Confirm Password */}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-slate-300">Confirm Password</label>
            <div className="relative">
              <input
                id="reg-confirm"
                type="password"
                value={confirm}
                onChange={e => setConfirm(e.target.value)}
                placeholder="Repeat your password"
                className={`input-dark pl-11 ${fieldErrors.confirm ? "border-red-500/50" : confirm && confirm === password ? "border-green-500/50" : ""}`}
                required
              />
              <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" width="16" height="16" fill="none" viewBox="0 0 24 24">
                <path stroke="currentColor" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
              </svg>
            </div>
            {fieldErrors.confirm && <p className="text-xs text-red-400">{fieldErrors.confirm}</p>}
          </div>

          {/* Terms notice */}
          <p className="text-xs text-slate-500 leading-relaxed">
            By creating an account you agree to our{" "}
            <span className="text-blue-400 cursor-pointer hover:underline">Terms of Service</span>
            {" "}and{" "}
            <span className="text-blue-400 cursor-pointer hover:underline">Privacy Policy</span>.
          </p>

          {/* Submit */}
          <button
            type="submit"
            id="register-submit"
            disabled={loading}
            className="btn-primary w-full justify-center text-base py-3.5"
            style={{ opacity: loading ? 0.7 : 1 }}
          >
            {loading ? (
              <>
                <svg className="animate-spin" width="18" height="18" fill="none" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="30 70"/>
                </svg>
                <span>Creating account…</span>
              </>
            ) : (
              <span>🚀 Create Free Account</span>
            )}
          </button>

          <div className="flex items-center gap-3">
            <div className="divider flex-1"/>
            <span className="text-xs text-slate-500">Already a member?</span>
            <div className="divider flex-1"/>
          </div>

          <p className="text-center">
            <Link href="/login" className="btn-ghost text-sm px-6 py-2.5 w-full justify-center">
              Sign In
            </Link>
          </p>
        </form>

        <p className="text-center mt-6">
          <Link href="/" className="text-xs text-slate-500 hover:text-slate-400 transition-colors">
            ← Back to CourseFusion
          </Link>
        </p>
      </div>
    </div>
  );
}
