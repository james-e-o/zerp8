"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import supabase from "@/config/supabaseClient";

const AuthContext = createContext(null);

// The signed-in user's own row from public.users (RLS returns only that row)
async function loadProfile(userId) {
  const { data, error } = await supabase
    .from("users")
    .select("username, first_name, last_name, avatar, profile_completed")
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    console.error("Could not load the user profile.", error);
    return null;
  }
  return data;
}

function mapUser(authUser, profile) {
  if (!authUser) return null;

  const username = profile?.username || "";
  const fullName = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ");

  return {
    id: authUser.id,
    email: authUser.email || "",
    username,
    avatar: profile?.avatar || "",
    profileCompleted: profile?.profile_completed ?? null,
    name: fullName || username || authUser.email?.split("@")[0] || "User",
  };
}

export function AuthProvider({ children }) {
  const router = useRouter();
  const [authUser, setAuthUser] = useState(null);
  const [profile, setProfile] = useState({ userId: null, data: null });
  const [sessionLoading, setSessionLoading] = useState(true);

  // 1. Restore the saved session, then listen for later changes
  useEffect(() => {
    let active = true;

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      // Only store the user here. Other Supabase calls inside this callback can deadlock the
      // auth client, so the profile is loaded by the effect below.
      setAuthUser(session?.user ?? null);
      setSessionLoading(false);
    });

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        console.error("Could not restore the Supabase session.", error);
        setAuthUser(null);
      } else {
        setAuthUser(data.session?.user ?? null);
      }
      setSessionLoading(false);
    }).catch((error) => {
      if (!active) return;
      console.error("Could not restore the Supabase session.", error);
      setAuthUser(null);
      setSessionLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // 2. Load the users row whenever a different person is signed in
  const authUserId = authUser?.id;
  useEffect(() => {
    if (!authUserId) return;
    let cancelled = false;

    loadProfile(authUserId).then((data) => {
      if (!cancelled) setProfile({ userId: authUserId, data });
    });

    return () => {
      cancelled = true;
    };
  }, [authUserId]);

  const refreshProfile = useCallback(async () => {
    if (!authUserId) return;
    const data = await loadProfile(authUserId);
    setProfile({ userId: authUserId, data });
  }, [authUserId]);

  // Stay "loading" until the profile has arrived, so nothing flashes an email-derived name
  const profileLoading = Boolean(authUser) && profile.userId !== authUser.id;
  const loading = sessionLoading || profileLoading;

  const user = useMemo(
    () => mapUser(authUser, profile.userId === authUser?.id ? profile.data : null),
    [authUser, profile]
  );

  const login = useCallback(async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw error;
    setAuthUser(data.user);
    return data;
  }, []);

  const signup = useCallback(async ({ username, email, password }) => {
    const normalizedEmail = email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/accounts/login?confirmed=${encodeURIComponent(normalizedEmail)}`,
        // One-time hint read by the database trigger. After signup the source of truth is
        // public.users.username.
        data: { username },
      },
    });
    if (error) throw error;
    if (data.session) setAuthUser(data.user);
    return data;
  }, []);

  const requestPasswordReset = useCallback(async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/accounts/reset-password`,
    });
    if (error) throw error;
  }, []);

  const updatePassword = useCallback(async (password) => {
    const { data, error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    setAuthUser(data.user);
    return data;
  }, []);

  // One logout for the whole app: sidebars, the user menu and the reset page all call this
  const logout = useCallback(async ({ redirectTo = "/accounts/login" } = {}) => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setAuthUser(null);
    router.replace(redirectTo);
    router.refresh(); // drop cached server data from the signed-in session
  }, [router]);

  const value = useMemo(() => ({
    user,
    loading,
    login,
    signup,
    logout,
    requestPasswordReset,
    updatePassword,
    refreshProfile,
  }), [user, loading, login, signup, logout, requestPasswordReset, updatePassword, refreshProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}