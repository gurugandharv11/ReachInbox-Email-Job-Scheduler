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
    return true;
  } catch (error: any) {
    isElasticsearchAvailable = false;
    return false;
  }
}
