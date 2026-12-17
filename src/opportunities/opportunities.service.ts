import { inMarket } from './market';
import { titleFit } from './search';
import { searchFor, locations as splitLocations } from './search';
import { NotificationsService } from '../notifications/notifications.service';
import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JobOpportunityEntity } from '../database/entities/job-opportunity.entity';
import { OpportunityBookmarkEntity } from '../database/entities/opportunity-bookmark.entity';
import { JobPreferencesEntity } from '../database/entities/job-preferences.entity';
import type { ListOpportunitiesQuery } from './opportunities.dto';

type OpportunityData = {
  titleFit?: number;
  company: string;
  contractType: string;
  description: string;
  experienceLevel: string;
  id: string;
  location: string;
  postedAt: string;
  qualifications: string[];
  relatedTitles: string[];
  responsibilities: string[];
  salaryRange: { currency: string; maxAnnual: number; minAnnual: number };
  sourceUrl: string | null;
  active?: boolean;
  summary: string;
  skills: string[];
  title: string;
  workMode: string;
};

const sampleRoles: Array<Omit<OpportunityData, 'postedAt'>> = [
  [
    'demo-frontend-developer',
    'Frontend Developer',
    'Juniper Digital',
    'Remote · North America',
    'remote',
    'full-time',
    'mid',
    'USD',
    95000,
    135000,
    ['React', 'TypeScript', 'Accessibility'],
  ],
  [
    'demo-product-designer',
    'Product Designer',
    'Fieldnote Studio',
    'Toronto, Canada',
    'hybrid',
    'full-time',
    'mid',
    'CAD',
    85000,
    110000,
    ['Figma', 'Prototyping', 'User research'],
  ],
  [
    'demo-data-analyst',
    'Data Analyst',
    'Meridian Research',
    'Chicago, United States',
    'hybrid',
    'full-time',
    'entry',
    'USD',
    70000,
    92000,
    ['SQL', 'Python', 'Data visualization'],
  ],
  [
    'demo-backend-engineer',
    'Backend Engineer',
    'Stonebridge Cloud',
    'Vancouver, Canada',
    'remote',
    'contract',
    'senior',
    'CAD',
    120000,
    155000,
    ['Node.js', 'PostgreSQL', 'Cloud services'],
  ],
  [
    'demo-ux-designer',
    'UX Designer',
    'Brightpath Health',
    'London, United Kingdom',
    'on-site',
    'full-time',
    'mid',
    'GBP',
    55000,
    72000,
    ['Figma', 'Interaction design', 'Research'],
  ],
  [
    'demo-software-engineer',
    'Software Engineer',
    'Atlas Analytics',
    'Remote · North America',
    'remote',
    'full-time',
    'senior',
    'USD',
    125000,
    165000,
    ['TypeScript', 'React', 'APIs'],
  ],
  [
    'demo-qa-automation',
    'QA Automation Engineer',
    'Pinecone Digital',
    'Toronto, Canada',
    'hybrid',
    'contract',
    'mid',
    'CAD',
    90000,
    115000,
    ['Playwright', 'TypeScript', 'CI'],
  ],
  [
    'demo-ux-researcher',
    'UX Researcher',
    'Northstar Labs',
    'Remote · Europe',
    'remote',
    'part-time',
    'mid',
    'EUR',
    50000,
    68000,
    ['User interviews', 'Research synthesis', 'Usability testing'],
  ],
].map(
  ([
    id,
    title,
    company,
    location,
    workMode,
    contractType,
    experienceLevel,
    currency,
    minAnnual,
    maxAnnual,
    skills,
  ]) => ({
    company,
    contractType,
    description: `${title} role with ${company}. This illustrative sample listing is not a live job posting.`,
    experienceLevel,
    id,
    location,
    qualifications: [
      `Relevant experience as a ${title}.`,
      'Clear written and verbal communication.',
    ],
    relatedTitles: [title],
    responsibilities: [`Contribute to the ${title} team at ${company}.`],
    salaryRange: { currency, maxAnnual, minAnnual },
    sourceUrl: null,
    summary: `Illustrative ${title} opportunity at ${company}.`,
    skills,
    title,
    workMode,
  }),
) as Array<Omit<OpportunityData, 'postedAt'>>;

