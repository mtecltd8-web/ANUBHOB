import { redirect } from "next/navigation";
import { getSession, isAdmin, getFeatures, User } from "../../lib/server";
import Shell from "../../components/Shell";

export default async function Dashboard() {
  const s = await getSession();
  if (!s) redirect("/");
  const guest = !!(await User.exists({ _id: s.id, email: /@demo\.invalid$/ }));
  return <Shell guest={guest} name={s.name} id={s.id} blind={s.profile === "blind"} admin={await isAdmin(s)} features={await getFeatures()} />;
}
