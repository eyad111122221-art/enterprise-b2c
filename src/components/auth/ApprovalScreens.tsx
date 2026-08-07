import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import Button from "@/components/ui/Button";
import { Clock, XCircle, Factory, LogOut } from "lucide-react";

export function PendingApprovalScreen() {
  const { profile, signOut } = useAuth();
  const { t } = useLang();
  return (
    <div className="min-h-screen flex items-center justify-center bg-secondary-50 p-6">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-card border border-secondary-100 p-8 text-center animate-slide-up">
        <div className="w-16 h-16 rounded-2xl bg-accent-50 text-accent-600 flex items-center justify-center mx-auto mb-5">
          <Clock className="w-8 h-8" />
        </div>
        <h1 className="font-display text-xl font-700 text-secondary-900">{t("auth.pendingTitle")}</h1>
        <p className="text-sm text-secondary-500 mt-2.5 leading-relaxed">{t("auth.pendingBody")}</p>
        {profile?.company_name && (
          <div className="mt-5 p-3 rounded-lg bg-secondary-50 flex items-center gap-3">
            <Factory className="w-5 h-5 text-secondary-400" />
            <div className="text-left">
              <p className="text-sm font-600 text-secondary-700">{profile.company_name}</p>
              <p className="text-xs text-secondary-400">{profile.email}</p>
            </div>
          </div>
        )}
        <Button variant="outline" className="w-full mt-6" onClick={() => signOut()}>
          <LogOut className="w-4 h-4" /> {t("auth.signout")}
        </Button>
      </div>
    </div>
  );
}

export function RejectedApprovalScreen() {
  const { profile, signOut } = useAuth();
  const { t } = useLang();
  return (
    <div className="min-h-screen flex items-center justify-center bg-secondary-50 p-6">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-card border border-secondary-100 p-8 animate-slide-up">
        <div className="w-16 h-16 rounded-2xl bg-error-50 text-error-600 flex items-center justify-center mx-auto mb-5">
          <XCircle className="w-8 h-8" />
        </div>
        <h1 className="font-display text-xl font-700 text-secondary-900 text-center">{t("auth.rejectedTitle")}</h1>
        <p className="text-sm text-secondary-500 mt-2.5 leading-relaxed text-center">{t("auth.rejectedBody")}</p>
        {profile?.rejection_reason && (
          <div className="mt-5 p-4 rounded-lg bg-error-50 border border-error-200">
            <p className="text-xs font-600 text-error-700 uppercase tracking-wide mb-1">{t("auth.rejectionReason")}</p>
            <p className="text-sm text-error-800">{profile.rejection_reason}</p>
          </div>
        )}
        <Button variant="outline" className="w-full mt-6" onClick={() => signOut()}>
          <LogOut className="w-4 h-4" /> {t("auth.signout")}
        </Button>
      </div>
    </div>
  );
}
