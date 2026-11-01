import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { configured, sharedEmail, supabase } from './supabase'

type Profile = { id: string; display_name: string; slug: string; accent: string }
type Post = { id: string; profile_id: string; body: string; created_at: string }
type Comment = { id: string; post_id: string; profile_id: string; body: string; created_at: string }
type Reaction = { id: string; post_id: string; profile_id: string; emoji: string }

function Icon({ name, size = 20 }: { name: 'spark' | 'book' | 'arrow' | 'heart' | 'send' | 'exit' | 'back' | 'moon'; size?: number }) {
  const paths = {
    spark: <><path d="m12 2 1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2Z" /><path d="m19 17 .6 1.4L21 19l-1.4.6L19 21l-.6-1.4L17 19l1.4-.6L19 17Z" /></>,
    book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5v-12Z" /><path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20" /><path d="M8 7h8M8 10h6" /></>,
    arrow: <><path d="M4 12h16m-6-6 6 6-6 6" /></>,
    heart: <path d="M20.8 8.6c0 4.5-8.8 10.2-8.8 10.2S3.2 13.1 3.2 8.6a4.6 4.6 0 0 1 8.8-1.8 4.6 4.6 0 0 1 8.8 1.8Z" />,
    send: <><path d="m21 3-8.7 18-2.5-7.8L2 10.7 21 3Z" /><path d="m21 3-11.2 10.2" /></>,
    exit: <><path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5" /><path d="M14 8l4 4-4 4M8 12h10" /></>,
    back: <><path d="m14 6-6 6 6 6" /><path d="M9 12h12" /></>,
    moon: <path d="M20 15.8A8.5 8.5 0 0 1 8.2 4 8.5 8.5 0 1 0 20 15.8Z" />,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

const friendlyDate = (value: string) => new Intl.DateTimeFormat('en', { month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(value))
const initials = (name: string) => name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()

function Unlock({ onUnlock }: { onUnlock: (password: string) => Promise<void> }) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!password.trim()) return
    setBusy(true)
    setError('')
    try { await onUnlock(password) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to unlock. Please try again.') }
    finally { setBusy(false); setPassword('') }
  }

  return <main className="unlock-page">
    <div className="ambient ambient-one" /><div className="ambient ambient-two" />
    <div className="unlock-card">
      <div className="unlock-mark" aria-hidden="true"><Icon name="spark" size={28} /></div>
      <h1>Marketing Course</h1>
      <form onSubmit={submit}>
        <label className="sr-only" htmlFor="password">Enter Password</label>
        <input id="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter Password" required />
        <button type="submit" disabled={busy}>{busy ? 'Unlocking…' : 'Unlock'} <Icon name="arrow" size={18} /></button>
      </form>
      {error && <p className="unlock-error" role="alert">{error}</p>}
    </div>
  </main>
}

function ProfilePicker({ profiles, onSelect, onSignOut, error }: { profiles: Profile[]; onSelect: (profile: Profile) => void; onSignOut: () => void; error: string }) {
  return <main className="picker-page">
    <div className="picker-top"><span className="brand-small"><Icon name="spark" size={19} /> Marketing Course</span><button className="text-button" onClick={onSignOut}><Icon name="exit" size={17} /> Sign out</button></div>
    <div className="picker-content"><div className="eyebrow">OUR PRIVATE SPACE</div><h1>Who’s here today?</h1><p>Choose your place in the story.</p>
      <div className="profile-grid">{profiles.map((profile) => <button className="profile-card" key={profile.id} onClick={() => onSelect(profile)}>
        <div className="profile-avatar" style={{ backgroundColor: profile.accent }}>{initials(profile.display_name)}</div>
        <span>{profile.display_name}</span><Icon name="arrow" size={20} />
      </button>)}</div>
      {profiles.length === 0 && <p className="notice" role="status">No display profiles are available. Apply the migration and verify this account is the approved Auth user.</p>}
      {error && <p className="notice" role="alert">{error}</p>}
    </div>
    <div className="picker-footer" aria-hidden="true"><Icon name="moon" size={17} /></div>
  </main>
}

function Journal({ profile, profiles, posts, comments, reactions, loading, error, onPost, onComment, onReact, onSwitch, onSignOut }: {
  profile: Profile; profiles: Profile[]; posts: Post[]; comments: Comment[]; reactions: Reaction[]; loading: boolean; error: string;
  onPost: (body: string) => Promise<void>; onComment: (postId: string, body: string) => Promise<void>; onReact: (postId: string) => Promise<void>; onSwitch: () => void; onSignOut: () => void
}) {
  const [draft, setDraft] = useState('')
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [localError, setLocalError] = useState('')
  const profileFor = (id: string) => profiles.find((item) => item.id === id)

  async function publish(event: FormEvent) {
    event.preventDefault()
    if (!draft.trim()) return
    setBusy(true); setLocalError('')
    try { await onPost(draft.trim()); setDraft('') } catch (cause) { setLocalError(cause instanceof Error ? cause.message : 'Could not save entry.') }
    finally { setBusy(false) }
  }
  async function comment(event: FormEvent, postId: string) {
    event.preventDefault()
    const body = commentDrafts[postId]?.trim()
    if (!body) return
    setLocalError('')
    try { await onComment(postId, body); setCommentDrafts((current) => ({ ...current, [postId]: '' })) }
    catch (cause) { setLocalError(cause instanceof Error ? cause.message : 'Could not save comment.') }
  }

  return <div className="journal-shell">
    <aside className="sidebar">
      <div className="sidebar-brand"><span className="brand-icon"><Icon name="spark" size={22} /></span><span>Marketing<br />Course</span></div>
      <nav aria-label="Journal"><span className="nav-active"><Icon name="book" size={20} /> Our journal</span></nav>
      <div className="sidebar-bottom"><div className="sidebar-profile"><div className="tiny-avatar" style={{ backgroundColor: profile.accent }}>{initials(profile.display_name)}</div><div><strong>{profile.display_name}</strong><small>Writing as you</small></div></div><button onClick={onSwitch}><Icon name="back" size={18} /> Switch profile</button><button onClick={onSignOut}><Icon name="exit" size={18} /> Sign out</button></div>
    </aside>
    <main className="journal-main">
      <header className="mobile-header"><span className="brand-small"><Icon name="spark" size={18} /> Marketing Course</span><button className="text-button" onClick={onSwitch}>Switch profile</button></header>
      <div className="journal-content"><div className="journal-heading"><div><div className="eyebrow">A SPACE JUST FOR US</div><h1>Our journal<span className="period">.</span></h1><p>Little moments, kept close.</p></div><div className="heading-spark" aria-hidden="true"><Icon name="spark" size={38} /></div></div>
        <form className="composer" onSubmit={publish}><div className="composer-top"><div className="tiny-avatar" style={{ backgroundColor: profile.accent }}>{initials(profile.display_name)}</div><span>Write a little something...</span></div><label className="sr-only" htmlFor="new-entry">New journal entry</label><textarea id="new-entry" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="What would you like to remember?" rows={4} maxLength={10000} /><div className="composer-actions"><span>Only the two of us can see this</span><button disabled={busy || !draft.trim()} type="submit">{busy ? 'Saving…' : 'Post entry'} <Icon name="arrow" size={17} /></button></div></form>
        {(error || localError) && <p className="notice" role="alert">{error || localError}</p>}
        <div className="feed-label"><span>RECENT ENTRIES</span><div /></div>
        {loading ? <p className="empty-feed">Opening our journal…</p> : posts.length === 0 ? <div className="empty-feed"><Icon name="book" size={30} /><h2>A blank page, full of possibility.</h2><p>Write the first memory above.</p></div> : <div className="posts">{posts.map((post) => {
          const author = profileFor(post.profile_id)
          const postComments = comments.filter((item) => item.post_id === post.id)
          const hearts = reactions.filter((item) => item.post_id === post.id && item.emoji === 'heart')
          const loved = hearts.some((item) => item.profile_id === profile.id)
          return <article className="post-card" key={post.id}><div className="post-author"><div className="tiny-avatar" style={{ backgroundColor: author?.accent || '#9b9b9b' }}>{initials(author?.display_name || '?')}</div><div><strong>{author?.display_name || 'A journal writer'}</strong><time dateTime={post.created_at}>{friendlyDate(post.created_at)}</time></div></div><p className="post-body">{post.body}</p><div className="post-actions"><button className={loved ? 'loved' : ''} onClick={() => onReact(post.id).catch((cause) => setLocalError(cause instanceof Error ? cause.message : 'Could not update reaction.'))} aria-label={loved ? 'Remove heart' : 'Add heart'}><Icon name="heart" size={18} /> {hearts.length || 'Like'}</button><span>{postComments.length} {postComments.length === 1 ? 'comment' : 'comments'}</span></div>
            {postComments.length > 0 && <div className="comments">{postComments.map((item) => { const writer = profileFor(item.profile_id); return <div className="comment" key={item.id}><div className="tiny-avatar" style={{ backgroundColor: writer?.accent || '#9b9b9b' }}>{initials(writer?.display_name || '?')}</div><div><strong>{writer?.display_name || 'A journal writer'}</strong><span>{item.body}</span></div></div> })}</div>}
            <form className="comment-form" onSubmit={(event) => comment(event, post.id)}><label className="sr-only" htmlFor={`comment-${post.id}`}>Add a comment</label><input id={`comment-${post.id}`} placeholder="Leave a little note..." maxLength={3000} value={commentDrafts[post.id] || ''} onChange={(event) => setCommentDrafts((current) => ({ ...current, [post.id]: event.target.value }))} /><button aria-label="Post comment" disabled={!commentDrafts[post.id]?.trim()}><Icon name="send" size={17} /></button></form>
          </article>
        })}</div>}
      </div>
    </main>
  </div>
}

function RealApp() {
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [activeProfile, setActiveProfile] = useState<Profile | null>(null)
  const [posts, setPosts] = useState<Post[]>([])
  const [comments, setComments] = useState<Comment[]>([])
  const [reactions, setReactions] = useState<Reaction[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!supabase) { setAuthReady(true); return }
    const client = supabase
    client.auth.getSession().then(({ data }) => { setSession(data.session); setAuthReady(true) }).catch(() => setAuthReady(true))
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, nextSession) => { setSession(nextSession); setAuthReady(true) })
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session || !supabase) { setProfiles([]); setActiveProfile(null); return }
    const client = supabase
    let cancelled = false
    client.from('profiles').select('id,display_name,slug,accent').order('slug').then(({ data, error: queryError }) => {
      if (cancelled) return
      setError(queryError?.message || '')
      setProfiles((data || []) as Profile[])
    })
    return () => { cancelled = true }
  }, [session])

  const loadJournal = useCallback(async () => {
    if (!supabase) return
    setLoading(true); setError('')
    const [postResult, commentResult, reactionResult] = await Promise.all([
      supabase.from('posts').select('id,profile_id,body,created_at').order('created_at', { ascending: false }),
      supabase.from('comments').select('id,post_id,profile_id,body,created_at').order('created_at'),
      supabase.from('reactions').select('id,post_id,profile_id,emoji'),
    ])
    const problem = postResult.error || commentResult.error || reactionResult.error
    setError(problem?.message || '')
    if (!problem) { setPosts((postResult.data || []) as Post[]); setComments((commentResult.data || []) as Comment[]); setReactions((reactionResult.data || []) as Reaction[]) }
    setLoading(false)
  }, [])

  useEffect(() => { if (activeProfile) void loadJournal() }, [activeProfile, loadJournal])

  async function unlock(password: string) {
    if (!configured || !supabase || !sharedEmail) throw new Error('Supabase configuration is missing. Add the values from .env.example to a local .env file.')
    const { error: authError } = await supabase.auth.signInWithPassword({ email: sharedEmail, password })
    if (authError) throw new Error('Unable to unlock. Check the password and try again.')
  }
  async function signOut() { await supabase?.auth.signOut(); setActiveProfile(null) }
  async function addPost(body: string) {
    if (!supabase || !activeProfile) return
    const { error: writeError } = await supabase.from('posts').insert({ profile_id: activeProfile.id, body })
    if (writeError) throw writeError
    await loadJournal()
  }
  async function addComment(postId: string, body: string) {
    if (!supabase || !activeProfile) return
    const { error: writeError } = await supabase.from('comments').insert({ post_id: postId, profile_id: activeProfile.id, body })
    if (writeError) throw writeError
    await loadJournal()
  }
  async function toggleReaction(postId: string) {
    if (!supabase || !activeProfile) return
    const existing = reactions.find((item) => item.post_id === postId && item.profile_id === activeProfile.id && item.emoji === 'heart')
    const { error: writeError } = existing ? await supabase.from('reactions').delete().eq('id', existing.id) : await supabase.from('reactions').insert({ post_id: postId, profile_id: activeProfile.id, emoji: 'heart' })
    if (writeError) throw writeError
    await loadJournal()
  }

  if (!authReady) return <div className="boot-screen" aria-label="Loading"><Icon name="spark" size={27} /></div>
  if (!session) return <Unlock onUnlock={unlock} />
  if (!activeProfile) return <ProfilePicker profiles={profiles} onSelect={setActiveProfile} onSignOut={signOut} error={error} />
  return <Journal profile={activeProfile} profiles={profiles} posts={posts} comments={comments} reactions={reactions} loading={loading} error={error} onPost={addPost} onComment={addComment} onReact={toggleReaction} onSwitch={() => setActiveProfile(null)} onSignOut={signOut} />
}

