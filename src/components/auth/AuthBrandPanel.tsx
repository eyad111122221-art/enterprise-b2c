import {
  ShoppingBag,
  User,
  Store,
  Factory,
  PackageOpen,
  ShieldCheck,
  Sparkles,
  Globe2,
} from "lucide-react";
import { useLang } from "@/context/LanguageContext";
import type { AccountType } from "@/lib/types";

interface Props {
  onSelect: (type: AccountType) => void;
}

const TYPES: { key: AccountType; icon: React.ComponentType<{ className?: string }>; titleKey: string; descKey: string; tone: string }[] = [
  { key: "customer", icon: User, titleKey: "auth.type.customer", descKey: "auth.type.customerDesc", tone: "from-primary-500 to-primary-700" },
  { key: "merchant", icon: Store, titleKey: "auth.type.merchant", descKey: "auth.type.merchantDesc", tone: "from-accent-500 to-accent-700" },
  { key: "factory", icon: Factory, titleKey: "auth.type.factory", descKey: "auth.type.factoryDesc", tone: "from-secondary-700 to-secondary-900" },
  { key: "dropshipper", icon: PackageOpen, titleKey: "auth.type.dropshipper", descKey: "auth.type.dropshipperDesc", tone: "from-primary-600 to-accent-600" },
];

export default function AuthBrandPanel() {
  const { t } = useLang();
  return (
    <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-secondary-950">
      <div className="absolute inset-0 bg-gradient-to-br from-primary-900 via-secondary-950 to-secondary-900" />
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "radial-gradient(circle at 20% 30%, rgba(19,168,158,0.4) 0%, transparent 50%), radial-gradient(circle at 80% 70%, rgba(245,158,11,0.25) 0%, transparent 50%)",
        }}
      />
      <div className="relative z-10 flex flex-col justify-between p-12 text-white">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center shadow-lg">
            <ShoppingBag className="w-6 h-6 text-white" />
          </div>
          <div>
            <p className="font-display text-xl font-800 tracking-tight">{t("brand.name")}</p>
            <p className="text-xs text-primary-300 font-500">{t("brand.suffix")} · Enterprise Marketplace</p>
          </div>
        </div>
        <div className="space-y-8 max-w-md">
          <h1 className="font-display text-4xl font-800 leading-tight">
            {t("auth.chooseAccount")}
          </h1>
          <p className="text-secondary-300 text-lg leading-relaxed">
            {t("auth.chooseAccountSub")}
          </p>
          <div className="grid grid-cols-2 gap-4 pt-4">
            {[
              { icon: Globe2, label: "Multi-country by design" },
              { icon: ShieldCheck, label: "Role-based access" },
              { icon: Sparkles, label: "Configurable from day one" },
              { icon: Factory, label: "Factory to customer" },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-3 text-secondary-200">
                <div className="w-9 h-9 rounded-lg bg-white/10 backdrop-blur flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-sm font-500">{label}</span>
              </div>
            ))}
          </div>
        </div>
        <p className="text-xs text-secondary-400">
          {t("brand.name")} {t("brand.suffix")} — Egypt, Saudi Arabia, UAE, Oman, Canada & beyond.
        </p>
      </div>
    </div>
  );
}

export function AccountTypeCards({ onSelect }: Props) {
  const { t } = useLang();
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {TYPES.map(({ key, icon: Icon, titleKey, descKey, tone }) => (
        <button
          key={key}
          onClick={() => onSelect(key)}
          className="group text-left rounded-xl border border-secondary-200 p-4 hover:border-primary-300 hover:shadow-card transition-all bg-white"
        >
          <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${tone} text-white flex items-center justify-center shadow-sm`}>
            <Icon className="w-5 h-5" />
          </div>
          <p className="font-700 text-secondary-900 mt-3">{t(titleKey)}</p>
          <p className="text-xs text-secondary-500 mt-1 leading-relaxed">{t(descKey)}</p>
        </button>
      ))}
    </div>
  );
}
