import { redirect } from "next/navigation";

// The home page simply sends people to the login screen,
// so the shared demo link opens on something useful.
export default function Home() {
  redirect("/login");
}