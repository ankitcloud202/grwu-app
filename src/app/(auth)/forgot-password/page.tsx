import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/PasswordResetForms";

export const metadata: Metadata = {
  title: "Reset password · GRWU",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
