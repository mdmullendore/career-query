import { IsNull } from 'typeorm';
import { Resend } from 'resend';
import type { AppConfig } from '../config.js';
import { getRepository } from '../db/client.js';
import { JobPosting } from '../db/entities/index.js';
import {
  findNotificationCandidates,
  markJobPostingsNotified,
  suppressJobPostingsWithinCooldown,
} from '../db/job-postings.js';
import { upsertDeadJobPosting } from '../db/dead-job-postings.js';
import { matchesLocationFilter } from '../matching/location-match.js';
import { filterReachableJobPostings, isDeadJobPostingUrl } from '../utils/job-posting-url.js';

const MONO_FONT =
  "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace";

const DARK_MODE_STYLE = `
  :root { color-scheme: light only; supported-color-schemes: light; }
  @media (prefers-color-scheme: dark) {
    .digest-outer { background-color: #f4f4f5 !important; }
    .digest-card { background-color: #ffffff !important; }
    .digest-banner { background-color: #333333 !important; }
    .digest-banner-title { color: #ffffff !important; }
    .digest-banner-subtitle { color: #dbeafe !important; }
    .digest-section-header { color: #111111 !important; border-bottom-color: #cccccc !important; }
    .digest-row { border-bottom-color: #eeeeee !important; }
    .digest-company { color: #111111 !important; }
    .digest-separator { color: #666666 !important; }
    .digest-title { color: #333333 !important; }
    .digest-location { color: #6b7280 !important; }
    .digest-link { color: #e85a2e !important; }
    .digest-footer { background-color: #f9fafb !important; color: #9ca3af !important; border-top-color: #eeeeee !important; }
  }
`.trim();

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function groupPostingsByTitle(postings: JobPosting[]): Map<string, JobPosting[]> {
  const grouped = new Map<string, JobPosting[]>();

  for (const posting of postings) {
    const group = grouped.get(posting.searchedTitle) ?? [];
    group.push(posting);
    grouped.set(posting.searchedTitle, group);
  }

  return grouped;
}