@Injectable()
export class OpportunitiesService implements OnModuleInit {
  constructor(
    private readonly alerts: NotificationsService,
    @InjectRepository(JobOpportunityEntity)
    private readonly opportunities: Repository<JobOpportunityEntity>,
    @InjectRepository(OpportunityBookmarkEntity)
    private readonly bookmarks: Repository<OpportunityBookmarkEntity>,
    @InjectRepository(JobPreferencesEntity)
    private readonly preferences: Repository<JobPreferencesEntity>,
  ) {}

  async onModuleInit(): Promise<void> {
    const records = sampleRoles.map((data, index) =>
      this.opportunities.create({
        data: {
          ...data,
          postedAt: new Date(Date.now() - index * 86400000).toISOString(),
        },
        id: data.id,
        isSample: true,
      }),
    );
    const existing = await this.opportunities.find({
      select: { id: true },
    });
    const existingIds = new Set(existing.map((record) => record.id));
    const missingRecords = records.filter(
      (record) => !existingIds.has(record.id),
    );
    if (missingRecords.length > 0) {
      await this.opportunities.save(missingRecords);
    }
  }

  async list(userId: string, query: ListOpportunitiesQuery) {
    const all = await this.opportunities.find({ order: { id: 'ASC' } });
    const preferences = await this.preferences.findOneBy({ userId });
    const savedPreferences = preferences?.data;
    const relevance = searchFor(query.query);
    const marked =
      query.bookmarked === 'true'
        ? new Set(await this.bookmarkIds(userId))
        : null;
    const preferred = query.preferred === 'true';
    const market = query.market ?? String(savedPreferences?.market ?? 'all');
    const scoped = all
      .filter(
        (row) =>
          row.data.active !== false &&
          (!marked || marked.has(row.id)) &&
          ((!preferred && query.live !== 'true') || !row.isSample),
      )
      .map((row) => row.data as unknown as OpportunityData)
      .filter(
        (item) =>
          market === 'all' || (item.sourceUrl && inMarket(item, market)),
      );
    const available = scoped
      .map((item) => ({ ...item, titleFit: titleFit(item, savedPreferences) }))
      .filter((item) => !preferred || item.titleFit > 0);
    const locations = Array.from(
      new Set(available.flatMap((item) => splitLocations(item.location))),
    ).sort();
    const filtered = available
      .filter(
        (item) =>
          (!query.location ||
            query.location === 'all' ||
            item.location === query.location ||
            splitLocations(item.location).includes(query.location)) &&
          (!query.workMode ||
            query.workMode === 'all' ||
            item.workMode === query.workMode) &&
          (!query.contractType ||
            query.contractType === 'all' ||
            item.contractType === query.contractType) &&
          (!query.experienceLevel ||
            query.experienceLevel === 'all' ||
            item.experienceLevel === query.experienceLevel),
      )
      .map((item) => ({ item, rank: relevance(item) }))
      .filter((row) => row.rank >= 0)
      .map((row) => ({
        ...row,
        fit:
          savedPreferences && query.sortBy === 'match'
            ? this.score(row.item, savedPreferences)
            : 0,
      }))
      .sort((a, b) => {
        const newest = b.item.postedAt.localeCompare(a.item.postedAt);
        const primary =
          query.sortBy === 'company'
            ? a.item.company.localeCompare(b.item.company)
            : query.sortBy === 'newest'
              ? newest
              : 0;
        return (
          primary ||
          b.rank - a.rank ||
          (preferred ? b.item.titleFit - a.item.titleFit : 0) ||
          b.fit - a.fit ||
          Number(!!b.item.sourceUrl) - Number(!!a.item.sourceUrl) ||
          newest ||
          a.item.id.localeCompare(b.item.id)
        );
      })
      .map((row) => row.item);
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 6, 50);
    return {
      items: filtered.slice((page - 1) * limit, page * limit),
      limit,
      page,
      total: filtered.length,
      market,
      marketTotal: scoped.length,
      locations,
    };
  }

  async get(id: string, userId?: string): Promise<OpportunityData> {
    const record = await this.opportunities.findOneBy({ id });
    if (!record || record.data.active === false) {
      throw new NotFoundException('Opportunity not found.');
    }
    const item = record.data as unknown as OpportunityData;
    if (!userId) return item;
    const prefs = await this.preferences.findOneBy({ userId });
    return { ...item, titleFit: titleFit(item, prefs?.data) };
  }

  async match(userId: string, id: string) {
    const opportunity = await this.get(id);
    const preferences = await this.preferences.findOneBy({ userId });
    if (!preferences) {
      return { criteria: [], score: null };
    }
    return this.analyze(opportunity, preferences.data);
  }
  private analyze(opportunity: OpportunityData, data: Record<string, unknown>) {
    const range = data.salaryRange as {
      minAnnual: number | null;
      maxAnnual: number | null;
    };
    const active: Record<string, boolean> = {
      roleTitle: !!(data.jobTitles as string[]).length,
      location: !!(data.locations as string[]).length,
      contractType:
        opportunity.contractType !== 'unknown' &&
        !!(data.contractTypes as string[]).length,
      workMode:
        opportunity.workMode !== 'unknown' &&
        !!(data.workModes as string[]).length,
      experienceLevel:
        opportunity.experienceLevel !== 'unknown' &&
        data.experienceLevel !== 'any',
      salaryRange:
        !!opportunity.salaryRange &&
        (range.minAnnual !== null || range.maxAnnual !== null),
    };

    const criteria = [
      {
        id: 'roleTitle',
        label: 'Role title',
        weight: 30,
        matches: (opportunity.titleFit ?? titleFit(opportunity, data)) > 0,
      },
      {
        id: 'location',
        label: 'Location',
        weight: 20,
        matches:
          (data.locations as string[]).length === 0 ||
          (data.locations as string[]).some((location) =>
            opportunity.location.toLowerCase().includes(location.toLowerCase()),
          ),
      },
      {
        id: 'contractType',
        label: 'Contract type',
        weight: 15,
        matches:
          (data.contractTypes as string[]).length === 0 ||
          (data.contractTypes as string[]).includes(opportunity.contractType),
      },
      {
        id: 'experienceLevel',
        label: 'Experience level',
        weight: 10,
        matches:
          data.experienceLevel === 'any' ||
          data.experienceLevel === opportunity.experienceLevel,
      },
      {
        id: 'workMode',
        label: 'Work mode',
        weight: 15,
        matches:
          (data.workModes as string[]).length === 0 ||
          (data.workModes as string[]).includes(opportunity.workMode),
      },
      {
        id: 'salaryRange',
        label: 'Salary range',
        weight: 10,
        matches: this.salaryMatches(opportunity, data),
      },
    ].filter((c) => active[c.id]);
    const total = criteria.reduce((sum, c) => sum + c.weight, 0);
    const score = criteria.reduce(
      (sum, item) => sum + (item.matches ? item.weight : 0),
      0,
    );
    return {
      criteria: criteria.map((item) => ({
        ...item,
        explanation: item.matches
          ? 'This sample role matches your saved preferences.'
          : 'This sample role does not match this saved preference.',
      })),
      score: total ? Math.round((score * 100) / total) : null,
    };
  }

  async bookmarkIds(userId: string): Promise<string[]> {
    const rows = await this.bookmarks.find({
      where: { userId },
      order: { createdAt: 'ASC' },
    });
    return rows.map((row) => row.opportunityId);
  }

  async bookmark(
    userId: string,
    opportunityId: string,
  ): Promise<{ success: true }> {
    await this.get(opportunityId);
    const result = await this.bookmarks
      .createQueryBuilder()
      .insert()
      .values({ userId, opportunityId })
      .orIgnore()
      .returning('*')
      .execute();
    if (result.raw.length)
      await this.alerts.createIfEnabled(
        userId,
        'job',
        'Opportunity saved',
        'A role was added to your bookmarks.',
      );
    return { success: true };
  }

  async unbookmark(
    userId: string,
    opportunityId: string,
  ): Promise<{ success: true }> {
    await this.bookmarks.delete({ userId, opportunityId });
    return { success: true };
  }

  private score(
    opportunity: OpportunityData,
    data: Record<string, unknown>,
  ): number {
    return this.analyze(opportunity, data).score ?? 0;
  }

  private salaryMatches(
    opportunity: OpportunityData,
    preferences: Record<string, unknown>,
  ): boolean {
    const salaryRange = preferences.salaryRange as {
      currency: string;
      maxAnnual: number | null;
      minAnnual: number | null;
    };
    return (
      !!opportunity.salaryRange &&
      salaryRange.currency === opportunity.salaryRange.currency &&
      (salaryRange.minAnnual === null ||
        opportunity.salaryRange.maxAnnual >= salaryRange.minAnnual) &&
      (salaryRange.maxAnnual === null ||
        opportunity.salaryRange.minAnnual <= salaryRange.maxAnnual)
    );
  }
}
