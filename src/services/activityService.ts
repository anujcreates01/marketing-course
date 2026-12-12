import { getSupabaseClient } from '../lib/supabase';

export interface StoryViewReceipt {
  storyId: string;
  viewerProfileId: number;
  viewedAt: string;
}

export interface NomitaActivitySummary {
  shizukaLastSeenAt?: string;
  storyViews: Record<string, StoryViewReceipt>;
}

class ActivityService {
  async recordProfileVisit(profileId: number): Promise<void> {
    if (![0, 1].includes(profileId)) return;
    const now = new Date().toISOString();
    const { error } = await getSupabaseClient()
      .from('profile_activity')
      .upsert(
        { profile_id: profileId, last_seen_at: now, updated_at: now },
        { onConflict: 'profile_id' }
      );
    if (error) throw error;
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

    const viewsPromise = storyIds.length
      ? db
          .from('story_views')
          .select('story_id,viewer_profile_id,viewed_at')
          .eq('viewer_profile_id', 1)
          .in('story_id', storyIds)
      : Promise.resolve({ data: [], error: null });

    const [activityResult, viewsResult] = await Promise.all([activityPromise, viewsPromise]);
    if (activityResult.error) throw activityResult.error;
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
      storyViews,
    };
  }
}

export const activityService = new ActivityService();
