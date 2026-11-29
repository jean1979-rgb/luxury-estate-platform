import "server-only";

import { prisma } from "@/lib/prisma";

import {
  requireConciergeAdmin,
  conciergeAssigneeScope,
} from "@/lib/concierge/access";

import {
  isConciergeCategory,
  type ConciergeCategory,
} from "@/lib/concierge/config";

export const MANUAL_ASSET_PAGE_SIZE = 30;

export class ManualOptionsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ManualOptionsError";
  }
}

export async function getManualInquiryOptions(
  category: ConciergeCategory,
  search = "",
  page = 1
) {
  await requireConciergeAdmin();

  if (!isConciergeCategory(category)) {
    throw new ManualOptionsError("Categoria invalida.");
  }

  if (
    typeof search !== "string" ||
    search.length > 120 ||
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 10000
  ) {
    throw new ManualOptionsError("Busqueda invalida.");
  }

  const query = search.trim();
  const skip = (page - 1) * MANUAL_ASSET_PAGE_SIZE;
  const take = MANUAL_ASSET_PAGE_SIZE + 1;

  const assigneesPromise = prisma.user.findMany({
    where: conciergeAssigneeScope(category),
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
    orderBy: [
      { name: "asc" },
      { id: "asc" },
    ],
  });

  const assetsPromise = category === "REAL_ESTATE"
    ? prisma.brokerProperty.findMany({
        where: {
          published: true,
          ...(query
            ? {
                OR: [
                  {
                    title: {
                      contains: query,
                      mode: "insensitive" as const,
                    },
                  },
                  {
                    city: {
                      contains: query,
                      mode: "insensitive" as const,
                    },
                  },
                  {
                    location: {
                      contains: query,
                      mode: "insensitive" as const,
                    },
                  },
                ],
              }
            : {}),
        },
        select: {
          id: true,
          title: true,
          city: true,
          location: true,
          ownerBrokerId: true,
        },
        orderBy: [
          { title: "asc" },
          { id: "asc" },
        ],
        skip,
        take,
      }).then(rows =>
        rows.map(row => ({
          id: row.id,
          title: row.title,
          location: row.location || row.city,
          ownerId: row.ownerBrokerId,
        }))
      )
    : prisma.listing.findMany({
        where: {
          category,
          status: "PUBLISHED",
          ...(query
            ? {
                OR: [
                  {
                    title: {
                      contains: query,
                      mode: "insensitive" as const,
                    },
                  },
                  {
                    location: {
                      contains: query,
                      mode: "insensitive" as const,
                    },
                  },
                ],
              }
            : {}),
        },
        select: {
          id: true,
          title: true,
          location: true,
          ownerId: true,
        },
        orderBy: [
          { title: "asc" },
          { id: "asc" },
        ],
        skip,
        take,
      });

  const [rows, assignees] = await Promise.all([
    assetsPromise,
    assigneesPromise,
  ]);

  const eligibleIds = new Set(
    assignees.map(user => user.id)
  );

  return {
    category,
    page,
    pageSize: MANUAL_ASSET_PAGE_SIZE,
    hasMore: rows.length > MANUAL_ASSET_PAGE_SIZE,
    assets: rows
      .slice(0, MANUAL_ASSET_PAGE_SIZE)
      .map(row => ({
        id: row.id,
        title: row.title,
        location: row.location,
        suggestedAssigneeId:
          eligibleIds.has(row.ownerId)
            ? row.ownerId
            : null,
      })),
    assignees: assignees.map(user => ({
      id: user.id,
      label: user.name?.trim()
        ? `${user.name} (${user.email})`
        : user.email,
      role: user.role,
    })),
  };
}
