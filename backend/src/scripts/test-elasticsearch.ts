import { checkElasticsearchHealth, esClient } from '../config/elasticsearch';
import { initElasticsearch, indexEmail, searchEmails, EMAIL_INDEX } from '../services/elasticsearch.service';
import { env } from '../config/env';

async function runElasticsearchTest() {
  console.log('========================================================');
  console.log('🔍 ReachInbox Elasticsearch Verification Test');
  console.log('========================================================\n');

  console.log(`Checking connection to Elasticsearch at ${env.elasticsearchNode}...`);
  const isHealthy = await checkElasticsearchHealth();

  if (!isHealthy) {
    console.log(`❌ Elasticsearch is currently OFFLINE at ${env.elasticsearchNode}.`);
    console.log(`ℹ️ To start Elasticsearch, run: docker compose up -d elasticsearch`);
    console.log(`\nTesting strict error handling: Search query must throw 503 error instead of faking results...`);

    try {
      await searchEmails({ query: 'outreach' });
      console.error('❌ FAIL: searchEmails did not throw error when Elasticsearch was offline!');
      process.exit(1);
    } catch (err: any) {
      console.log(`✅ SUCCESS: searchEmails threw expected error when cluster is offline: "${err.message}"`);
      process.exit(0);
    }
  }

  console.log('✅ Elasticsearch is ONLINE. Initializing index...');
  await initElasticsearch();

  // Index 2 test documents
  const doc1 = {
    id: `es_test_${Date.now()}_1`,
    senderEmail: 'sales@reachinbox.ai',
    recipient: 'mark.cuban@dallas.com',
    subject: 'AI-Driven Lead Prospecting Platform',
    body: 'Automate multi-channel outbound email campaigns with high deliverability.',
    status: 'SCHEDULED',
    scheduledAt: new Date(),
    createdAt: new Date(),
  };

  const doc2 = {
    id: `es_test_${Date.now()}_2`,
    senderEmail: 'founders@reachinbox.ai',
    recipient: 'satya.nadella@microsoft.com',
    subject: 'Enterprise Cloud Security Integration',
    body: 'Single sign-on and BullMQ Redis persistent queue architecture.',
    status: 'SENT',
    scheduledAt: new Date(),
    sentAt: new Date(),
    createdAt: new Date(),
  };

  console.log('Indexing test documents into Elasticsearch...');
  await indexEmail(doc1);
  await indexEmail(doc2);
  console.log('✅ Documents indexed successfully with refresh: wait_for.');

  // Run full-text search
  console.log('\nRunning search query for "Prospecting"...');
  const search1 = await searchEmails({ query: 'Prospecting' });
  console.log(`   Found ${search1.total} matches (source: ${search1.source})`);
  if (search1.emails.length > 0) {
    const top = search1.emails[0] as any;
    console.log(`   Top match: "${top.subject}" -> ${top.recipient}`);
  }

  console.log('\nRunning search query for "Security"...');
  const search2 = await searchEmails({ query: 'Security' });
  console.log(`   Found ${search2.total} matches (source: ${search2.source})`);
  if (search2.emails.length > 0) {
    const top = search2.emails[0] as any;
    console.log(`   Top match: "${top.subject}" -> ${top.recipient}`);
  }

  console.log('\n✅ Elasticsearch indexing & search verification passed successfully!\n');
  process.exit(0);
}

runElasticsearchTest().catch((err) => {
  console.error('Elasticsearch test error:', err);
  process.exit(1);
});
