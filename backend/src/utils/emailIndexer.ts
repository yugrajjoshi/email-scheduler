import { esClient, EMAIL_INDEX } from '../config/elasticsearch.js';
import { EmailJobRecord } from '../types/index.js';

export async function indexEmail(job: EmailJobRecord): Promise<void> {
  try {
    await esClient.index({
      index: EMAIL_INDEX,
      id: job.id,
      document: {
        id: job.id,
        recipient: job.recipient,
        senderEmail: job.senderEmail,
        subject: job.subject,
        body: job.body,
        status: job.status,
        scheduledTime: job.scheduledTime,
        sentTime: job.sentTime ?? null,
        createdAt: job.createdAt,
      },
    });
  } catch (err) {
    console.warn('Elasticsearch index error:', (err as Error).message);
  }
}

export async function updateEmailIndex(
  id: string,
  fields: Partial<EmailJobRecord>
): Promise<void> {
  try {
    await esClient.update({
      index: EMAIL_INDEX,
      id,
      doc: fields,
    });
  } catch (err) {
    console.warn('Elasticsearch update error:', (err as Error).message);
  }
}

export async function searchEmails(
  query: string,
  userId?: string,
  page = 1,
  pageSize = 20
): Promise<{ hits: EmailJobRecord[]; total: number }> {
  const from = (page - 1) * pageSize;

  const must: object[] = [
    {
      multi_match: {
        query,
        fields: ['subject^3', 'recipient^2', 'body', 'senderEmail'],
        fuzziness: 'AUTO',
      },
    },
  ];

  if (userId) {
    must.push({ term: { userId } });
  }

  try {
    const res = await esClient.search({
      index: EMAIL_INDEX,
      from,
      size: pageSize,
      query: { bool: { must } },
    });

    const hits = (res.hits.hits || []).map((h) => h._source as EmailJobRecord);
    const total = typeof res.hits.total === 'number' ? res.hits.total : (res.hits.total?.value || 0);

    return { hits, total };
  } catch (err) {
    console.warn('Elasticsearch search error:', (err as Error).message);
    return { hits: [], total: 0 };
  }
}
