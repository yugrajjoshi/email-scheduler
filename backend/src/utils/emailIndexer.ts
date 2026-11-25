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
    // Non-fatal — log and continue
    console.warn('⚠️  Elasticsearch index failed (non-fatal):', (err as Error).message);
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
    console.warn('⚠️  Elasticsearch update failed (non-fatal):', (err as Error).message);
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

  const result = await esClient.search<EmailJobRecord>({
    index: EMAIL_INDEX,
    from,
    size: pageSize,
    query: { bool: { must } },
    sort: [{ scheduledTime: { order: 'desc' } }],
  });

  const hits = result.hits.hits.map((h) => h._source as EmailJobRecord);
  const total =
    typeof result.hits.total === 'number'
      ? result.hits.total
      : (result.hits.total?.value ?? 0);

  return { hits, total };
}
