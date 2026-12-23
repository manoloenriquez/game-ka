import type { Metadata } from "next";
import { CreateFlow } from "@/components/create/CreateFlow";

export const metadata: Metadata = { title: "Plan a hangout" };
export default function NewPage() {
  return <main><CreateFlow avatar={{ id: "mangga", color: "purple" }} /></main>;
}
