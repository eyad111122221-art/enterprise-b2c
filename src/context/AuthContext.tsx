import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import type { Profile, AccountType, PreferredLanguage, FactoryEmployee, MerchantEmployee, DropshipperEmployee } from "@/lib/types";

export interface SignUpData {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  accountType: AccountType;
  preferredLanguage: PreferredLanguage;
  companyName?: string;
  companyType?: string;
  businessLicense?: string;
  taxId?: string;
  address?: string;
  cityId?: string;
  governorateId?: string;
  countryId?: string;
  website?: string;
}

interface AuthContextValue {
  session: Session | null;
  profile: Profile | null;
  factoryEmployee: FactoryEmployee | null;
  merchantEmployee: MerchantEmployee | null;
  dropshipperEmployee: DropshipperEmployee | null;
  loading: boolean;
  error: string | null;
  needsEmailConfirmation: boolean;
  signUp: (data: SignUpData) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [factoryEmployee, setFactoryEmployee] = useState<FactoryEmployee | null>(null);
  const [merchantEmployee, setMerchantEmployee] = useState<MerchantEmployee | null>(null);
  const [dropshipperEmployee, setDropshipperEmployee] = useState<DropshipperEmployee | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [needsEmailConfirmation, setNeedsEmailConfirmation] = useState(false);

  async function loadProfile(uid: string) {
    const { data, error } = await supabase
      .from("profiles")
      .select("*, city:cities(*), governorate:governorates(*), country:countries(*)")
      .eq("id", uid)
      .maybeSingle();
    if (error) {
      setError(error.message);
      setProfile(null);
      return;
    }
    setProfile((data as Profile) ?? null);
    setError(null);

    // Load factory_employee record if this user is employed by a factory
    const { data: empData } = await supabase
      .from("factory_employees")
      .select("*")
      .eq("employee_id", uid)
      .eq("is_active", true)
      .maybeSingle();
    setFactoryEmployee((empData as FactoryEmployee) ?? null);

    // Load merchant_employee record if this user is employed by a merchant
    const { data: mEmpData } = await supabase
      .from("merchant_employees")
      .select("*")
      .eq("employee_id", uid)
      .eq("is_active", true)
      .maybeSingle();
    setMerchantEmployee((mEmpData as MerchantEmployee) ?? null);

    // Load dropshipper_employee record if this user is employed by a dropshipper
    const { data: dEmpData } = await supabase
      .from("dropshipper_employees")
      .select("*")
      .eq("employee_id", uid)
      .eq("is_active", true)
      .maybeSingle();
    setDropshipperEmployee((dEmpData as DropshipperEmployee) ?? null);
  }

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      if (data.session?.user) {
        loadProfile(data.session.user.id).finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, sess) => {
      setSession(sess);
      if (sess?.user) {
        (async () => {
          await loadProfile(sess.user.id);
          if (event === "SIGNED_IN") setLoading(false);
        })();
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signUp = async (d: SignUpData) => {
    setError(null);
    setNeedsEmailConfirmation(false);
    const { data, error } = await supabase.auth.signUp({
      email: d.email,
      password: d.password,
      options: {
        data: {
          full_name: d.fullName,
          phone: d.phone ?? "",
          account_type: d.accountType,
          preferred_language: d.preferredLanguage,
          company_name: d.companyName ?? "",
          company_type: d.companyType ?? "",
          business_license: d.businessLicense ?? "",
          tax_id: d.taxId ?? "",
          address: d.address ?? "",
          city_id: d.cityId ?? "",
          governorate_id: d.governorateId ?? "",
          country_id: d.countryId ?? "",
          website: d.website ?? "",
        },
      },
    });
    if (error) {
      setError(error.message);
      throw error;
    }
    // If email confirmation is on, the user won't have a session yet.
    if (data.user && !data.session) {
      setNeedsEmailConfirmation(true);
    }
    if (data.session?.user) {
      await loadProfile(data.session.user.id);
    }
  };

  const signIn = async (email: string, password: string) => {
    setError(null);
    setNeedsEmailConfirmation(false);
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      // Detect unconfirmed-email error and surface a friendlier signal
      if (/not confirmed|email_not_confirmed|unverified/i.test(error.message)) {
        setNeedsEmailConfirmation(true);
      }
      setError(error.message);
      throw error;
    }
    if (data.user) {
      await loadProfile(data.user.id);
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setFactoryEmployee(null);
    setMerchantEmployee(null);
    setDropshipperEmployee(null);
    setSession(null);
  };

  const refreshProfile = async () => {
    if (session?.user) await loadProfile(session.user.id);
  };

  const resetPassword = async (email: string) => {
    setError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/#/reset`,
    });
    if (error) {
      setError(error.message);
      throw error;
    }
  };

  const updatePassword = async (newPassword: string) => {
    setError(null);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      setError(error.message);
      throw error;
    }
  };

  const resendVerification = async (email: string) => {
    setError(null);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
    });
    if (error) {
      setError(error.message);
      throw error;
    }
  };

  const value = useMemo(
    () => ({
      session,
      profile,
      factoryEmployee,
      merchantEmployee,
      dropshipperEmployee,
      loading,
      error,
      needsEmailConfirmation,
      signUp,
      signIn,
      signOut,
      refreshProfile,
      resetPassword,
      updatePassword,
      resendVerification,
    }),
    [session, profile, factoryEmployee, merchantEmployee, dropshipperEmployee, loading, error, needsEmailConfirmation]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
