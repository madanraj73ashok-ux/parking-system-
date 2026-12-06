import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Profile } from '../types/parksmart';
import { isValidBikeNumber, normalizeBikeNumber } from '../lib/rules';
import { loadMockDb, saveMockDb } from '../lib/mockDb';
import { USE_MOCK_MODE, studentIdToAuthEmail, supabase } from '../lib/supabase';

const SESSION_KEY = 'parksmart_mock_session_user_id';

interface RegisterStudentInput {
  studentId: string;
  fullName: string;
  department: string;
  bikeNumber: string;
  password: string;
}

interface AuthContextValue {
  user: Profile | null;
  loading: boolean;
  isMockMode: boolean;
  signIn: (studentId: string, password: string) => Promise<Profile>;
  registerStudent: (input: RegisterStudentInput) => Promise<Profile>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadCurrentUser = async () => {
    if (USE_MOCK_MODE || !supabase) {
      const savedId = window.localStorage.getItem(SESSION_KEY);
      if (savedId) {
        const db = loadMockDb();
        const found = db.accounts.find((a) => a.profile.id === savedId);
        setUser(found ? { ...found.profile } : null);
      } else {
        setUser(null);
      }
      setLoading(false);
      return;
    }

    const { data: sessionData } = await supabase.auth.getSession();
    const uid = sessionData.session?.user?.id;
    if (!uid) {
      setUser(null);
      setLoading(false);
      return;
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .single();
    setUser((profile as Profile) ?? null);
    setLoading(false);
  };

  useEffect(() => {
    void loadCurrentUser();

    if (!USE_MOCK_MODE && supabase) {
      const { data: sub } = supabase.auth.onAuthStateChange(() => {
        void loadCurrentUser();
      });
      return () => sub.subscription.unsubscribe();
    }
    return undefined;
  }, []);

  const signIn = async (studentId: string, password: string): Promise<Profile> => {
    const cleanId = studentId.trim().toUpperCase();
    if (!cleanId || !password.trim()) {
      throw new Error('Enter both your Student/Staff ID and password.');
    }

    if (USE_MOCK_MODE || !supabase) {
      const db = loadMockDb();
      const account = db.accounts.find(
        (a) => a.profile.student_id.toUpperCase() === cleanId && a.password === password,
      );
      if (!account) {
        throw new Error('Invalid ID or password. Check your credentials and try again.');
      }
      window.localStorage.setItem(SESSION_KEY, account.profile.id);
      const profileCopy = { ...account.profile };
      setUser(profileCopy);
      return profileCopy;
    }

    const email = studentIdToAuthEmail(cleanId);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      throw new Error(error?.message || 'Invalid credentials.');
    }
    const { data: profile, error: profErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .single();
    if (profErr || !profile) {
      throw new Error('Account profile not found.');
    }
    const typed = profile as Profile;
    setUser(typed);
    return typed;
  };

  const registerStudent = async (input: RegisterStudentInput): Promise<Profile> => {
    const cleanId = input.studentId.trim().toUpperCase();
    const cleanName = input.fullName.trim();
    const cleanDept = input.department.trim() || 'General';
    const cleanBike = normalizeBikeNumber(input.bikeNumber);

    if (cleanId.length < 4) {
      throw new Error('Student ID must be at least 4 characters (e.g. STU-2026-009).');
    }
    if (cleanName.length < 2) {
      throw new Error('Enter your full name.');
    }
    if (!isValidBikeNumber(cleanBike)) {
      throw new Error('Enter a valid bike registration number (e.g. TN-09-BK-1042).');
    }
    if (input.password.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }

    if (USE_MOCK_MODE || !supabase) {
      const db = loadMockDb();
      if (db.accounts.some((a) => a.profile.student_id.toUpperCase() === cleanId)) {
        throw new Error(`Student ID ${cleanId} is already registered.`);
      }
      const newProfile: Profile = {
        id: `stu-${Date.now()}`,
        student_id: cleanId,
        full_name: cleanName,
        role: 'student',
        bike_number: cleanBike,
        department: cleanDept,
        created_at: new Date().toISOString(),
      };
      db.accounts.push({ profile: newProfile, password: input.password });
      saveMockDb(db);
      window.localStorage.setItem(SESSION_KEY, newProfile.id);
      setUser(newProfile);
      return newProfile;
    }

    const email = studentIdToAuthEmail(cleanId);
    const { data, error } = await supabase.auth.signUp({ email, password: input.password });
    if (error || !data.user) {
      throw new Error(error?.message || 'Could not create account.');
    }
    const { data: profile, error: profErr } = await supabase
      .from('profiles')
      .insert({
        id: data.user.id,
        student_id: cleanId,
        full_name: cleanName,
        role: 'student',
        bike_number: cleanBike,
        department: cleanDept,
      })
      .select()
      .single();
    if (profErr || !profile) {
      throw new Error(profErr?.message || 'Could not create student profile.');
    }
    const typed = profile as Profile;
    setUser(typed);
    return typed;
  };

  const signOut = async () => {
    if (USE_MOCK_MODE || !supabase) {
      window.localStorage.removeItem(SESSION_KEY);
      setUser(null);
      return;
    }
    await supabase.auth.signOut();
    setUser(null);
  };

  const refreshProfile = async () => {
    await loadCurrentUser();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isMockMode: USE_MOCK_MODE,
        signIn,
        registerStudent,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