function buildDigestText(industry: string, postings: JobPosting[]): string {
  const grouped = groupPostingsByTitle(postings);
  const count = postings.length;
  const lines: string[] = [
    `New ${industry} job matches`,
    `${count} new posting${count === 1 ? '' : 's'} found.`,
    '',
  ];

  for (const [searchedTitle, group] of [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    lines.push(searchedTitle);
    lines.push('-'.repeat(searchedTitle.length));
    for (const posting of group) {
      const companyName = posting.company?.name ?? 'Unknown company';
      lines.push(`• ${companyName} — ${posting.title}`);
      if (posting.location) lines.push(`  Location: ${posting.location}`);
      lines.push(`  ${posting.url}`);
    }
    lines.push('');
  }

  return lines.join('\n').trim();
}

function buildDigestHtml(industry: string, postings: JobPosting[]): string {
  const grouped = groupPostingsByTitle(postings);
  const count = postings.length;

  const sections = [...grouped.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([searchedTitle, group]) => {
      const rows = group
        .map((posting) => {
          const companyName = posting.company?.name ?? 'Unknown company';
          const locationLine = posting.location
            ? `<br><span class="digest-location" style="color:#6b7280;font-size:13px;">${escapeHtml(posting.location)}</span>`
            : '';
          return `
            <tr>
              <td class="digest-row" style="padding:12px 0;border-bottom:1px solid #eee;">
                <strong class="digest-company" style="color:#111;font-size:15px;">${escapeHtml(companyName)}</strong>
                <span class="digest-separator" style="color:#666;"> — </span>
                <span class="digest-title" style="color:#333;font-size:15px;">${escapeHtml(posting.title)}</span>
                ${locationLine}
                <br>
                <a href="${escapeHtml(posting.url)}" class="digest-link" style="color:#e85a2e;font-size:13px;text-decoration:none;font-family:${MONO_FONT};">
                  View posting →
                </a>
              </td>
            </tr>`;
        })
        .join('');

      return `
        <tr>
          <td class="digest-section-header" style="padding:24px 0 8px;font-size:18px;font-weight:600;color:#111;border-bottom:2px solid #cccccc;font-family:${MONO_FONT};">
            ${escapeHtml(searchedTitle)}
          </td>
        </tr>
        ${rows}`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="color-scheme" content="light only">
  <meta name="supported-color-schemes" content="light">
  <style>${DARK_MODE_STYLE}</style>
</head>
<body class="digest-outer" style="margin:0;padding:0;background:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" class="digest-outer" bgcolor="#f4f4f5" style="background:#f4f4f5;padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" class="digest-card" bgcolor="#ffffff" style="background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.1);">
          <tr>
            <td class="digest-banner" bgcolor="#333333" style="background:#333333;padding:24px 32px;">
              <h1 class="digest-banner-title" style="margin:0;color:#ffffff;font-size:22px;font-weight:600;">
                New ${escapeHtml(industry).toUpperCase()} matches
              </h1>
              <p class="digest-banner-subtitle" style="margin:8px 0 0;color:#dbeafe;font-size:14px;">
                ${count} new posting${count === 1 ? '' : 's'} found
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 32px 32px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                ${sections}
              </table>
            </td>
          </tr>
          <tr>
            <td class="digest-footer" bgcolor="#f9fafb" style="padding:16px 32px;background:#f9fafb;border-top:1px solid #eee;color:#9ca3af;font-size:12px;text-align:center;font-family:${MONO_FONT};">
              Sent by CareerQuery 🔎
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`.trim();
}

async function suppressIneligibleNotifications(cooldownDays: number): Promise<void> {
  const repo = await getRepository(JobPosting);
  const eligible = await findNotificationCandidates(cooldownDays);
  const eligibleIds = new Set(eligible.map((posting) => posting.id));

  const unnotified = await repo.find({
    where: { notifiedAt: IsNull() },
  });

  const suppressIds = unnotified
    .map((posting) => posting.id)
    .filter((id) => !eligibleIds.has(id));

  await suppressJobPostingsWithinCooldown(suppressIds);
}

export async function sendNotifications(config: AppConfig): Promise<number> {
  await suppressIneligibleNotifications(config.notificationCooldownDays);

  let candidates = await findNotificationCandidates(config.notificationCooldownDays);
  if (config.location) {
    candidates = candidates.filter((posting) =>
      matchesLocationFilter(posting, config.location!),
    );
  }

  const { reachable, unreachable } = await filterReachableJobPostings(candidates);
  candidates = reachable;

  for (const { item, check } of unreachable) {
    if (isDeadJobPostingUrl(check)) {
      await upsertDeadJobPosting({
        companyName: item.company?.name ?? 'Unknown company',
        title: item.title,
        url: item.url,
        industry: item.industry,
        searchedTitle: item.searchedTitle,
        location: item.location,
        httpStatusCode: check.statusCode!,
        failureReason: check.reason ?? `HTTP ${check.statusCode}`,
      });
    }
  }

  if (candidates.length === 0) return 0;

  if (unreachable.length > 0) {
    console.warn(
      `Skipped ${unreachable.length} notification candidate(s) with unreachable URLs:`,
      unreachable
        .map(({ item, check }) => `${item.url} (${check.reason ?? 'unreachable URL'})`)
        .join('; '),
    );
  }

  const resend = new Resend(config.resendApiKey);
  const html = buildDigestHtml(config.industry, candidates);
  const text = buildDigestText(config.industry, candidates);

  const { error } = await resend.emails.send({
    from: config.resendFromEmail,
    to: config.notificationEmail,
    subject: `${candidates.length} new ${config.industry} job${candidates.length === 1 ? '' : 's'} found`,
    html,
    text,
  });

  if (error) {
    throw new Error(`Resend failed: ${error.message}`);
  }

  await markJobPostingsNotified(candidates.map((posting) => posting.id));
  return candidates.length;
}
