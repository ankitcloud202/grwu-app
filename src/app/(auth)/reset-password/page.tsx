import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth/PasswordResetForms";

export const metadata: Metadata = {
  title: "New password · GRWU",
};

export default function ResetPasswordPage() {
  return <ResetPasswordForm />;
}
