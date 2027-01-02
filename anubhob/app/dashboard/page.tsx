import { redirect } from "next/navigation";
import { getSession, isAdmin, getFeatures, User } from "../../lib/server";
import Shell from "../../components/Shell";

export default async function Dashboard() {
  const s = await getSession();
  if (!s) redirect("/");
  // independent lookups run together, not one after another
  const [guest, admin, features] = await Promise.all([User.exists({ _id: s.id, email: /@demo\.invalid$/ }), isAdmin(s), getFeatures()]);
  return <Shell guest={!!guest} name={s.name} id={s.id} blind={s.profile === "blind"} admin={admin} features={features} />;
}
