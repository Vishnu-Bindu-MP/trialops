"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function loginAs(formData: FormData) {
  const userId = String(formData.get("userId"));
  const cookieStore = await cookies();
  cookieStore.set("userId", userId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
  });
  redirect("/dashboard");
}

export async function logout() {
  const cookieStore = await cookies();
  cookieStore.delete("userId");
  redirect("/login");
}