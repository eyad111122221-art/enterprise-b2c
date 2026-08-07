import { useState, type FormEvent } from "react";
import { useAuth, type SignUpData } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { supabase } from "@/lib/supabase";
import type { AccountType, PreferredLanguage } from "@/lib/types";
import Button from "@/components/ui/Button";
import { Input, Field, Select } from "@/components/ui/Field";
import LanguageToggle from "@/components/ui/LanguageToggle";
import AuthBrandPanel, { AccountTypeCards } from "./AuthBrandPanel";
import { useCountry } from "@/context/CountryContext";
import { useEffect } from "react";
import {
  ShoppingBag,
  ArrowLeft,
  MailCheck,
  Mail,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Factory,
} from "lucide-react";

type Mode = "select" | "register" | "login" | "verify" | "forgot" | "reset";

export default function AuthScreen() {
  const {
    signUp,
    signIn,
    resetPassword,
    updatePassword,
    resendVerification,
    needsEmailConfirmation,
  } = useAuth();
  const { t, lang } = useLang();
  const { activeCountry, countries, governorates } = useLocationData();

  const [mode, setMode] = useState<Mode>("select");
  const [accountType, setAccountType] = useState<AccountType>("customer");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // form fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState<PreferredLanguage>(lang);
  const [companyName, setCompanyName] = useState("");
  const [companyType, setCompanyType] = useState("");
  const [businessLicense, setBusinessLicense] = useState("");
  const [taxId, setTaxId] = useState("");
  const [address, setAddress] = useState("");
  const [countryId, setCountryId] = useState("");
  const [governorateId, setGovernorateId] = useState("");
  const [cityId, setCityId] = useState("");
  const [website, setWebsite] = useState("");

  // If we landed via a reset link, detect the access token in the URL hash
  useEffect(() => {
    const hash = window.location.hash;
    if (hash.includes("type=recovery") && hash.includes("access_token")) {
      setMode("reset");
    }
  }, []);

  const go = (m: Mode) => {
    setError(null);
    setInfo(null);
    setMode(m);
  };

  const selectType = (type: AccountType) => {
    setAccountType(type);
    setPreferredLanguage(lang);
    setError(null);
    setInfo(null);
    setMode("register");
  };

  const validateRegister = (): string | null => {
    if (!email || !password || !fullName) return t("error.requiredFields");
    if (password.length < 8) return t("error.weakPassword");
    if (password !== confirmPassword) return t("error.passwordMismatch");
    if (accountType !== "customer") {
      if (!companyName) return t("error.requiredFields");
      if (accountType === "factory" && !businessLicense) return t("error.requiredFields");
    }
    return null;
  };

  const submitRegister = async (e: FormEvent) => {
    e.preventDefault();
    const v = validateRegister();
    if (v) {
      setError(v);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data: SignUpData = {
        email,
        password,
        fullName,
        phone: phone || undefined,
        accountType,
        preferredLanguage,
        companyName: companyName || undefined,
        companyType: companyType || undefined,
        businessLicense: businessLicense || undefined,
        taxId: taxId || undefined,
        address: address || undefined,
        countryId: countryId || undefined,
        governorateId: governorateId || undefined,
        cityId: cityId || undefined,
        website: website || undefined,
      };
      await signUp(data);
      // If email confirmation is on, we'll have needsEmailConfirmation=true
      if (needsEmailConfirmation) {
        go("verify");
      }
      // else: session is active, App will route based on profile
    } catch (err) {
      setError(err instanceof Error ? err.message : t("error.generic"));
    } finally {
      setLoading(false);
    }
  };

  const submitLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await signIn(email, password);
      // App handles routing on profile load
    } catch (err) {
      const msg = err instanceof Error ? err.message : t("error.generic");
      if (needsEmailConfirmation) {
        go("verify");
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const submitForgot = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await resetPassword(email);
      setInfo(t("auth.forgotSent"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("error.generic"));
    } finally {
      setLoading(false);
    }
  };

  const submitReset = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setError(t("error.weakPassword"));
      return;
    }
    if (password !== confirmPassword) {
      setError(t("error.passwordMismatch"));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await updatePassword(password);
      setInfo(t("auth.resetSuccess"));
      // Clean the hash so a refresh doesn't re-trigger reset mode
      window.location.hash = "";
      setTimeout(() => go("login"), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("error.generic"));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setLoading(true);
    setError(null);
    try {
      await resendVerification(email);
      setInfo(t("auth.verifyResent"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("error.generic"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      <AuthBrandPanel />

      {/* Right form panel */}
      <div className="flex-1 flex flex-col bg-secondary-50">
        {/* Mobile header + language toggle */}
        <div className="flex items-center justify-between p-4 lg:hidden">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5 text-white" />
            </div>
            <p className="font-display font-800 text-secondary-900">{t("brand.name")} {t("brand.suffix")}</p>
          </div>
          <LanguageToggle />
        </div>
        <div className="hidden lg:flex justify-end p-4">
          <LanguageToggle />
        </div>

        <div className="flex-1 flex items-center justify-center p-6 pt-0">
          <div className="w-full max-w-md">
            <div className="bg-white rounded-2xl shadow-card border border-secondary-100 p-7 animate-slide-up">
              {/* Back link when not on select/login */}
              {mode !== "select" && mode !== "reset" && (
                <button
                  onClick={() => go(mode === "login" ? "select" : mode === "register" ? "select" : "login")}
                  className="flex items-center gap-1.5 text-sm text-secondary-500 hover:text-secondary-800 mb-4 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
                  {t("common.back")}
                </button>
              )}

              {mode === "select" && (
                <SelectMode onPick={selectType} onLogin={() => go("login")} />
              )}

              {mode === "register" && (
                <RegisterMode
                  accountType={accountType}
                  onTypeChange={setAccountType}
                  // fields
                  email={email} setEmail={setEmail}
                  password={password} setPassword={setPassword}
                  confirmPassword={confirmPassword} setConfirmPassword={setConfirmPassword}
                  fullName={fullName} setFullName={setFullName}
                  phone={phone} setPhone={setPhone}
                  preferredLanguage={preferredLanguage} setPreferredLanguage={setPreferredLanguage}
                  companyName={companyName} setCompanyName={setCompanyName}
                  companyType={companyType} setCompanyType={setCompanyType}
                  businessLicense={businessLicense} setBusinessLicense={setBusinessLicense}
                  taxId={taxId} setTaxId={setTaxId}
                  address={address} setAddress={setAddress}
                  countryId={countryId} setCountryId={(v) => { setCountryId(v); setGovernorateId(""); setCityId(""); }}
                  governorateId={governorateId} setGovernorateId={(v) => { setGovernorateId(v); setCityId(""); }}
                  cityId={cityId} setCityId={setCityId}
                  website={website} setWebsite={setWebsite}
                  // data
                  countries={countries}
                  governorates={governorates}
                  // handlers
                  onSubmit={submitRegister}
                  loading={loading}
                  error={error}
                  onHaveAccount={() => go("login")}
                />
              )}

              {mode === "login" && (
                <LoginMode
                  email={email} setEmail={setEmail}
                  password={password} setPassword={setPassword}
                  onSubmit={submitLogin}
                  loading={loading}
                  error={error}
                  onForgot={() => go("forgot")}
                  onSignup={() => go("select")}
                />
              )}

              {mode === "verify" && (
                <VerifyMode
                  email={email}
                  onResend={handleResend}
                  loading={loading}
                  error={error}
                  info={info}
                  onBack={() => go("login")}
                />
              )}

              {mode === "forgot" && (
                <ForgotMode
                  email={email} setEmail={setEmail}
                  onSubmit={submitForgot}
                  loading={loading}
                  error={error}
                  info={info}
                  onBack={() => go("login")}
                />
              )}

              {mode === "reset" && (
                <ResetMode
                  password={password} setPassword={setPassword}
                  confirmPassword={confirmPassword} setConfirmPassword={setConfirmPassword}
                  onSubmit={submitReset}
                  loading={loading}
                  error={error}
                  info={info}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- sub-components ---------- */

function SelectMode({ onPick, onLogin }: { onPick: (t: AccountType) => void; onLogin: () => void }) {
  const { t } = useLang();
  return (
    <div>
      <h2 className="font-display text-2xl font-700 text-secondary-900">{t("auth.chooseAccount")}</h2>
      <p className="text-sm text-secondary-500 mt-1 mb-6">{t("auth.chooseAccountSub")}</p>
      <AccountTypeCards onSelect={onPick} />
      <div className="mt-6 text-center text-sm text-secondary-500">
        {t("auth.haveAccount")}{" "}
        <button onClick={onLogin} className="font-600 text-primary-600 hover:text-primary-700">
          {t("auth.signin")}
        </button>
      </div>
    </div>
  );
}

function RegisterMode(props: {
  accountType: AccountType;
  onTypeChange: (t: AccountType) => void;
  email: string; setEmail: (v: string) => void;
  password: string; setPassword: (v: string) => void;
  confirmPassword: string; setConfirmPassword: (v: string) => void;
  fullName: string; setFullName: (v: string) => void;
  phone: string; setPhone: (v: string) => void;
  preferredLanguage: PreferredLanguage; setPreferredLanguage: (l: PreferredLanguage) => void;
  companyName: string; setCompanyName: (v: string) => void;
  companyType: string; setCompanyType: (v: string) => void;
  businessLicense: string; setBusinessLicense: (v: string) => void;
  taxId: string; setTaxId: (v: string) => void;
  address: string; setAddress: (v: string) => void;
  countryId: string; setCountryId: (v: string) => void;
  governorateId: string; setGovernorateId: (v: string) => void;
  cityId: string; setCityId: (v: string) => void;
  website: string; setWebsite: (v: string) => void;
  countries: { id: string; name: string; code: string }[];
  governorates: { id: string; name: string }[];
  onSubmit: (e: FormEvent) => void;
  loading: boolean;
  error: string | null;
  onHaveAccount: () => void;
}) {
  const { t } = useLang();
  const isBusiness = props.accountType !== "customer";
  const isFactory = props.accountType === "factory";
  const registerTitleKey: Record<AccountType, string> = {
    customer: "auth.registerCustomer",
    merchant: "auth.registerMerchant",
    factory: "auth.registerFactory",
    dropshipper: "auth.registerDropshipper",
    admin: "auth.register",
  };

  return (
    <div>
      <h2 className="font-display text-2xl font-700 text-secondary-900">{t(registerTitleKey[props.accountType])}</h2>
      <p className="text-sm text-secondary-500 mt-1 mb-5">{t("auth.registerSub")}</p>

      {/* Account type quick switch */}
      <div className="flex flex-wrap gap-1.5 mb-5">
        {(["customer", "merchant", "factory", "dropshipper"] as AccountType[]).map((at) => (
          <button
            key={at}
            type="button"
            onClick={() => props.onTypeChange(at)}
            className={`px-2.5 py-1 rounded-full text-xs font-600 capitalize transition-colors ${
              props.accountType === at
                ? "bg-primary-600 text-white"
                : "bg-secondary-100 text-secondary-600 hover:bg-secondary-200"
            }`}
          >
            {t(`auth.type.${at}`)}
          </button>
        ))}
      </div>

      {isFactory && (
        <div className="flex items-start gap-2.5 mb-4 p-3 rounded-lg bg-accent-50 border border-accent-200">
          <Factory className="w-4 h-4 text-accent-600 shrink-0 mt-0.5" />
          <p className="text-xs text-accent-800 leading-relaxed">{t("auth.factoryNote")}</p>
        </div>
      )}

      <form onSubmit={props.onSubmit} className="space-y-4">
        <Field label={t("common.fullName")} required>
          <Input value={props.fullName} onChange={(e) => props.setFullName(e.target.value)} required autoComplete="name" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("common.email")} required>
            <Input type="email" value={props.email} onChange={(e) => props.setEmail(e.target.value)} required autoComplete="email" />
          </Field>
          <Field label={t("common.phone")}>
            <Input value={props.phone} onChange={(e) => props.setPhone(e.target.value)} autoComplete="tel" />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("common.password")} required>
            <Input type="password" value={props.password} onChange={(e) => props.setPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
          </Field>
          <Field label={t("common.confirmPassword")} required>
            <Input type="password" value={props.confirmPassword} onChange={(e) => props.setConfirmPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
          </Field>
        </div>

        {isBusiness && (
          <>
            <div className="pt-2 border-t border-secondary-100" />
            <Field label={t("auth.companyName")} required>
              <Input value={props.companyName} onChange={(e) => props.setCompanyName(e.target.value)} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("auth.companyType")}>
                <Input value={props.companyType} onChange={(e) => props.setCompanyType(e.target.value)} placeholder="manufacturer" />
              </Field>
              <Field label={t("auth.businessLicense")} required={isFactory}>
                <Input value={props.businessLicense} onChange={(e) => props.setBusinessLicense(e.target.value)} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("auth.taxId")}>
                <Input value={props.taxId} onChange={(e) => props.setTaxId(e.target.value)} />
              </Field>
              <Field label={t("auth.website")}>
                <Input value={props.website} onChange={(e) => props.setWebsite(e.target.value)} placeholder="https://" />
              </Field>
            </div>
            <Field label={t("auth.address")}>
              <Input value={props.address} onChange={(e) => props.setAddress(e.target.value)} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("auth.country")}>
                <Select
                  value={props.countryId}
                  onChange={(e) => props.setCountryId(e.target.value)}
                  placeholder={t("common.all")}
                  options={props.countries.map((c) => ({ value: c.id, label: `${c.code} — ${c.name}` }))}
                />
              </Field>
              <Field label={t("auth.governorate")}>
                <Select
                  value={props.governorateId}
                  onChange={(e) => props.setGovernorateId(e.target.value)}
                  placeholder={t("common.all")}
                  options={props.governorates.map((g) => ({ value: g.id, label: g.name }))}
                />
              </Field>
            </div>
          </>
        )}

        <Field label={t("auth.preferredLanguage")}>
          <div className="flex gap-2">
            <LangPill active={props.preferredLanguage === "en"} onClick={() => props.setPreferredLanguage("en")}>{t("auth.english")}</LangPill>
            <LangPill active={props.preferredLanguage === "ar"} onClick={() => props.setPreferredLanguage("ar")}>{t("auth.arabic")}</LangPill>
          </div>
        </Field>

        {props.error && <ErrorBox message={props.error} />}

        <Button type="submit" size="lg" loading={props.loading} className="w-full">
          {t("auth.createAccount")}
        </Button>
      </form>

      <div className="mt-5 text-center text-sm text-secondary-500">
        {t("auth.haveAccount")}{" "}
        <button onClick={props.onHaveAccount} className="font-600 text-primary-600 hover:text-primary-700">
          {t("auth.signin")}
        </button>
      </div>
    </div>
  );
}

function LoginMode(props: {
  email: string; setEmail: (v: string) => void;
  password: string; setPassword: (v: string) => void;
  onSubmit: (e: FormEvent) => void;
  loading: boolean;
  error: string | null;
  onForgot: () => void;
  onSignup: () => void;
}) {
  const { t } = useLang();
  return (
    <div>
      <h2 className="font-display text-2xl font-700 text-secondary-900">{t("auth.login")}</h2>
      <p className="text-sm text-secondary-500 mt-1 mb-6">{t("auth.loginSub")}</p>
      <form onSubmit={props.onSubmit} className="space-y-4">
        <Field label={t("common.email")} required>
          <Input type="email" value={props.email} onChange={(e) => props.setEmail(e.target.value)} required autoComplete="email" />
        </Field>
        <Field label={t("common.password")} required>
          <Input type="password" value={props.password} onChange={(e) => props.setPassword(e.target.value)} required autoComplete="current-password" />
        </Field>
        <div className="flex justify-end">
          <button type="button" onClick={props.onForgot} className="text-xs font-600 text-primary-600 hover:text-primary-700">
            {t("auth.forgotPassword")}
          </button>
        </div>
        {props.error && <ErrorBox message={props.error} />}
        <Button type="submit" size="lg" loading={props.loading} className="w-full">
          {t("auth.loginButton")}
        </Button>
      </form>
      <div className="mt-5 text-center text-sm text-secondary-500">
        {t("auth.noAccount")}{" "}
        <button onClick={props.onSignup} className="font-600 text-primary-600 hover:text-primary-700">
          {t("auth.signup")}
        </button>
      </div>
    </div>
  );
}

function VerifyMode(props: {
  email: string;
  onResend: () => void;
  loading: boolean;
  error: string | null;
  info: string | null;
  onBack: () => void;
}) {
  const { t } = useLang();
  return (
    <div className="text-center">
      <div className="w-14 h-14 rounded-2xl bg-primary-50 text-primary-600 flex items-center justify-center mx-auto mb-4">
        <MailCheck className="w-7 h-7" />
      </div>
      <h2 className="font-display text-xl font-700 text-secondary-900">{t("auth.verifyEmail")}</h2>
      <p className="text-sm text-secondary-500 mt-2 mb-5 leading-relaxed">{t("auth.verifySent")}</p>
      {props.info && <InfoBox message={props.info} />}
      {props.error && <ErrorBox message={props.error} />}
      <Button variant="secondary" size="md" onClick={props.onResend} loading={props.loading} className="w-full">
        <Mail className="w-4 h-4" /> {t("auth.verifyResend")}
      </Button>
      <button onClick={props.onBack} className="mt-4 text-sm text-secondary-500 hover:text-secondary-800">
        {t("auth.verifyBackToLogin")}
      </button>
    </div>
  );
}

function ForgotMode(props: {
  email: string; setEmail: (v: string) => void;
  onSubmit: (e: FormEvent) => void;
  loading: boolean;
  error: string | null;
  info: string | null;
  onBack: () => void;
}) {
  const { t } = useLang();
  return (
    <div>
      <h2 className="font-display text-xl font-700 text-secondary-900">{t("auth.forgotTitle")}</h2>
      <p className="text-sm text-secondary-500 mt-1 mb-5">{t("auth.forgotSub")}</p>
      {props.info ? (
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-success-50 border border-success-200">
          <CheckCircle2 className="w-5 h-5 text-success-600 shrink-0 mt-0.5" />
          <p className="text-sm text-success-800">{props.info}</p>
        </div>
      ) : (
        <form onSubmit={props.onSubmit} className="space-y-4">
          <Field label={t("common.email")} required>
            <Input type="email" value={props.email} onChange={(e) => props.setEmail(e.target.value)} required autoComplete="email" />
          </Field>
          {props.error && <ErrorBox message={props.error} />}
          <Button type="submit" size="lg" loading={props.loading} className="w-full">
            {t("auth.forgotSend")}
          </Button>
        </form>
      )}
      <button onClick={props.onBack} className="mt-4 text-sm text-secondary-500 hover:text-secondary-800 flex items-center gap-1.5">
        <ArrowLeft className="w-4 h-4 rtl:rotate-180" /> {t("auth.verifyBackToLogin")}
      </button>
    </div>
  );
}

function ResetMode(props: {
  password: string; setPassword: (v: string) => void;
  confirmPassword: string; setConfirmPassword: (v: string) => void;
  onSubmit: (e: FormEvent) => void;
  loading: boolean;
  error: string | null;
  info: string | null;
}) {
  const { t } = useLang();
  return (
    <div>
      <div className="w-12 h-12 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center mb-4">
        <KeyRound className="w-6 h-6" />
      </div>
      <h2 className="font-display text-xl font-700 text-secondary-900">{t("auth.resetTitle")}</h2>
      <p className="text-sm text-secondary-500 mt-1 mb-5">{t("auth.resetSub")}</p>
      {props.info ? (
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-success-50 border border-success-200">
          <CheckCircle2 className="w-5 h-5 text-success-600 shrink-0 mt-0.5" />
          <p className="text-sm text-success-800">{props.info}</p>
        </div>
      ) : (
        <form onSubmit={props.onSubmit} className="space-y-4">
          <Field label={t("common.password")} required>
            <Input type="password" value={props.password} onChange={(e) => props.setPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
          </Field>
          <Field label={t("common.confirmPassword")} required>
            <Input type="password" value={props.confirmPassword} onChange={(e) => props.setConfirmPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
          </Field>
          {props.error && <ErrorBox message={props.error} />}
          <Button type="submit" size="lg" loading={props.loading} className="w-full">
            {t("auth.resetButton")}
          </Button>
        </form>
      )}
    </div>
  );
}

/* ---------- small helpers ---------- */

function LangPill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex-1 h-10 rounded-lg text-sm font-600 transition-colors ${
        active ? "bg-primary-600 text-white" : "bg-secondary-100 text-secondary-600 hover:bg-secondary-200"
      }`}
    >
      {children}
    </button>
  );
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 text-sm text-error-700 bg-error-50 border border-error-200 rounded-lg px-3 py-2">
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
      <span>{message}</span>
    </div>
  );
}

function InfoBox({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 text-sm text-primary-700 bg-primary-50 border border-primary-200 rounded-lg px-3 py-2 mb-4">
      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
      <span>{message}</span>
    </div>
  );
}

/* ---------- location data hook for register form ---------- */

function useLocationData() {
  const { activeCountry, countries } = useCountry();
  const [governorates, setGovernorates] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    if (!activeCountry) {
      setGovernorates([]);
      return;
    }
    supabase
      .from("governorates")
      .select("id, name")
      .eq("country_id", activeCountry.id)
      .eq("is_active", true)
      .order("name")
      .then(({ data }) => setGovernorates((data as { id: string; name: string }[]) ?? []));
  }, [activeCountry]);
  return {
    activeCountry,
    countries: countries.map((c) => ({ id: c.id, name: c.name, code: c.code })),
    governorates,
  };
}
