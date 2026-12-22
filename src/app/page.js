import { redirect } from "next/navigation";
export const metadata = {
  title : "Shakti Tools and Hardware Admin Page"
}
export default function AdminIndexPage() {
  redirect("/login");
}