import { notFound } from "next/navigation";

import { ComplaintView } from "@/components/complaint-view";
import { parseComplaintId } from "@/lib/format";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = parseComplaintId((await params).id);
  if (!id) notFound();
  return <ComplaintView id={id} />;
}
