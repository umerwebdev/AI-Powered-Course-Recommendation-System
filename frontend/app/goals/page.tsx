"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "../components/Navbar";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";

const MAX_GOALS = 5;
const levels = [["beginner", "Beginner"], ["intermediate", "Intermediate"], ["advanced", "Advanced"]];
const budgets: [number | null, string][] = [[null, "Any price"], [0, "Free only"], [25, "Up to $25"], [50, "Up to $50"], [100, "Up to $100"]];

export default function GoalsPage() {
  const user = useRequireAuth();
  const userId = user?.id;
  const router = useRouter();
  const [skills, setSkills] = useState<{ slug: string; name: string }[] | null>(null);
  const [goals, setGoals] = useState<string[]>([]);
  const [level, setLevel] = useState<string | null>(null);
  const [budget, setBudget] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!userId) return;
    api("/api/preferences").then(d => {
      setSkills(d.skills);
      setGoals(d.preferences.goals);
      setLevel(d.preferences.level);
      setBudget(d.preferences.budget);
    }).catch(() => setError("Your goals could not be loaded. Please refresh the page."));
  }, [userId]);

  if (!user) return null;

  const toggle = (slug: string) =>
    setGoals(g => g.includes(slug) ? g.filter(s => s !== slug) : g.length < MAX_GOALS ? [...g, slug] : g);

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await api("/api/preferences", { method: "PUT", body: { goals, level, budget } });
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.message || "Your goals could not be saved.");
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen">
      <div className="aurora" />
      <Navbar />
      <main className="relative z-10 pt-28 pb-20 max-w-3xl mx-auto px-4">
        <h1 className="text-3xl font-bold text-white mb-2">What do you want to learn?</h1>
        <p className="text-slate-400 mb-8">Your answers decide which courses we recommend. You can change them at any time.</p>

        {skills && (
          <div className="glass rounded-2xl p-6 border border-blue-500/20 space-y-8">
            <fieldset>
              <legend className="text-white font-semibold mb-3">Skills <span className="text-slate-400 text-sm font-normal">({goals.length} of {MAX_GOALS} chosen)</span></legend>
              <div className="flex flex-wrap gap-2">
                {skills.map(s => {
                  const chosen = goals.includes(s.slug);
                  return (
                    <button key={s.slug} type="button" aria-pressed={chosen} disabled={!chosen && goals.length >= MAX_GOALS}
                      onClick={() => toggle(s.slug)} className={`chip ${chosen ? "selected" : ""} disabled:opacity-40`}>{s.name}</button>
                  );
                })}
              </div>
            </fieldset>
            <fieldset>
              <legend className="text-white font-semibold mb-3">Your level</legend>
              <div className="flex flex-wrap gap-2">
                {levels.map(([value, label]) => (
                  <button key={value} type="button" aria-pressed={level === value}
                    onClick={() => setLevel(level === value ? null : value)} className={`chip ${level === value ? "selected" : ""}`}>{label}</button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="text-white font-semibold mb-3">Budget for one course</legend>
              <div className="flex flex-wrap gap-2">
                {budgets.map(([value, label]) => (
                  <button key={label} type="button" aria-pressed={budget === value}
                    onClick={() => setBudget(value)} className={`chip ${budget === value ? "selected" : ""}`}>{label}</button>
                ))}
              </div>
              <p className="text-slate-400 text-xs mt-3">We do not have Coursera prices, so Coursera courses stay in your list whatever you choose.</p>
            </fieldset>
          </div>
        )}

        {error && <p role="alert" className="text-red-400 text-sm mt-4">{error}</p>}
        <div className="flex items-center gap-4 mt-6">
          <button onClick={save} disabled={saving || !skills || goals.length === 0} className="btn-primary px-6 py-3 disabled:opacity-50">
            <span>{saving ? "Saving…" : "Save goals"}</span>
          </button>
          <Link href="/dashboard" className="text-slate-400 hover:text-white text-sm">Skip for now</Link>
        </div>
      </main>
    </div>
  );
}
