import { redirect, notFound } from "next/navigation";
import { ModuleAccessError } from "@/lib/modules/access";
import {
  getAuthorizedRealEstateProperty,
} from "@/lib/modules/real-estate-access";

export const dynamic = "force-dynamic";
import AdminClient from "@/app/admin/AdminClient";

export const revalidate = 0;

type StudioPageProps = {
  params: Promise<{ id: string }>;
};

export default async function BrokerStudioPage({ params }: StudioPageProps) {
  const { id } = await params;

  try {
    const property = await getAuthorizedRealEstateProperty(id);

    if (!property) {
      notFound();
    }
  } catch (error) {
    if (error instanceof ModuleAccessError) {
      redirect(
        error.status === 401
          ? "/broker/login"
          : "/broker"
      );
    }

    throw error;
  }


  return <AdminClient forcedPropertyId={id} />;
}
