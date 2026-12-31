"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "../../components/Navbar";
import { API_BASE_URL } from "../../../lib/api";

export default function EditProfilePage() {
  const router = useRouter();
  const [user, setUser]       = useState<any>(null);
  const [saving, setSaving]   = useState(false);
  const [saved, setSaved]     = useState(false);
  const [form, setForm]       = useState({
    display_name: "",
    bio:          "",
    avatar_url:   "",
    github_url:   "",
    linkedin_url: "",
    is_public:    true,
  });

  useEffect(() => {
    const raw = localStorage.getItem("cf_user");
    if (!raw) { router.push("/login"); return; }
    const u = JSON.parse(raw);
    setUser(u);
    setForm({
      display_name: u.display_name || "",
      bio:          u.bio          || "",
      avatar_url:   u.avatar_url    || "",
      github_url:   u.github_url    || "",
      linkedin_url:  u.linkedin_url  || "",
      is_public:     u.is_public !== false,
    });
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const token   = localStorage.getItem("cf_token");
      const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
        method: "PUT",
        headers: { "Content-Type":"application/json", "Authorization":`Bearer ${token}` },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        const data = await res.json();
        const updated = { ...user, ...form };
        localStorage.setItem("cf_user", JSON.stringify(updated));
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
      }
    } catch {}
    setSaving(false);
  };

  if (!user) return null;

  return (
    <div className="min-h-screen" style={{ background: "var(--blue-950)" }}>
      <div className="aurora"/>
      <Navbar/>

      <main className="relative z-10 pt-24 pb-20">
        <div className="container max-w-2xl mx-auto px-4">

          <div className="flex items-center gap-3 mb-6">
            <Link href={`/profile/${user?.username}`} className="text-slate-400 hover:text-slate-200 transition-colors text-sm flex items-center gap-1">
              <svg width="14" height="14" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M15 18l-6-6 6-6"/></svg>
              Back to Profile
            </Link>
          </div>

          <div className="glass rounded-3xl p-8 border border-blue-500/20" style={{ background: "rgba(8,18,38,0.85)" }}>
            <h1 className="text-2xl font-bold text-white mb-6">Edit Profile</h1>

            {saved && (
              <div className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm text-green-300 border border-green-500/25 mb-6"
                style={{ background: "rgba(34,197,94,0.08)" }}>
                <span>✅</span> Profile saved successfully!
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-6" id="edit-profile-form">

              {/* Avatar preview */}
              <div className="flex items-center gap-5">
                {form.avatar_url ? (
                  <img src={form.avatar_url} alt="" className="w-20 h-20 rounded-2xl object-cover ring-2 ring-blue-500/30"/>
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center text-3xl font-bold text-white">
                    {(form.display_name || user.username).slice(0,2).toUpperCase()}
                  </div>
                )}
                <div className="flex-1">
                  <label className="text-sm font-medium text-slate-300 block mb-1.5">Avatar URL</label>
                  <input
                    id="edit-avatar-url"
                    type="url"
                    value={form.avatar_url}
                    onChange={e => setForm(f => ({ ...f, avatar_url: e.target.value }))}
                    placeholder="https://example.com/avatar.jpg"
                    className="input-dark text-sm"
                  />
                </div>
              </div>

              {/* Display Name */}
              <div>
                <label className="text-sm font-medium text-slate-300 block mb-1.5">Display Name</label>
                <input
                  id="edit-display-name"
                  type="text"
                  value={form.display_name}
                  onChange={e => setForm(f => ({ ...f, display_name: e.target.value }))}
                  placeholder="Your full name"
                  className="input-dark"
                  maxLength={100}
                />
              </div>

              {/* Bio */}
              <div>
                <label className="text-sm font-medium text-slate-300 block mb-1.5">
                  Bio <span className="text-slate-500 font-normal">({form.bio.length}/200)</span>
                </label>
                <textarea
                  id="edit-bio"
                  value={form.bio}
                  onChange={e => setForm(f => ({ ...f, bio: e.target.value }))}
                  placeholder="Tell the community about yourself…"
                  className="input-dark resize-none"
                  rows={3}
                  maxLength={200}
                />
              </div>

              {/* Social Links */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-slate-300 block mb-1.5">GitHub URL</label>
                  <div className="relative">
                    <input
                      id="edit-github"
                      type="url"
                      value={form.github_url}
                      onChange={e => setForm(f => ({ ...f, github_url: e.target.value }))}
                      placeholder="https://github.com/username"
                      className="input-dark pl-9 text-sm"
                    />
                    <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33.85 0 1.71.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2z"/>
                    </svg>
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-300 block mb-1.5">LinkedIn URL</label>
                  <div className="relative">
                    <input
                      id="edit-linkedin"
                      type="url"
                      value={form.linkedin_url}
                      onChange={e => setForm(f => ({ ...f, linkedin_url: e.target.value }))}
                      placeholder="https://linkedin.com/in/username"
                      className="input-dark pl-9 text-sm"
                    />
                    <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2z"/>
                      <circle cx="4" cy="4" r="2"/>
                    </svg>
                  </div>
                </div>
              </div>

              {/* Public toggle */}
              <div className="flex items-center justify-between px-4 py-4 rounded-2xl border border-blue-900/30"
                style={{ background: "rgba(37,99,235,0.04)" }}>
                <div>
                  <p className="text-white text-sm font-medium">Public Profile</p>
                  <p className="text-slate-400 text-xs mt-0.5">Let anyone view your profile and activity</p>
                </div>
                <button
                  type="button"
                  id="toggle-public"
                  onClick={() => setForm(f => ({ ...f, is_public: !f.is_public }))}
                  className={`relative w-12 h-6 rounded-full transition-all duration-300 flex-shrink-0 ${form.is_public ? "bg-blue-600" : "bg-slate-700"}`}
                >
                  <span className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-all duration-300 ${form.is_public ? "left-7" : "left-1"}`}/>
                </button>
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  id="save-profile-btn"
                  disabled={saving}
                  className="btn-primary px-8 py-3 flex-1 justify-center"
                  style={{ opacity: saving ? 0.7 : 1 }}
                >
                  {saving ? (
                    <>
                      <svg className="animate-spin" width="16" height="16" fill="none" viewBox="0 0 24 24">
                        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="30 70"/>
                      </svg>
                      <span>Saving…</span>
                    </>
                  ) : (
                    <span>Save Changes</span>
                  )}
                </button>
                <Link href={`/profile/${user?.username}`} className="btn-ghost px-6 py-3">Cancel</Link>
              </div>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
