import { Client } from '@elastic/elasticsearch';
import { env } from './env';

export const esClient = new Client({
  node: env.elasticsearchNode,
});

export let isElasticsearchAvailable = false;

export async function checkElasticsearchHealth(): Promise<boolean> {
  try {
    await esClient.ping();
    isElasticsearchAvailable = true;
    console.log(`[Elasticsearch] Connected to ${env.elasticsearchNode}`);
    return true;
  } catch (error: any) {
    isElasticsearchAvailable = false;
    console.warn(`[Elasticsearch] Service not reachable at ${env.elasticsearchNode}. Fallback DB search active.`);
    return false;
  }
}
