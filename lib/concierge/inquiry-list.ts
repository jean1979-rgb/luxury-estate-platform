import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

import {
  requireConciergeActor,
  conciergeInquiryScope,
} from "@/lib/concierge/access";

import {
  isConciergeCategory,
  isInquiryStatus,
  isInquirySource,
  isConciergePriority,
  isInquiryIntent,
} from "@/lib/concierge/config";

export const INQUIRY_PAGE_SIZE = 30;

export const INQUIRY_SORTS = [
  "NEWEST",
  "OLDEST",
  "UPDATED",
  "FOLLOW_UP",
] as const;

export const INQUIRY_FOLLOW_UP_FILTERS = [
  "OVERDUE",
  "UPCOMING",
  "UNSCHEDULED",
] as const;

type InquirySort = typeof INQUIRY_SORTS[number];

type FollowUpFilter =
  typeof INQUIRY_FOLLOW_UP_FILTERS[number];

export class ConciergeListError extends Error {
  readonly status = 400;

  constructor(message: string) {
    super(message);
    this.name = "ConciergeListError";
  }
}

export type InquiryListFilters = {
  q: string;
  category: string;
  status: string;
  priority: string;
  source: string;
  intent: string;
  assignee: string;
  followUp: "" | FollowUpFilter;
  sort: InquirySort;
  page: number;
};

export function parseInquiryListFilters(
  params: URLSearchParams
): InquiryListFilters {
  const allowed = new Set([
    "q",
    "category",
    "status",
    "priority",
    "source",
    "intent",
    "assignee",
    "followUp",
    "sort",
    "page",
  ]);

  for (const key of params.keys()) {
    if (
      !allowed.has(key) ||
      params.getAll(key).length !== 1
    ) {
      throw new ConciergeListError(
        "Parametro de consulta invalido."
      );
    }
  }

  const q = (params.get("q") ?? "").trim();
  const category = params.get("category") ?? "";
  const status = params.get("status") ?? "";
  const priority = params.get("priority") ?? "";
  const source = params.get("source") ?? "";
  const intent = params.get("intent") ?? "";
  const assignee = params.get("assignee") ?? "";
  const followUp = params.get("followUp") ?? "";
  const sort = params.get("sort") ?? "NEWEST";
  const rawPage = params.get("page") ?? "1";

  if (q.length > 120) {
    throw new ConciergeListError(
      "Busqueda demasiado extensa."
    );
  }

  if (category && !isConciergeCategory(category)) {
    throw new ConciergeListError("Categoria invalida.");
  }

  if (status && !isInquiryStatus(status)) {
    throw new ConciergeListError("Estado invalido.");
  }

  if (priority && !isConciergePriority(priority)) {
    throw new ConciergeListError("Prioridad invalida.");
  }

  if (source && !isInquirySource(source)) {
    throw new ConciergeListError("Origen invalido.");
  }

  if (intent && !isInquiryIntent(intent)) {
    throw new ConciergeListError("Intencion invalida.");
  }

  if (
    assignee &&
    !/^[a-zA-Z0-9_-]{1,128}$/.test(assignee)
  ) {
    throw new ConciergeListError(
      "Responsable invalido."
    );
  }

  if (
    followUp &&
    !INQUIRY_FOLLOW_UP_FILTERS.some(
      item => item === followUp
    )
  ) {
    throw new ConciergeListError(
      "Filtro de seguimiento invalido."
    );
  }

  if (!INQUIRY_SORTS.some(item => item === sort)) {
    throw new ConciergeListError(
      "Ordenamiento invalido."
    );
  }

  if (!/^[1-9][0-9]{0,4}$/.test(rawPage)) {
    throw new ConciergeListError("Pagina invalida.");
  }

  const page = Number(rawPage);

  if (page > 10000) {
    throw new ConciergeListError(
      "Limite de paginacion excedido."
    );
  }

  return {
    q,
    category,
    status,
    priority,
    source,
    intent,
    assignee,
    followUp: followUp as InquiryListFilters["followUp"],
    sort: sort as InquirySort,
    page,
  };
}

