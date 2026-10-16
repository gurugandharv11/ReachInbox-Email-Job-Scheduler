import { esClient, checkElasticsearchHealth } from '../config/elasticsearch';
import { env } from '../config/env';

export const EMAIL_INDEX = 'reachinbox_emails';

export async function initElasticsearch(): Promise<void> {
  const isHealthy = await checkElasticsearchHealth();
  if (!isHealthy) {
    console.warn(`[Elasticsearch] Cluster unreachable at ${env.elasticsearchNode}. Elasticsearch indexing disabled until service starts.`);
    return;
  }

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
      console.log(`[Elasticsearch] ✅ Index "${EMAIL_INDEX}" created successfully on cluster.`);
    } else {
      console.log(`[Elasticsearch] ✅ Index "${EMAIL_INDEX}" verified on cluster.`);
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
  const isHealthy = await checkElasticsearchHealth();
  if (!isHealthy) {
    throw new Error(`Elasticsearch cluster offline at ${env.elasticsearchNode}. Cannot index document ${email.id}.`);
  }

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
    refresh: 'wait_for',
  });
}

export async function updateEmailStatusInES(
  id: string,
  status: string,
  sentAt?: Date | null,
  previewUrl?: string | null,
  errorMessage?: string | null
): Promise<void> {
  const isHealthy = await checkElasticsearchHealth();
  if (!isHealthy) return;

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
      refresh: 'wait_for',
    });
  } catch (err: any) {
    console.warn(`[Elasticsearch] Failed to update document ${id} status: ${err.message}`);
  }
}

export interface SearchEmailsParams {
  query: string;
  status?: string;
  userId?: string;
  page?: number;
  pageSize?: number;
}

export async function searchEmails(params: SearchEmailsParams) {
  const isHealthy = await checkElasticsearchHealth();
  if (!isHealthy) {
    throw new Error(
      `Elasticsearch service is unavailable at ${env.elasticsearchNode}. Search indexing and full-text queries require an active Elasticsearch cluster.`
    );
  }

  const { query, status, userId, page = 1, pageSize = 20 } = params;
  const from = (page - 1) * pageSize;

  const mustClauses: any[] = [];
  const filterClauses: any[] = [];

  if (query && query.trim()) {
    mustClauses.push({
      multi_match: {
        query: query.trim(),
        fields: ['subject^3', 'recipient^2', 'body', 'senderEmail'],
        fuzziness: 'AUTO',
      },
    });
  } else {
    mustClauses.push({ match_all: {} });
  }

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
}