// The preview is deliberately in memory and is omitted from production builds.
const mockPreview = import.meta.env.DEV && import.meta.env.VITE_MOCK_PREVIEW === 'true'
const mockProfiles: Profile[] = [
  { id: 'mock-one', slug: 'profile-one', display_name: 'Profile One', accent: '#9AAE9A' },
  { id: 'mock-two', slug: 'profile-two', display_name: 'Profile Two', accent: '#D0A995' },
]

function MockPreview() {
  const [unlocked, setUnlocked] = useState(false)
  const [activeProfile, setActiveProfile] = useState<Profile | null>(null)
  const [posts, setPosts] = useState<Post[]>([])
  const [comments, setComments] = useState<Comment[]>([])
  const [reactions, setReactions] = useState<Reaction[]>([])

  async function addPost(body: string) {
    if (!activeProfile) return
    setPosts((current) => [{ id: crypto.randomUUID(), profile_id: activeProfile.id, body, created_at: new Date().toISOString() }, ...current])
  }
  async function addComment(postId: string, body: string) {
    if (!activeProfile) return
    setComments((current) => [...current, { id: crypto.randomUUID(), post_id: postId, profile_id: activeProfile.id, body, created_at: new Date().toISOString() }])
  }
  async function toggleReaction(postId: string) {
    if (!activeProfile) return
    const existing = reactions.find((item) => item.post_id === postId && item.profile_id === activeProfile.id && item.emoji === 'heart')
    setReactions((current) => existing ? current.filter((item) => item.id !== existing.id) : [...current, { id: crypto.randomUUID(), post_id: postId, profile_id: activeProfile.id, emoji: 'heart' }])
  }

  return <div className="mock-preview">
    <div className="mock-ribbon" role="status">MOCK PREVIEW · Local demo data · No Supabase connection</div>
    {!unlocked ? <Unlock onUnlock={async () => { setUnlocked(true) }} />
      : !activeProfile ? <ProfilePicker profiles={mockProfiles} onSelect={setActiveProfile} onSignOut={() => setUnlocked(false)} error="" />
        : <Journal profile={activeProfile} profiles={mockProfiles} posts={posts} comments={comments} reactions={reactions} loading={false} error="" onPost={addPost} onComment={addComment} onReact={toggleReaction} onSwitch={() => setActiveProfile(null)} onSignOut={() => { setActiveProfile(null); setUnlocked(false) }} />}
  </div>
}

export default function App() {
  return mockPreview ? <MockPreview /> : <RealApp />
}
