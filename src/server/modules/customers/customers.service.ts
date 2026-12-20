import { db } from '@/server/db';
import { customers } from '@/server/db/schema';
import type { PosCustomer } from '@/shared/types/customer.types';
import { desc, ilike, sql } from 'drizzle-orm';

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 100;
const MAX_PAGE = 10_000;
const MAX_SEARCH_LENGTH = 100;

export function clampCustomerPage(value?: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 1;
  return Math.min(MAX_PAGE, Math.max(1, Math.trunc(value)));
}

export function clampCustomerLimit(value?: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_LIMIT;
  return Math.min(MAX_LIMIT, Math.max(1, Math.trunc(value)));
}

function buildSearchPattern(raw?: string | null): string | null {
  const cleaned = raw?.trim().slice(0, MAX_SEARCH_LENGTH);
  if (!cleaned) return null;
  return `%${cleaned.replace(/[\\%_]/g, '\\$&')}%`;
}

export async function getPosCustomersPage(
  options: {
    page?: number;
    limit?: number;
    search?: string | null;
  } = {}
) {
  const page = clampCustomerPage(options.page);
  const limit = clampCustomerLimit(options.limit);
  const pattern = buildSearchPattern(options.search);

  const whereClause = pattern ? ilike(customers.name, pattern) : undefined;

  const [rows, countRows] = await Promise.all([
    db
      .select({
        psid: customers.psid,
        name: customers.name,
        page_id: customers.pageId,
        created_at: customers.createdAt,
        last_message_at: customers.lastMessageAt,
      })
      .from(customers)
      .where(whereClause)
      .orderBy(
        sql`COALESCE(${customers.lastMessageAt}, ${customers.createdAt}) DESC NULLS LAST`,
        desc(customers.psid)
      )
      .limit(limit)
      .offset((page - 1) * limit),
    db
      .select({ total: sql<number>`COUNT(*)::int` })
      .from(customers)
      .where(whereClause),
  ]);

  const totalCount = Number(countRows[0]?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(totalCount / limit));

  const data: PosCustomer[] = rows.map((r) => ({
    psid: r.psid,
    name: r.name,
    page_id: r.page_id ?? null,
    created_at: r.created_at?.toISOString() ?? null,
    last_message_at: r.last_message_at?.toISOString() ?? null,
  }));

  return {
    data,
    pagination: {
      page,
      limit,
      total: totalCount,
      total_pages: totalPages,
      has_more: page < totalPages,
    },
  };
}
