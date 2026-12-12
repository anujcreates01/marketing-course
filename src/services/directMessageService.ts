import { getSupabaseClient } from '../lib/supabase';

export interface DirectMessage {
  id: number;
  senderProfileId: number;
  recipientProfileId: number;
  body: string;
  createdAt: string;
  readAt?: string;
}

type DirectMessageRow = {
  id: number;
  sender_profile_id: number;
  recipient_profile_id: number;
  body: string;
  created_at: string;
  read_at: string | null;
};

class DirectMessageService {
  async loadConversation(): Promise<DirectMessage[]> {
    const { data, error } = await getSupabaseClient()
      .from('direct_messages')
      .select('*')
      .order('created_at', { ascending: true })
      .limit(500);
    if (error) throw error;
    return (data ?? []).map((row: DirectMessageRow) => ({
      id: row.id,
      senderProfileId: row.sender_profile_id,
      recipientProfileId: row.recipient_profile_id,
      body: row.body,
      createdAt: row.created_at,
      readAt: row.read_at ?? undefined,
    }));
  }

  async send(senderProfileId: number, body: string): Promise<DirectMessage> {
    const clean = body.trim();
    if (!clean) throw new Error('Message cannot be empty.');
    const recipientProfileId = senderProfileId === 0 ? 1 : 0;

    const { data, error } = await getSupabaseClient()
      .from('direct_messages')
      .insert({
        sender_profile_id: senderProfileId,
        recipient_profile_id: recipientProfileId,
        body: clean.slice(0, 2000),
      })
      .select('*')
      .single();
    if (error) throw error;

    const row = data as DirectMessageRow;
    return {
      id: row.id,
      senderProfileId: row.sender_profile_id,
      recipientProfileId: row.recipient_profile_id,
      body: row.body,
      createdAt: row.created_at,
      readAt: row.read_at ?? undefined,
    };
  }

  async markInboxRead(profileId: number): Promise<void> {
    const { error } = await getSupabaseClient()
      .from('direct_messages')
      .update({ read_at: new Date().toISOString() })
      .eq('recipient_profile_id', profileId)
      .is('read_at', null);
    if (error) throw error;
  }

  async unreadCount(profileId: number): Promise<number> {
    const { count, error } = await getSupabaseClient()
      .from('direct_messages')
      .select('id', { count: 'exact', head: true })
      .eq('recipient_profile_id', profileId)
      .is('read_at', null);
    if (error) throw error;
    return count ?? 0;
  }
}

export const directMessageService = new DirectMessageService();
