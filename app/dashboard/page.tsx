import { redirect } from "next/navigation";
import { getSession } from "../../lib/server";
import Reader from "../../components/Reader";
import Signs from "../../components/Signs";
import Logout from "../../components/Logout";

export default async function Dashboard() {
  const s = await getSession();
  if (!s) redirect("/");
  return (<>
    <h1>স্বাগতম, {s.name}</h1>
    {s.profile === "blind" ? <Reader /> : <Signs />}
    <Logout />
  </>);
}
