import type { GuidanceArticle, GuidanceCategory, PetSpecies } from '../types';
import raw from './offlinePetCareContent.json';

type FirstAidItem = {
  id: string;
  title: string;
  species?: string[];
  severity?: 'low' | 'high' | 'critical';
  signs?: string[];
  steps?: string[];
  commonHazards?: string[];
  whenToSeekVet?: string;
};

const content = raw as {
  meta: { disclaimer: string; lastVerified: string };
  firstAid: FirstAidItem[];
  vaccinationSchedule: {
    source: string;
    generalPrinciple: string;
    dogs: { coreDiseases: string[]; puppySeries: string; booster1: string; adultRevaccination: string; regionalNote: string };
    cats: { coreDiseases: string[]; kittenSeries: string; booster1: string; adultRevaccination: string };
    rabiesNote: string;
  };
  dailyCareGuidelines: {
    nutritionBasics: string[];
    groomingHygiene: string[];
    generalWellnessSigns: { healthy: string[]; warningSignsToWatchFor: string[] };
  };
  petFirstAidKitChecklist: string[];
};

function asSpecies(value?: string[]): PetSpecies[] | undefined {
  if (!value?.length) return undefined;
  return value.filter((item): item is PetSpecies =>
    item === 'dog' || item === 'cat' || item === 'bird' || item === 'rabbit' || item === 'other',
  );
}

function linesToBody(lines: string[]) {
  return lines.filter(Boolean).join('\n');
}

function firstAidArticle(item: FirstAidItem): GuidanceArticle {
  const steps = item.steps ?? [];
  return {
    id: item.id,
    category: 'first-aid',
    title: item.title,
    summary: item.whenToSeekVet ?? 'Follow these first-aid steps, then contact a veterinarian.',
    body: linesToBody([
      steps.length ? `What to do:\n${steps.map((step, index) => `${index + 1}. ${step}`).join('\n')}` : '',
      item.whenToSeekVet ? `When to seek a vet:\n${item.whenToSeekVet}` : '',
    ]),
    species: asSpecies(item.species),
    emergency: item.severity === 'critical' || item.severity === 'high',
    bundled: true,
    severity: item.severity,
    signs: item.signs,
    steps,
    hazards: item.commonHazards,
    whenToSeekVet: item.whenToSeekVet,
  };
}

function listArticle(
  id: string,
  category: GuidanceCategory,
  title: string,
  summary: string,
  bullets: string[],
  extra?: string,
): GuidanceArticle {
  return {
    id,
    category,
    title,
    summary,
    body: linesToBody([extra ?? '', bullets.map((item) => `• ${item}`).join('\n')]),
    bundled: true,
    steps: bullets,
  };
}

const vax = content.vaccinationSchedule;
const daily = content.dailyCareGuidelines;

export const OFFLINE_GUIDANCE_DISCLAIMER = content.meta.disclaimer;
export const OFFLINE_GUIDANCE_VERIFIED = content.meta.lastVerified;

export const bundledGuidanceArticles: GuidanceArticle[] = [
  ...content.firstAid.map(firstAidArticle),
  listArticle(
    'vc_dogs',
    'vaccination',
    'Core vaccines for dogs',
    'WSAVA 2024 puppy series, boosters, and adult timing.',
    [
      `Core diseases: ${vax.dogs.coreDiseases.join(', ')}`,
      vax.dogs.puppySeries,
      vax.dogs.booster1,
      vax.dogs.adultRevaccination,
      vax.dogs.regionalNote,
    ],
    vax.generalPrinciple,
  ),
  listArticle(
    'vc_cats',
    'vaccination',
    'Core vaccines for cats',
    'WSAVA 2024 kitten series, boosters, and adult timing.',
    [
      `Core diseases: ${vax.cats.coreDiseases.join(', ')}`,
      vax.cats.kittenSeries,
      vax.cats.booster1,
      vax.cats.adultRevaccination,
    ],
    vax.generalPrinciple,
  ),
  {
    id: 'vc_rabies',
    category: 'vaccination',
    title: 'Rabies vaccination',
    summary: 'Timing follows local law. Rabies remains a public-health risk in Pakistan.',
    body: vax.rabiesNote,
    bundled: true,
    emergency: false,
  },
  listArticle(
    'dc_nutrition',
    'nutrition',
    'Nutrition basics',
    'Age-appropriate food, water, toxic foods, and meal timing.',
    daily.nutritionBasics,
  ),
  listArticle(
    'dc_grooming',
    'pet-care',
    'Grooming and hygiene',
    'Brushing, bathing, nails, ears, and dental care.',
    daily.groomingHygiene,
  ),
  {
    id: 'dc_wellness',
    category: 'wellness',
    title: 'Healthy signs vs warning signs',
    summary: 'What looks normal, and what should send you to a veterinarian.',
    body: linesToBody([
      'Healthy signs:',
      ...daily.generalWellnessSigns.healthy.map((item) => `• ${item}`),
      'Warning signs to watch for:',
      ...daily.generalWellnessSigns.warningSignsToWatchFor.map((item) => `• ${item}`),
    ]),
    bundled: true,
    signs: daily.generalWellnessSigns.warningSignsToWatchFor,
  },
  listArticle(
    'dc_first_aid_kit',
    'first-aid',
    'Pet first-aid kit',
    'Keep these items ready at home and in the car.',
    content.petFirstAidKitChecklist,
  ),
];

export function mergeGuidance(remote: GuidanceArticle[] = []): GuidanceArticle[] {
  const bundledIds = new Set(bundledGuidanceArticles.map((item) => item.id));
  const extras = remote.filter((item) => !bundledIds.has(item.id) && !item.id.startsWith('guide-'));
  return [...bundledGuidanceArticles, ...extras];
}
