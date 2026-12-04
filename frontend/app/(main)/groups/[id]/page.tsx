'use client';

import React, { useEffect, useState } from 'react';
import { useGroupStore } from '@/store/useGroupStore';
import { useAuthStore } from '@/store/useAuthStore';
import { Avatar } from '@/components/ui/Avatar';
import { Users, Calendar, Loader2, ArrowLeft, Shield } from 'lucide-react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { GroupFeedInput } from '@/components/groups/GroupFeedInput';
import { cn, formatRelativeTime } from '@/lib/utils';

interface GroupPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default function GroupPage({ params }: GroupPageProps) {
  const unwrappedParams = React.use(params);
  const groupId = unwrappedParams.id;
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'posts' | 'events'>('posts');

  const {
    currentGroup,
    groupPosts,
    groupEvents,
    fetchGroup,
    fetchGroupPosts,
    fetchGroupEvents,
    joinGroup,
    leaveGroup,
    clearCurrentGroup,
    isLoading,
  } = useGroupStore();
  const currentUser = useAuthStore((state) => state.user);

  useEffect(() => {
    fetchGroup(groupId);
    fetchGroupPosts(groupId);
    fetchGroupEvents(groupId);
    return () => {
      clearCurrentGroup();
    };
  }, [groupId, fetchGroup, fetchGroupPosts, fetchGroupEvents, clearCurrentGroup]);

  if (isLoading && !currentGroup) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '100px 0' }}>
        <Loader2 className="animate-spin" size={32} color="var(--accent)" />
      </div>
    );
  }

  if (!currentGroup) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 24px' }}>
        <h1 style={{ color: 'var(--text-primary)', marginBottom: 12 }}>Community not found</h1>
        <button type="button" className="btn btn-cta btn-md" onClick={() => router.push('/groups')}>
          Back to Communities
        </button>
      </div>
    );
  }

  const isMember = Boolean(currentGroup.isMember);
  const isCreator = Boolean(currentUser?.id && currentGroup.creatorId === currentUser.id);

  return (
    <div>
      {/* Sticky Header */}
      <header className="x-sticky-header">
        <div className="x-header-bar" style={{ justifyContent: 'flex-start', gap: 20 }}>
          <button
            type="button"
            onClick={() => router.back()}
            className="modal-close"
            aria-label="Go back"
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 className="x-header-title">{currentGroup.title}</h1>
            <div className="x-header-subtitle">{currentGroup.memberCount} members</div>
          </div>
        </div>
      </header>

      {/* Edge-to-edge Community Banner & Bio */}
      <div style={{ borderBottom: '1px solid var(--border)' }}>
        <div
          style={{
            height: 150,
            background: 'var(--banner-gradient)',
          }}
        />
        <div style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
              {currentGroup.title}
            </h2>

            {isCreator ? (
              <span className="badge badge-primary badge-md" style={{ gap: 5 }}>
                <Shield size={13} />
                Admin
              </span>
            ) : isMember ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => leaveGroup(currentGroup.id)}
              >
                Joined
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-cta btn-sm"
                onClick={() => joinGroup(currentGroup.id)}
              >
                Join
              </button>
            )}
          </div>

          {currentGroup.description && (
            <p style={{ color: 'var(--text-primary)', fontSize: 15, margin: '10px 0 12px', lineHeight: 1.45 }}>
              {currentGroup.description}
            </p>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 14, color: 'var(--text-secondary)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Users size={15} />
              <strong style={{ color: 'var(--text-primary)' }}>{currentGroup.memberCount}</strong> Members
            </span>
            <span>·</span>
            <span>Created {new Date(currentGroup.createdAt).toLocaleDateString()}</span>
          </div>
        </div>
      </div>

      {/* X Tabs: Posts / Events */}
      <div className="x-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'posts'}
          onClick={() => setActiveTab('posts')}
          className={cn('x-tab', activeTab === 'posts' && 'x-tab-active')}
        >
          Posts ({groupPosts.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'events'}
          onClick={() => setActiveTab('events')}
          className={cn('x-tab', activeTab === 'events' && 'x-tab-active')}
        >
          Events ({groupEvents.length})
        </button>
      </div>

      {activeTab === 'posts' ? (
        !isMember ? (
          <div style={{ textAlign: 'center', padding: '56px 24px', color: 'var(--text-secondary)' }}>
            Join this community to view the feed and share posts.
          </div>
        ) : (
          <div>
            <GroupFeedInput groupId={groupId} />
            {groupPosts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '56px 24px', color: 'var(--text-secondary)' }}>
                No community posts yet. Start the conversation!
              </div>
            ) : (
              groupPosts.map((post) => (
                <article key={post.id} className="x-post">
                  <Link href={`/profile/${post.userId}`} style={{ flexShrink: 0 }}>
                    <Avatar size="md" name={post.userName} src={post.userAvatar} />
                  </Link>
                  <div className="x-post-body">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                      <Link
                        href={`/profile/${post.userId}`}
                        style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}
                      >
                        {post.userName}
                      </Link>
                      <span style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
                        · {formatRelativeTime(post.createdAt, false)}
                      </span>
                    </div>
                    <p
                      style={{
                        fontSize: 15,
                        color: 'var(--text-primary)',
                        lineHeight: 1.48,
                        margin: 0,
                        wordBreak: 'break-word',
                      }}
                    >
                      {post.content}
                    </p>
                    {post.imageUrl && (
                      <div
                        style={{
                          marginTop: 12,
                          borderRadius: 16,
                          overflow: 'hidden',
                          border: '1px solid var(--border)',
                        }}
                      >
                        <img
                          src={post.imageUrl}
                          alt="Community post attachment"
                          style={{ width: '100%', maxHeight: 420, objectFit: 'cover', display: 'block' }}
                        />
                      </div>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
        )
      ) : (
        <div>
          {groupEvents.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '56px 24px', color: 'var(--text-secondary)' }}>
              No upcoming events in this community.
            </div>
          ) : (
            groupEvents.map((event) => (
              <div key={event.id} className="x-post">
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    background: 'var(--accent-muted)',
                    color: 'var(--accent)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Calendar size={20} />
                </div>
                <div className="x-post-body">
                  <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 4px' }}>
                    {event.title}
                  </h3>
                  <div style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 600, marginBottom: 6 }}>
                    {new Date(event.eventDate).toLocaleString([], {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </div>
                  {event.description && (
                    <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>
                      {event.description}
                    </p>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
