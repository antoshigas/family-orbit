import { App } from "@/components/app";
import { readConfig } from "@/server/config";
import { DEMO_PASSWORD } from "@/server/demo";
import { requestLocale } from "./locale";

export default async function Page() {
  const locale = await requestLocale();
  return <App locale={locale} demoPassword={readConfig().isDemo ? DEMO_PASSWORD : null} />;
}
