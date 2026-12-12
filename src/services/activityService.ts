import { getSupabaseClient } from '../lib/supabase';

export interface StoryViewReceipt {
  storyId: string;
  viewerProfileId: number;
  viewedAt: string;
}

export interface ProfileVisitReceipt {
  id: number;
  visitedAt: string;
}

export interface NomitaActivitySummary {
  shizukaLastSeenAt?: string;
  recentVisits: ProfileVisitReceipt[];
  storyViews: Record<string, StoryViewReceipt>;
}

class ActivityService {
  async recordProfileVisit(profileId: number): Promise<void> {
    if (![0, 1].includes(profileId)) return;
    const now = new Date().toISOString();
    const db = getSupabaseClient();
    const [{ error: activityError }, { error: historyError }] = await Promise.all([
      db
        .from('profile_activity')
        .upsert(
          { profile_id: profileId, last_seen_at: now, updated_at: now },
          { onConflict: 'profile_id' }
        ),
      db
        .from('profile_visit_history')
        .insert({ profile_id: profileId, visited_at: now }),
    ]);
    if (activityError) throw activityError;
    if (historyError) throw historyError;
  }

  async markStoryViewed(storyId: string, viewerProfileId: number): Promise<void> {
    if (![0, 1].includes(viewerProfileId)) return;
    const { error } = await getSupabaseClient()
      .from('story_views')
      .upsert(
        {
          story_id: storyId,
          viewer_profile_id: viewerProfileId,
          viewed_at: new Date().toISOString(),
        },
        { onConflict: 'story_id,viewer_profile_id', ignoreDuplicates: true }
      );
    if (error) throw error;
  }

  async loadNomitaSummary(storyIds: string[]): Promise<NomitaActivitySummary> {
    const db = getSupabaseClient();

    const activityPromise = db
      .from('profile_activity')
      .select('last_seen_at')
      .eq('profile_id', 1)
      .maybeSingle();

    const visitsPromise = db
      .from('profile_visit_history')
      .select('id,visited_at')
      .eq('profile_id', 1)
      .order('visited_at', { ascending: false })
      .limit(20);

    const viewsPromise = storyIds.length
      ? db
          .from('story_views')
          .select('story_id,viewer_profile_id,viewed_at')
          .eq('viewer_profile_id', 1)
          .in('story_id', storyIds)
      : Promise.resolve({ data: [], error: null });

    const [activityResult, visitsResult, viewsResult] = await Promise.all([activityPromise, visitsPromise, viewsPromise]);
    if (activityResult.error) throw activityResult.error;
    if (visitsResult.error) throw visitsResult.error;
    if (viewsResult.error) throw viewsResult.error;

    const storyViews: Record<string, StoryViewReceipt> = {};
    for (const row of viewsResult.data ?? []) {
      storyViews[row.story_id] = {
        storyId: row.story_id,
        viewerProfileId: row.viewer_profile_id,
        viewedAt: row.viewed_at,
      };
    }

    return {
      shizukaLastSeenAt: activityResult.data?.last_seen_at ?? undefined,
      recentVisits: (visitsResult.data ?? []).map(row => ({
        id: row.id,
        visitedAt: row.visited_at,
      })),
      storyViews,
    };
  }
}

export const activityService = new ActivityService();
