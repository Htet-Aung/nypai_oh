import { env } from "@/env";
import { VolunteerCards } from "@/components/admin/VolunteerCards";

export default function AdminCardsPage() {
  return <VolunteerCards defaultPublicUrl={env.NEXT_PUBLIC_APP_URL} />;
}