export function buildInquiryListWhere(
  filters: InquiryListFilters,
  scope: Prisma.ConciergeInquiryWhereInput,
  now: Date
): Prisma.ConciergeInquiryWhereInput {
  const conditions: Prisma.ConciergeInquiryWhereInput[] = [
    scope,
  ];

  if (filters.category) {
    conditions.push({ category: filters.category });
  }

  if (filters.status) {
    conditions.push({ status: filters.status });
  }

  if (filters.priority) {
    conditions.push({ priority: filters.priority });
  }

  if (filters.source) {
    conditions.push({ source: filters.source });
  }

  if (filters.intent) {
    conditions.push({ intent: filters.intent });
  }

  if (filters.assignee === "UNASSIGNED") {
    conditions.push({ assignedUserId: null });

  } else if (filters.assignee === "ASSIGNED") {
    conditions.push({
      assignedUserId: { not: null },
    });

  } else if (filters.assignee) {
    conditions.push({
      assignedUserId: filters.assignee,
    });
  }

  if (filters.q) {
    const query = filters.q.replace(
      /[\\%_]/g,
      character => "\\" + character
    );

    const digits = filters.q.replace(/\D/g, "");

    const search: Prisma.StringFilter = {
      contains: query,
      mode: "insensitive",
    };

    conditions.push({
      OR: [
        { assetTitle: search },
        {
          contact: {
            fullName: search,
          },
        },
        {
          contact: {
            email: search,
          },
        },
        {
          contact: {
            phone: {
              contains: query,
              mode: "insensitive",
            },
          },
        },
        ...(digits.length >= 4
          ? [{
              contact: {
                phone: {
                  contains: digits,
                },
              },
            }]
          : []),
      ],
    });
  }

  if (filters.followUp) {
    conditions.push({
      status: {
        notIn: ["CLOSED", "CONVERTED"],
      },
    });

    if (filters.followUp === "OVERDUE") {
      conditions.push({
        nextFollowUpAt: { lt: now },
      });
    }

    if (filters.followUp === "UPCOMING") {
      conditions.push({
        nextFollowUpAt: { gte: now },
      });
    }

    if (filters.followUp === "UNSCHEDULED") {
      conditions.push({
        nextFollowUpAt: null,
      });
    }
  }

  return { AND: conditions };
}

export function getInquiryListOrder(
  sort: InquirySort
): Prisma.ConciergeInquiryOrderByWithRelationInput[] {
  switch (sort) {
    case "OLDEST":
      return [
        { createdAt: "asc" },
        { id: "asc" },
      ];

    case "UPDATED":
      return [
        { updatedAt: "desc" },
        { id: "desc" },
      ];

    case "FOLLOW_UP":
      return [
        {
          nextFollowUpAt: {
            sort: "asc",
            nulls: "last",
          },
        },
        { id: "asc" },
      ];

    default:
      return [
        { createdAt: "desc" },
        { id: "desc" },
      ];
  }
}

const inquiryListSelect = {
  id: true,
  category: true,
  assetTitle: true,
  status: true,
  priority: true,
  source: true,
  intent: true,
  assignedUserId: true,
  nextFollowUpAt: true,
  lastContactAt: true,
  createdAt: true,
  updatedAt: true,

  contact: {
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
    },
  },
} satisfies Prisma.ConciergeInquirySelect;

export async function getConciergeInquiryList(
  params: URLSearchParams
) {
  const filters = parseInquiryListFilters(params);

  return prisma.$transaction(
    async tx => {
      const actor = await requireConciergeActor(tx);

      const scope = conciergeInquiryScope(actor);

      const now = new Date();

      const where = buildInquiryListWhere(
        filters,
        scope,
        now
      );

      const total = await tx.conciergeInquiry.count({
        where,
      });

      const totalPages = Math.max(
        1,
        Math.ceil(total / INQUIRY_PAGE_SIZE)
      );

      const page = Math.min(
        filters.page,
        totalPages
      );

      const inquiries =
        await tx.conciergeInquiry.findMany({
          where,
          select: inquiryListSelect,
          orderBy: getInquiryListOrder(filters.sort),
          skip: (page - 1) * INQUIRY_PAGE_SIZE,
          take: INQUIRY_PAGE_SIZE,
        });

      const assignedIds = Array.from(
        new Set(
          inquiries.flatMap(item =>
            item.assignedUserId
              ? [item.assignedUserId]
              : []
          )
        )
      );

      const assignees = assignedIds.length
        ? await tx.user.findMany({
            where: {
              id: { in: assignedIds },
            },
            select: {
              id: true,
              name: true,
              role: true,
              status: true,
            },
          })
        : [];

      const assigneeMap = new Map(
        assignees.map(item => [item.id, item])
      );

      return {
        filters: {
          ...filters,
          page,
        },

        isAdmin: actor.role === "ADMIN",

        authorizedCategories:
          actor.authorizedCategories,

        generatedAt: now,

        pagination: {
          page,
          pageSize: INQUIRY_PAGE_SIZE,
          total,
          totalPages,
          hasPrevious: page > 1,
          hasNext: page < totalPages,
        },

        inquiries: inquiries.map(item => ({
          ...item,
          assignee: item.assignedUserId
            ? assigneeMap.get(item.assignedUserId) ?? null
            : null,
        })),
      };
    },
    {
      isolationLevel:
        Prisma.TransactionIsolationLevel.RepeatableRead,
      maxWait: 5000,
      timeout: 15000,
    }
  );
}
