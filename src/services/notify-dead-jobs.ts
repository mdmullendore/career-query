import { Resend } from 'resend';
import { DateTime } from 'luxon';
import type { AppConfig } from '../config.js';
import {
  findDeadJobPostingsForToday,
  markDeadJobPostingsNotified,
} from '../db/dead-job-postings.js';
import type { DeadJobPosting } from '../db/entities/index.js';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDigestDate(): string {
  return DateTime.now().setZone('America/Denver').toFormat('MMMM d, yyyy');
}

function buildDeadJobsDigestText(postings: DeadJobPosting[]): string {
  const lines: string[] = [
    'Dead Job Posts',
    `${postings.length} dead posting${postings.length === 1 ? '' : 's'} found today (${formatDigestDate()}).`,
    '',
  ];

  for (const posting of postings) {
    lines.push(`• ${posting.companyName} — ${posting.title}`);
    lines.push(`  ${posting.failureReason}`);
    if (posting.location) lines.push(`  Location: ${posting.location}`);
    lines.push(`  ${posting.url}`);
    lines.push('');
  }

  return lines.join('\n').trim();
}

function buildDeadJobsDigestHtml(postings: DeadJobPosting[]): string {
  const rows = postings
    .map((posting) => {
      const locationLine = posting.location
        ? `<br><span style="color:#6b7280;font-size:13px;">${escapeHtml(posting.location)}</span>`
        : '';
      return `
        <tr>
          <td style="padding:12px 0;border-bottom:1px solid #eee;">
            <strong style="color:#111;font-size:15px;">${escapeHtml(posting.companyName)}</strong>
            <span style="color:#666;"> — </span>
            <span style="color:#333;font-size:15px;">${escapeHtml(posting.title)}</span>
            ${locationLine}
            <br>
            <span style="color:#991b1b;font-size:13px;">${escapeHtml(posting.failureReason)}</span>
            <br>
            <a href="${escapeHtml(posting.url)}" style="color:#e85a2e;font-size:13px;text-decoration:none;">
              View posting →
            </a>
          </td>
        </tr>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.1);">
          <tr>
            <td style="background:#7f1d1d;padding:24px 32px;">
              <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:600;">
                Dead Job Posts
              </h1>
              <p style="margin:8px 0 0;color:#fecaca;font-size:14px;">
                ${postings.length} dead posting${postings.length === 1 ? '' : 's'} found today (${escapeHtml(formatDigestDate())})
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 32px 32px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                ${rows}
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px;background:#f9fafb;border-top:1px solid #eee;color:#9ca3af;font-size:12px;text-align:center;">
              Sent by CareerQuery
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`.trim();
}

export async function sendDeadJobPostingsDigest(config: AppConfig): Promise<number> {
  const postings = await findDeadJobPostingsForToday();
  if (postings.length === 0) return 0;

  const resend = new Resend(config.resendApiKey);
  const html = buildDeadJobsDigestHtml(postings);
  const text = buildDeadJobsDigestText(postings);

  const { error } = await resend.emails.send({
    from: config.resendFromEmail,
    to: config.notificationEmail,
    subject: 'Dead Job Posts',
    html,
    text,
  });

  if (error) {
    throw new Error(`Resend failed: ${error.message}`);
  }

  await markDeadJobPostingsNotified(postings.map((posting) => posting.id));
  return postings.length;
}
