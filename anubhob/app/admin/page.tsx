import { redirect } from "next/navigation";
import { getSession, isAdmin } from "../../lib/server";
import Admin from "../../components/Admin";

export default async function Page() {
  const s = await getSession();
  if (!s) redirect("/");
  if (!(await isAdmin(s))) redirect("/dashboard");
  return <Admin />;
}
