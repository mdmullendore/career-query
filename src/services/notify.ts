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

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildDigestHtml(
  industry: string,
  postings: JobPosting[],
): string {
  const grouped = new Map<string, JobPosting[]>();

  for (const posting of postings) {
    const group = grouped.get(posting.searchedTitle) ?? [];
    group.push(posting);
    grouped.set(posting.searchedTitle, group);
  }

  const sections = [...grouped.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([searchedTitle, group]) => {
      const items = group
        .map((posting) => {
          const companyName = posting.company?.name ?? 'Unknown company';
          return `<li><strong>${escapeHtml(companyName)}</strong> — ${escapeHtml(posting.title)}<br><a href="${escapeHtml(posting.url)}">${escapeHtml(posting.url)}</a></li>`;
        })
        .join('');

      return `<h2>${escapeHtml(searchedTitle)}</h2><ul>${items}</ul>`;
    })
    .join('');

  return `
    <h1>New ${escapeHtml(industry)} job matches</h1>
    <p>${postings.length} new posting${postings.length === 1 ? '' : 's'} found.</p>
    ${sections}
  `.trim();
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

  const candidates = await findNotificationCandidates(config.notificationCooldownDays);
  if (candidates.length === 0) return 0;

  const resend = new Resend(config.resendApiKey);
  const html = buildDigestHtml(config.industry, candidates);

  const { error } = await resend.emails.send({
    from: config.resendFromEmail,
    to: config.notificationEmail,
    subject: `${candidates.length} new ${config.industry} job${candidates.length === 1 ? '' : 's'} found`,
    html,
  });

  if (error) {
    throw new Error(`Resend failed: ${error.message}`);
  }

  await markJobPostingsNotified(candidates.map((posting) => posting.id));
  return candidates.length;
}
