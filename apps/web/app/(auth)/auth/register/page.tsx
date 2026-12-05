import { AuthForm } from "@/components/auth/auth-form";
import { LocalProfile } from "@/components/auth/local-profile";
import { STATIC_DEMO } from "@/lib/static-mode";

export default function RegisterPage() {
  // v2.0 (4): статический режим — локальный профиль + экспорт/импорт прогресса.
  if (STATIC_DEMO) return <LocalProfile />;
  return <AuthForm mode="register" />;
}