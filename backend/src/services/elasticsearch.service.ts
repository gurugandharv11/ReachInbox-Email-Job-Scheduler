import { esClient, isElasticsearchAvailable, checkElasticsearchHealth } from '../config/elasticsearch';
import prisma from '../db/prisma';

const EMAIL_INDEX = 'reachinbox_emails';

export async function initElasticsearch(): Promise<void> {
  const isHealthy = await checkElasticsearchHealth();
  if (!isHealthy) return;

  try {
    const exists = await esClient.indices.exists({ index: EMAIL_INDEX });
    if (!exists) {
      await esClient.indices.create({
        index: EMAIL_INDEX,
        mappings: {
          properties: {
            id: { type: 'keyword' },
            userId: { type: 'keyword' },
            senderEmail: { type: 'keyword' },
            recipient: { type: 'text', fields: { keyword: { type: 'keyword' } } },
            subject: { type: 'text', analyzer: 'standard' },
            body: { type: 'text', analyzer: 'standard' },
            status: { type: 'keyword' },
            scheduledAt: { type: 'date' },
            sentAt: { type: 'date' },
            createdAt: { type: 'date' },
            etherealPreviewUrl: { type: 'keyword' },
          },
        },
      });
      console.log(`[Elasticsearch] Index "${EMAIL_INDEX}" created successfully.`);
    }
  } catch (err: any) {
    console.error(`[Elasticsearch] Failed to initialize index: ${err.message}`);
  }
}

export async function indexEmail(email: {
  id: string;
  userId?: string | null;
  senderEmail: string;
  recipient: string;
  subject: string;
  body: string;
  status: string;
  scheduledAt: Date;
  sentAt?: Date | null;
  createdAt: Date;
  etherealPreviewUrl?: string | null;
}): Promise<void> {
  if (!isElasticsearchAvailable) return;

  try {
    await esClient.index({
      index: EMAIL_INDEX,
      id: email.id,
      document: {
        id: email.id,
        userId: email.userId,
        senderEmail: email.senderEmail,
        recipient: email.recipient,
        subject: email.subject,
        body: email.body,
        status: email.status,
        scheduledAt: email.scheduledAt.toISOString(),
        sentAt: email.sentAt ? email.sentAt.toISOString() : null,
        createdAt: email.createdAt.toISOString(),
        etherealPreviewUrl: email.etherealPreviewUrl || null,
      },
    });
  } catch (err: any) {
    console.warn(`[Elasticsearch] Failed to index email ${email.id}: ${err.message}`);
  }
}

export async function updateEmailStatusInES(
  id: string,
  status: string,
  sentAt?: Date | null,
  previewUrl?: string | null,
  errorMessage?: string | null
): Promise<void> {
  if (!isElasticsearchAvailable) return;

  try {
    await esClient.update({
      index: EMAIL_INDEX,
      id,
      doc: {
        status,
        sentAt: sentAt ? sentAt.toISOString() : null,
        etherealPreviewUrl: previewUrl || null,
        errorMessage: errorMessage || null,
      },
    });
  } catch (err: any) {
    console.warn(`[Elasticsearch] Failed to update email ${id} status: ${err.message}`);
  }
}

export interface SearchEmailsParams {
  query?: string;
  status?: string; // 'SCHEDULED' | 'SENT'
  userId?: string;
  page?: number;
  pageSize?: number;
}

export async function searchEmails(params: SearchEmailsParams) {
  const { query, status, userId, page = 1, pageSize = 20 } = params;
  const from = (page - 1) * pageSize;

  // Try Elasticsearch first if available
  if (isElasticsearchAvailable && query && query.trim()) {
    try {
      const mustClauses: any[] = [];
      const filterClauses: any[] = [];

      mustClauses.push({
        multi_match: {
          query: query.trim(),
          fields: ['subject^3', 'recipient^2', 'body', 'senderEmail'],
          fuzziness: 'AUTO',
        },
      });

      if (status) {
        filterClauses.push({ term: { status } });
      }

      if (userId) {
        filterClauses.push({ term: { userId } });
      }

      const response = await esClient.search({
        index: EMAIL_INDEX,
        from,
        size: pageSize,
        query: {
          bool: {
            must: mustClauses,
            filter: filterClauses,
          },
        },
        sort: [{ scheduledAt: { order: 'desc' } }],
      });

      const total = typeof response.hits.total === 'number' ? response.hits.total : response.hits.total?.value || 0;
      const emails = response.hits.hits.map((hit) => hit._source);

      return {
        source: 'elasticsearch',
        total,
        page,
        pageSize,
        emails,
      };
    } catch (esErr: any) {
      console.warn(`[Elasticsearch] Search query failed, falling back to DB: ${esErr.message}`);
    }
  }

  // Fallback to Prisma DB Query
  const where: any = {};
  if (status) {
    where.status = status;
  }
  if (userId) {
    where.userId = userId;
  }

  if (query && query.trim()) {
    const q = query.trim();
    where.OR = [
      { subject: { contains: q } },
      { recipient: { contains: q } },
      { body: { contains: q } },
      { senderEmail: { contains: q } },
    ];
  }

  const [total, emails] = await Promise.all([
    prisma.email.count({ where }),
    prisma.email.findMany({
      where,
      orderBy: { scheduledAt: 'desc' },
      skip: from,
      take: pageSize,
    }),
  ]);

  return {
    source: 'database',
    total,
    page,
    pageSize,
    emails,
  };
}
