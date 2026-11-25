import { Client } from '@elastic/elasticsearch';

export const esClient = new Client({
  node: process.env.ELASTICSEARCH_NODE || 'http://localhost:9200',
});

export const EMAIL_INDEX = 'email_jobs';

export async function connectElasticsearch() {
  try {
    await esClient.ping();
    console.log('✅ Elasticsearch connected');
    await ensureIndex();
  } catch (err) {
    console.warn('⚠️  Elasticsearch not available — search features disabled:', (err as Error).message);
  }
}

async function ensureIndex() {
  const exists = await esClient.indices.exists({ index: EMAIL_INDEX });
  if (!exists) {
    await esClient.indices.create({
      index: EMAIL_INDEX,
      mappings: {
        properties: {
          id:            { type: 'keyword' },
          userId:        { type: 'keyword' },
          recipient:     { type: 'keyword' },
          senderEmail:   { type: 'keyword' },
          subject:       { type: 'text', analyzer: 'standard' },
          body:          { type: 'text', analyzer: 'standard' },
          status:        { type: 'keyword' },
          scheduledTime: { type: 'date' },
          sentTime:      { type: 'date' },
          createdAt:     { type: 'date' },
        },
      },
    });
    console.log(`✅ Elasticsearch index "${EMAIL_INDEX}" created`);
  }
}
