import { AuthForm } from "@/components/auth/auth-form";

/** Токен сброса читается на клиенте — страница остаётся статической. */
export default function ResetPage() {
  return <AuthForm mode="reset" />;
}
