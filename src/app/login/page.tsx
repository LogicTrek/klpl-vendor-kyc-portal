"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Lock, ArrowRight } from "lucide-react";
import { KlplHeader } from "@/components/KlplHeader";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";

export type ReviewerRole = "credit_approver" | "finance_admin" | "viewer";

const DEMO_REVIEWERS: Array<{
  email: string;
  name: string;
  designation: string;
  role: ReviewerRole;
  description: string;
}> = [
  {
    email: "sanjay.deshmukh@kangaroologistics.co.in",
    name: "Sanjay Deshmukh",
    designation: "VP - Finance & Risk",
    role: "credit_approver",
    description: "Can approve/reject credit limits, set credit period, and sign off.",
  },
  {
    email: "ananya.rao@kangaroologistics.co.in",
    name: "Ananya Rao",
    designation: "Head of Vendor Governance",
    role: "finance_admin",
    description: "Full administrative access to KYC, credit approvals, and audit logs.",
  },
  {
    email: "rohit.mehta@kangaroologistics.co.in",
    name: "Rohit Mehta",
    designation: "Sales Account Manager",
    role: "viewer",
    description: "Read-only access to inspect dossiers and track credit status.",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const supabaseReady = isSupabaseConfigured();

  const handleSupabaseLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setError("Supabase is not configured. Use a Demo Reviewer profile below.");
      setLoading(false);
      return;
    }

    const { error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (authError) {
      setError(authError.message);
      setLoading(false);
      return;
    }
    router.push("/admin");
  };

  const handleDemoLogin = (reviewer: (typeof DEMO_REVIEWERS)[number]) => {
    sessionStorage.setItem("klpl_reviewer_session", JSON.stringify(reviewer));
    router.push("/admin");
  };

  return (
    <div className="min-h-screen flex flex-col bg-transparent">
      <KlplHeader />

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
        <div className="rounded-xl border border-[#E4E7EC] bg-white p-6 sm:p-8 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1D4ED8] text-white">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-[#0F172A]">
                KLPL Credit Desk Login
              </h1>
              <p className="text-xs text-[#475569]">
                Authorized Kangaroo Logistics reviewers only
              </p>
            </div>
          </div>

          <form onSubmit={handleSupabaseLogin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Corporate Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@kangaroologistics.co.in"
                className="mt-1 w-full rounded-md border border-[#E4E7EC] px-3 py-2 text-sm text-[#0F172A]"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="mt-1 w-full rounded-md border border-[#E4E7EC] px-3 py-2 text-sm text-[#0F172A]"
              />
            </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#1D4ED8] px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 transition-colors"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              {loading ? "Signing in..." : "Sign In with Supabase Auth"}
            </button>
          </form>

          {/* Demo Role Switcher for Client Demos when Supabase Auth isn't seeded */}
          <div className="mt-6 border-t border-[#E4E7EC] pt-5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                Demo Reviewer Profiles
              </p>
              <span className="font-mono text-[10px] text-[#475569]">
                {supabaseReady ? "SUPABASE CONNECTED" : "DEMO SANDBOX"}
              </span>
            </div>
            <div className="mt-3 space-y-2">
              {DEMO_REVIEWERS.map((rev) => (
                <button
                  key={rev.email}
                  type="button"
                  onClick={() => handleDemoLogin(rev)}
                  className="flex w-full items-center justify-between rounded-lg border border-[#E4E7EC] bg-[#F7F8FA] p-3 text-left hover:border-[#1D4ED8] hover:bg-[#EFF6FF]/40 transition-colors"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#0F172A]">
                        {rev.name}
                      </span>
                      <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#1D4ED8] border border-[#E4E7EC]">
                        {rev.role}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#475569]">
                      {rev.description}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#475569]" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
