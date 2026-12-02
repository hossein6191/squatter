import { notFound } from "next/navigation";

import { DomainView } from "@/components/lists";
import { parseDomain } from "@/lib/format";

export default async function Page({ params }: { params: Promise<{ name: string }> }) {
  const name = parseDomain((await params).name);
  if (!name) notFound();
  return <DomainView name={name} />;
}
