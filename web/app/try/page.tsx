import type { Metadata } from "next";

import { TryView } from "@/components/try-view";

export const metadata: Metadata = { title: "Try it" };

export default function Page() {
  return <TryView />;
}
