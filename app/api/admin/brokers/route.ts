export const dynamic = "force-dynamic";
export const revalidate = 0;

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  requireModuleActor,
  ModuleAccessError,
} from "@/lib/modules/access";

export async function GET() {
  try {
    const actor = await requireModuleActor();

    if (actor.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Acceso administrativo requerido." },
        { status: 403 }
      );
    }
  } catch (error) {
    return NextResponse.json(
      { error: "Acceso no autorizado." },
      {
        status: error instanceof ModuleAccessError
          ? error.status
          : 503,
      }
    );
  }

  try {
    const users = await prisma.user.findMany({
      where: {
        role: "BROKER",
      },
      include: {
        brokerProfile: true,
        moduleAccesses: {
          select: {
            category: true,
            status: true,
            canPublish: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const propertyCounts = await Promise.all(
      users.map(async (user) => {
        const count = await prisma.brokerProperty.count({
          where: { ownerBrokerId: user.id },
        });

        return [user.id, count] as const;
      })
    );

    const countMap = new Map(propertyCounts);

    const items = users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      propertyCount: countMap.get(user.id) ?? 0,
      moduleAccesses: user.moduleAccesses,
      brokerProfile: user.brokerProfile
        ? {
            id: user.brokerProfile.id,
            businessName: user.brokerProfile.businessName,
            slug: user.brokerProfile.slug,
            phone: user.brokerProfile.phone,
            city: user.brokerProfile.city,
            approved: user.brokerProfile.approved,
            canPublish: user.brokerProfile.canPublish,
            tokkoEnabled: user.brokerProfile.tokkoEnabled,
            tokkoLastSyncAt: user.brokerProfile.tokkoLastSyncAt,
            createdAt: user.brokerProfile.createdAt,
            updatedAt: user.brokerProfile.updatedAt,
          }
        : null,
    }));

    return NextResponse.json(items, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("GET /api/admin/brokers", error);
    return NextResponse.json(
      { ok: false, message: "No se pudieron cargar los brokers." },
      { status: 500 }
    );
  }
}
