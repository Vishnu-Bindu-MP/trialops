import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

// Already logged in? Then the login page makes no sense: go to the app instead.
export default async function RedirectIfLoggedIn() {
  const user = await getCurrentUser({ allowPasswordChange: true });
  if (user) redirect(user.must_change_password ? "/change-password" : "/dashboard");
  return null;
}