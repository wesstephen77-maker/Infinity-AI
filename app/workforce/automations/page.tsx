import AutomationsClient from "./AutomationsClient";

type SP = { [key: string]: string | string[] | undefined };

export default async function Page({
  searchParams,
}: {
  searchParams?: Promise<SP>;
}) {
  const sp = (await searchParams?.catch(() => ({} as SP))) ?? ({} as SP);
  const raw = typeof sp.context === "string" ? sp.context : "office";
  const context: "office" | "business" = String(raw).toLowerCase() === "business" ? "business" : "office";
  return <AutomationsClient context={context} />;
}
