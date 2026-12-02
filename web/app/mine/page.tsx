import type { Metadata } from "next";

import { MineView } from "@/components/lists";

export const metadata: Metadata = { title: "My complaints" };

export default function Page() {
  return <MineView />;
}
