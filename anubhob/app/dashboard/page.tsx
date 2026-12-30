import { redirect } from "next/navigation";
import { getSession, isAdmin, getFeatures } from "../../lib/server";
import Shell from "../../components/Shell";

export default async function Dashboard() {
  const s = await getSession();
  if (!s) redirect("/");
  return <Shell name={s.name} id={s.id} blind={s.profile === "blind"} admin={await isAdmin(s)} features={await getFeatures()} />;
}
