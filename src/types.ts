export type { ThemeId } from './themes';
import type { ThemeId } from './themes';
export type TopicState = 'unexplored' | 'progress' | 'practiced' | 'strong' | 'revision';
export type Status = 'attempted' | 'solved_independent' | 'solved_hints' | 'viewed_solution' | 'mastered' | null;
export type Pub = 'draft' | 'published' | 'archived';

export interface PlatformStats { synced_at: string; matched: number; errors: Record<string, string>; leetcode?: { username: string; solved: Record<string, number>; topics: Record<string, number>; recent: number }; codeforces?: { handle: string; rating: number | null; rank: string | null; solved: number } }
export interface User { id: number; email: string; name: string; role: 'admin' | 'learner'; theme: ThemeId; reveal_minutes: number; reduced_motion: number; onboarded: number; college_id?: number | null; plan?: 'free' | 'premium'; unlocked?: string[]; email_verified?: number; ai_bonus?: number; ai_plus_until?: string | null; avatar?: string | null; avatar_deco?: string | null; avatar_title?: string | null; crest?: { a: string; b: string; m: string } | null; badge_label?: string | null; badge_icon?: string | null; badge_until?: string | null; premium_until?: string | null; lc_username?: string | null; cf_handle?: string | null; platform_stats?: PlatformStats | null }
export interface Topic {
  id: number; slug: string; name: string; description: string; ord: number; map_x: number; map_y: number; on_map: number;
  image_url?: string | null; archived: number; total: number; touched: number; solved: number; due: number; state: TopicState; n?: number;
}
export interface TopicLink { from_id: number; to_id: number; kind: string }
export interface Example { input: string; output: string; explain?: string }
export interface Question {
  id: number; title: string; source: string; source_id?: string; source_url?: string; difficulty: 'Easy' | 'Medium' | 'Hard';
  topic_id?: number; topic?: string; topic_slug?: string; related_topics: string[]; tags: string[]; statement: string; examples: Example[];
  constraints: string; io_desc: string; hints: string[]; approach: string; time_c: string; space_c: string;
  image_url?: string; image_alt?: string; image_place?: 'before' | 'after'; status: Pub; templates?: Record<string, string>; premium?: number; updated_at?: string; related?: { slug: string; name: string }[];
}
export interface Variant {
  id?: number; question_id?: number; title: string; scenario: string; statement: string; io_desc: string; examples: Example[];
  constraints: string; hints: string[]; image_url?: string; image_alt?: string; status: Pub; templates?: Record<string, string>;
}
export interface QuestionRow {
  id: number; title: string; difficulty: string; source: string; source_id?: string; tags: string[]; pub: Pub; updated_at: string;
  topic?: string; topic_slug?: string; status: Status; revision_due?: string; imported_accepted?: number; variant_count: number;
  variant_title?: string; revealed_at?: string; premium?: number;
}
export interface Notes { learned?: string; mistakes?: string; observation?: string; pattern?: string; remember?: string }
export interface Progress {
  code?: string | null; code_lang?: string | null;
  status: Status; notes: Notes; started_at?: string; revealed_at?: string; revision_due?: string; revision_interval: number; imported_accepted: number;
}
export interface Collection { id: number; name: string; description: string; archived: number; total?: number; solved?: number }
export interface Activity { id: number; kind: string; at: string; detail?: string; title?: string; question_id?: number; topic_name?: string; topic_slug?: string }
