import type { Metadata } from "next";

import { ComplaintsView } from "@/components/lists";

export const metadata: Metadata = { title: "Every complaint" };

export default function Page() {
  return <ComplaintsView />;
}
