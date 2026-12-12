import type { ProposalConfig } from './supabase/functions/_shared/config.ts';

export interface StoryEnv {
  /** Tracks offered in the music menu; an empty list hides the music control. */
  songs?: { title: string; url: string }[];
  mode?: 'demo' | 'public' | 'preview';
}

export function initClassicStory(cfg: ProposalConfig, env?: StoryEnv): void;
