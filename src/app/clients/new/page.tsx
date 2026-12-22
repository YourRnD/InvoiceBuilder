import type { Metadata } from "next";
import { ClientForm } from "@/components/ClientForm";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Add client" };

export default function NewClientPage() {
  return (
    <>
      <PageHeader title="Add client" />
      <ClientForm />
    </>
  );
}
