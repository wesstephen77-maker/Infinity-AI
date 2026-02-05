import AnalyticsClient from "./AnalyticsClient";
import { flags } from "@/lib/workforce/flags";
import DisabledTier from "@/lib/workforce/DisabledTier";

export default function Page() {
  if (!flags.tier3) {
    return (
      <DisabledTier title="Business / Analytics (Tier 3) is currently disabled" />
    );
  }

  return <AnalyticsClient />;
}
