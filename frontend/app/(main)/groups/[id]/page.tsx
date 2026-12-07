'use client';

import React, { useEffect, useState } from 'react';
import { useGroupStore, EventRsvpStatus } from '@/store/useGroupStore';
import { useAuthStore } from '@/store/useAuthStore';
import { Avatar } from '@/components/ui/Avatar';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FilterPillBar, EmptyState } from '@/components/ui/PagePrimitives';
import { GroupDetailSkeleton } from '@/components/skeletons/PageSkeletons';
import { useToast } from '@/components/ui/Toast';
import {
  Users,
  Calendar,
  ArrowLeft,
  Shield,
  Plus,
  Trash2,
  Lock,
  Check,
  HelpCircle,
  X,
  MessageSquare,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { GroupFeedInput } from '@/components/groups/GroupFeedInput';
import { formatRelativeTime } from '@/lib/utils';

interface GroupPageProps {
  params: Promise<{
    id: string;
  }>;
}

type GroupTab = 'posts' | 'events' | 'members';

export default function GroupPage({ params }: GroupPageProps) {
  const unwrappedParams = React.use(params);
  const groupId = unwrappedParams.id;
  const router = useRouter();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<GroupTab>('posts');
  const [membershipBusy, setMembershipBusy] = useState(false);
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);
  const [rsvpBusyId, setRsvpBusyId] = useState<string | null>(null);

  // Create event modal state
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [eventTitle, setEventTitle] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [eventDescription, setEventDescription] = useState('');
  const [eventError, setEventError] = useState('');
  const [isCreatingEvent, setIsCreatingEvent] = useState(false);

  const {
    currentGroup,
    groupPosts,
    groupEvents,
    groupMembers,
    fetchGroup,
    fetchGroupPosts,
    deleteGroupPost,
    fetchGroupEvents,
    createGroupEvent,
    respondToEvent,
    fetchGroupMembers,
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
    fetchGroupMembers(groupId);
    return () => {
      clearCurrentGroup();
    };
  }, [
    groupId,
    fetchGroup,
    fetchGroupPosts,
    fetchGroupEvents,
    fetchGroupMembers,
    clearCurrentGroup,
  ]);

  if (isLoading && !currentGroup) {
    return <GroupDetailSkeleton />;
  }

  if (!currentGroup) {
    return (
      <div>
        <header className="x-sticky-header">
          <div className="x-header-bar" style={{ justifyContent: 'flex-start', gap: 16 }}>
            <button
              type="button"
              onClick={() => router.push('/groups')}
              className="modal-close"
              aria-label="Back to Communities"
            >
              <ArrowLeft size={20} />
            </button>
            <h1 className="x-header-title">Community</h1>
          </div>
        </header>
        <EmptyState
          icon={<Users size={22} />}
          title="Community not found"
          description="This community may have been deleted or the link is no longer valid."
          action={
            <button
              type="button"
              className="btn btn-cta btn-sm"
              onClick={() => router.push('/groups')}
            >
              Back to Communities
            </button>
          }
        />
      </div>
    );
  }

  const isMember = Boolean(currentGroup.isMember);
  const isCreator = Boolean(currentUser?.id && currentGroup.creatorId === currentUser.id);
  const isAdmin = isCreator || currentGroup.myRole === 'admin';
  const groupInitial = (currentGroup.title.trim()[0] || 'C').toUpperCase();

  const handleJoin = async () => {
    if (membershipBusy) return;
    setMembershipBusy(true);
    try {
      await joinGroup(currentGroup.id);
      toast(`Joined "${currentGroup.title}"`, 'success');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Could not join community.';
      toast(Array.isArray(msg) ? msg[0] : String(msg), 'error');
    } finally {
      setMembershipBusy(false);
    }
  };

  const handleLeave = async () => {
    if (membershipBusy) return;
    setMembershipBusy(true);
    try {
      await leaveGroup(currentGroup.id);
      toast(`Left "${currentGroup.title}"`, 'info');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Could not leave community.';
      toast(Array.isArray(msg) ? msg[0] : String(msg), 'error');
    } finally {
      setMembershipBusy(false);
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (deletingPostId) return;
    setDeletingPostId(postId);
    try {
      await deleteGroupPost(postId);
      toast('Post deleted', 'info');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Could not delete post.';
      toast(Array.isArray(msg) ? msg[0] : String(msg), 'error');
    } finally {
      setDeletingPostId(null);
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventTitle.trim() || !eventDate || isCreatingEvent) return;

    setIsCreatingEvent(true);
    setEventError('');
    try {
      const created = await createGroupEvent(currentGroup.id, {
        title: eventTitle,
        description: eventDescription,
        eventDate,
      });
      setEventTitle('');
      setEventDate('');
      setEventDescription('');
      setIsEventModalOpen(false);
      toast(`Scheduled "${created.title}"`, 'success');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Could not create event.';
      setEventError(Array.isArray(msg) ? msg[0] : String(msg));
    } finally {
      setIsCreatingEvent(false);
    }
  };

  const handleRsvp = async (eventId: string, status: EventRsvpStatus) => {
    if (rsvpBusyId) return;
    setRsvpBusyId(eventId);
    try {
      await respondToEvent(eventId, status);
      const label =
        status === 'going' ? 'Going' : status === 'maybe' ? 'Maybe' : 'Not going';
      toast(`RSVP updated: ${label}`, 'success');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Could not update RSVP.';
      toast(Array.isArray(msg) ? msg[0] : String(msg), 'error');
    } finally {
      setRsvpBusyId(null);
    }
  };

  return (
    <div>
      {/* Sticky Header */}
      <header className="x-sticky-header">
        <div className="x-header-bar" style={{ justifyContent: 'flex-start', gap: 16 }}>
          <button
            type="button"
            onClick={() => router.back()}
            className="modal-close"
            aria-label="Go back"
          >
            <ArrowLeft size={20} />
          </button>
          <div style={{ minWidth: 0 }}>
            <h1
              className="x-header-title"
              style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
            >
              {currentGroup.title}
            </h1>
            <div className="x-header-subtitle">
              {currentGroup.memberCount} {currentGroup.memberCount === 1 ? 'member' : 'members'} ·{' '}
              {groupPosts.length} {groupPosts.length === 1 ? 'post' : 'posts'}
            </div>
          </div>
        </div>
      </header>

      {/* Textured Community Banner & Info (matches ProfileHeader) */}
      <div>
        <div className="x-profile-banner" style={{ height: 148 }} />

        <div style={{ padding: '0 16px 16px' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              marginTop: -30,
              marginBottom: 12,
              gap: 12,
            }}
          >
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: 16,
                background: 'var(--cta-bg)',
                color: 'var(--cta-text)',
                border: '3px solid var(--bg-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 24,
                fontWeight: 800,
                letterSpacing: '-0.02em',
                position: 'relative',
                zIndex: 1,
                flexShrink: 0,
              }}
            >
              {groupInitial}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {isCreator ? (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 12.5,
                    fontWeight: 700,
                    padding: '6px 12px',
                    borderRadius: 999,
                    background: 'var(--accent-muted)',
                    color: 'var(--accent)',
                  }}
                >
                  <Shield size={13} />
                  Admin
                </span>
              ) : isMember ? (
                <button
                  type="button"
                  disabled={membershipBusy}
                  className="btn btn-secondary btn-sm"
                  onClick={handleLeave}
                >
                  <Check size={14} />
                  <span>{membershipBusy ? 'Leaving...' : 'Joined'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={membershipBusy}
                  className="btn btn-cta btn-sm"
                  onClick={handleJoin}
                >
                  {membershipBusy ? 'Joining...' : 'Join community'}
                </button>
              )}
            </div>
          </div>

          <h2
            style={{
              fontSize: 21,
              fontWeight: 800,
              color: 'var(--text-primary)',
              margin: 0,
              letterSpacing: '-0.02em',
            }}
          >
            {currentGroup.title}
          </h2>

          {currentGroup.description && (
            <p
              style={{
                color: 'var(--text-primary)',
                fontSize: 14.5,
                margin: '8px 0 12px',
                lineHeight: 1.5,
              }}
            >
              {currentGroup.description}
            </p>
          )}

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 14,
              fontSize: 13.5,
              color: 'var(--text-secondary)',
              marginTop: currentGroup.description ? 0 : 8,
            }}
          >
            <button
              type="button"
              onClick={() => setActiveTab('members')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                background: 'none',
                border: 'none',
                padding: 0,
                color: 'inherit',
                cursor: 'pointer',
                fontFamily: 'inherit',
                fontSize: 'inherit',
              }}
            >
              <Users size={14} />
              <strong style={{ color: 'var(--text-primary)' }}>{currentGroup.memberCount}</strong>{' '}
              {currentGroup.memberCount === 1 ? 'member' : 'members'}
            </button>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Calendar size={14} />
              Created{' '}
              {new Date(currentGroup.createdAt).toLocaleDateString(undefined, {
                month: 'short',
                year: 'numeric',
              })}
            </span>
          </div>
        </div>
      </div>

      {/* Unified Pill Filter Bar */}
      <div
        style={{
          padding: '10px 0',
          borderTop: '1px solid var(--border)',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <FilterPillBar<GroupTab>
          ariaLabel="Community sections"
          activeId={activeTab}
          onChange={setActiveTab}
          items={[
            { id: 'posts', label: 'Posts', count: groupPosts.length },
            { id: 'events', label: 'Events', count: groupEvents.length },
            {
              id: 'members',
              label: 'Members',
              count: groupMembers.length || currentGroup.memberCount,
            },
          ]}
        />
      </div>

      {/* POSTS TAB */}
      {activeTab === 'posts' && (
        !isMember ? (
          <EmptyState
            icon={<Lock size={22} />}
            title="Members-only feed"
            description="Join this community to read updates, share posts, and participate in discussions."
            action={
              <button
                type="button"
                disabled={membershipBusy}
                className="btn btn-cta btn-sm"
                onClick={handleJoin}
              >
                {membershipBusy ? 'Joining...' : 'Join community'}
              </button>
            }
          />
        ) : (
          <div>
            <GroupFeedInput groupId={groupId} />
            {groupPosts.length === 0 ? (
              <EmptyState
                icon={<MessageSquare size={22} />}
                title="No posts yet"
                description="Start the conversation by sharing the first update with this community."
              />
            ) : (
              groupPosts.map((post) => {
                const canDelete = Boolean(
                  currentUser?.id && (post.userId === currentUser.id || isAdmin),
                );
                return (
                  <article key={post.id} className="x-post">
                    <Link href={`/profile/${post.userId}`} style={{ flexShrink: 0 }}>
                      <Avatar size="md" name={post.userName} src={post.userAvatar} />
                    </Link>
                    <div className="x-post-body">
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          marginBottom: 4,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                          <Link
                            href={`/profile/${post.userId}`}
                            style={{
                              fontSize: 15,
                              fontWeight: 700,
                              color: 'var(--text-primary)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {post.userName}
                          </Link>
                          <span style={{ fontSize: 13.5, color: 'var(--text-secondary)', flexShrink: 0 }}>
                            · {formatRelativeTime(post.createdAt, false)}
                          </span>
                        </div>

                        {canDelete && (
                          <button
                            type="button"
                            disabled={deletingPostId === post.id}
                            onClick={() => handleDeletePost(post.id)}
                            aria-label="Delete community post"
                            title="Delete post"
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: '50%',
                              border: 'none',
                              background: 'transparent',
                              color: 'var(--text-muted)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              flexShrink: 0,
                              transition: 'background 140ms ease, color 140ms ease',
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = 'var(--danger-muted, rgba(220,38,38,0.1))';
                              e.currentTarget.style.color = 'var(--danger, #dc2626)';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = 'transparent';
                              e.currentTarget.style.color = 'var(--text-muted)';
                            }}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>

                      <p
                        style={{
                          fontSize: 15,
                          color: 'var(--text-primary)',
                          lineHeight: 1.5,
                          margin: 0,
                          wordBreak: 'break-word',
                          whiteSpace: 'pre-wrap',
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
                            style={{
                              width: '100%',
                              maxHeight: 420,
                              objectFit: 'cover',
                              display: 'block',
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        )
      )}

      {/* EVENTS TAB */}
      {activeTab === 'events' && (
        <div style={{ padding: '12px 14px 28px' }}>
          {isMember && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 12,
                padding: '0 2px',
              }}
            >
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  color: 'var(--text-muted)',
                }}
              >
                Upcoming events
              </span>
              <button
                type="button"
                className="btn btn-cta btn-sm"
                onClick={() => setIsEventModalOpen(true)}
              >
                <Plus size={14} />
                <span>Create event</span>
              </button>
            </div>
          )}

          {groupEvents.length === 0 ? (
            <EmptyState
              icon={<Calendar size={22} />}
              title="No upcoming events"
              description={
                isMember
                  ? 'Plan a meetup, AMA, or watch party for community members.'
                  : 'Join this community to schedule and RSVP to upcoming events.'
              }
              action={
                isMember ? (
                  <button
                    type="button"
                    className="btn btn-cta btn-sm"
                    onClick={() => setIsEventModalOpen(true)}
                  >
                    <Plus size={14} />
                    <span>Schedule an event</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={membershipBusy}
                    className="btn btn-cta btn-sm"
                    onClick={handleJoin}
                  >
                    Join community
                  </button>
                )
              }
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {groupEvents.map((event) => {
                const dateObj = new Date(event.eventDate);
                const monthLabel = dateObj
                  .toLocaleDateString(undefined, { month: 'short' })
                  .toUpperCase();
                const dayNumber = dateObj.getDate();
                const isBusy = rsvpBusyId === event.id;

                return (
                  <div
                    key={event.id}
                    style={{
                      display: 'flex',
                      gap: 14,
                      padding: '14px 16px',
                      borderRadius: 14,
                      border: '1px solid var(--border)',
                      background: 'var(--bg-elevated)',
                    }}
                  >
                    {/* Calendar date tile */}
                    <div
                      style={{
                        width: 48,
                        height: 52,
                        borderRadius: 12,
                        border: '1px solid var(--border)',
                        background: 'var(--bg-surface)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        lineHeight: 1.1,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 800,
                          letterSpacing: '0.06em',
                          color: 'var(--accent)',
                        }}
                      >
                        {monthLabel}
                      </span>
                      <span
                        style={{
                          fontSize: 19,
                          fontWeight: 800,
                          color: 'var(--text-primary)',
                        }}
                      >
                        {dayNumber}
                      </span>
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h3
                        style={{
                          fontSize: 15.5,
                          fontWeight: 700,
                          color: 'var(--text-primary)',
                          margin: '0 0 3px',
                        }}
                      >
                        {event.title}
                      </h3>
                      <div
                        style={{
                          fontSize: 12.5,
                          color: 'var(--text-secondary)',
                          marginBottom: 6,
                          display: 'flex',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 8,
                        }}
                      >
                        <span>
                          {dateObj.toLocaleString([], {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </span>
                        <span>·</span>
                        <span>
                          <strong style={{ color: 'var(--text-primary)' }}>
                            {event.goingCount}
                          </strong>{' '}
                          going
                        </span>
                      </div>

                      {event.description && (
                        <p
                          style={{
                            fontSize: 13.5,
                            color: 'var(--text-secondary)',
                            margin: '0 0 12px',
                            lineHeight: 1.45,
                          }}
                        >
                          {event.description}
                        </p>
                      )}

                      {isMember && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          {(
                            [
                              { id: 'going', label: 'Going', icon: <Check size={12} /> },
                              { id: 'maybe', label: 'Maybe', icon: <HelpCircle size={12} /> },
                              { id: 'not_going', label: 'Not going', icon: <X size={12} /> },
                            ] as const
                          ).map((opt) => {
                            const selected = event.response === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleRsvp(event.id, opt.id)}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 5,
                                  height: 29,
                                  padding: '0 11px',
                                  borderRadius: 999,
                                  border: selected
                                    ? '1px solid transparent'
                                    : '1px solid var(--border)',
                                  background: selected ? 'var(--cta-bg)' : 'transparent',
                                  color: selected ? 'var(--cta-text)' : 'var(--text-secondary)',
                                  fontSize: 12,
                                  fontWeight: selected ? 700 : 600,
                                  cursor: isBusy ? 'default' : 'pointer',
                                  fontFamily: 'inherit',
                                  transition: 'background 140ms ease, color 140ms ease',
                                }}
                              >
                                {opt.icon}
                                <span>{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MEMBERS TAB */}
      {activeTab === 'members' && (
        groupMembers.length === 0 ? (
          <EmptyState
            icon={<Users size={22} />}
            title="No members listed"
            description="Members who join this community will appear here."
          />
        ) : (
          <div
            style={{
              padding: '10px 12px 28px',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            {groupMembers.map((member) => {
              const isSelf = currentUser?.id === member.user.id;
              return (
                <Link
                  key={member.user.id}
                  href={`/profile/${member.user.id}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '11px 14px',
                    borderRadius: 14,
                    textDecoration: 'none',
                    border: '1px solid transparent',
                    transition: 'background 140ms ease, border-color 140ms ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'var(--bg-hover)';
                    e.currentTarget.style.borderColor = 'var(--border)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.borderColor = 'transparent';
                  }}
                >
                  <Avatar
                    size="md"
                    name={member.user.name}
                    src={member.user.avatarUrl}
                    online={member.user.isOnline}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                      <span
                        style={{
                          fontSize: 15,
                          fontWeight: 700,
                          color: 'var(--text-primary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {member.user.name}
                      </span>
                      {member.role === 'admin' && (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 11,
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: 999,
                            background: 'var(--accent-muted)',
                            color: 'var(--accent)',
                          }}
                        >
                          <Shield size={11} />
                          Admin
                        </span>
                      )}
                      {isSelf && (
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            padding: '2px 7px',
                            borderRadius: 999,
                            background: 'var(--bg-surface)',
                            color: 'var(--text-secondary)',
                            border: '1px solid var(--border)',
                          }}
                        >
                          You
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                      Joined{' '}
                      {new Date(member.joinedAt).toLocaleDateString(undefined, {
                        month: 'short',
                        year: 'numeric',
                      })}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )
      )}

      {/* CREATE EVENT MODAL */}
      <Modal
        open={isEventModalOpen}
        onClose={() => {
          if (!isCreatingEvent) {
            setEventError('');
            setIsEventModalOpen(false);
          }
        }}
        title="Schedule event"
      >
        <form
          onSubmit={handleCreateEvent}
          style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
        >
          {eventError && (
            <div className="alert alert-error" role="alert">
              {eventError}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label
              htmlFor="event-title-input"
              style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}
            >
              Event title
            </label>
            <input
              id="event-title-input"
              type="text"
              maxLength={200}
              placeholder="e.g. Weekly design critique"
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              className="input-field"
              required
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label
              htmlFor="event-date-input"
              style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}
            >
              Date &amp; time
            </label>
            <input
              id="event-date-input"
              type="datetime-local"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="input-field"
              required
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label
              htmlFor="event-desc-input"
              style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}
            >
              Details (optional)
            </label>
            <textarea
              id="event-desc-input"
              maxLength={1000}
              placeholder="Share the agenda, location, or link..."
              value={eventDescription}
              onChange={(e) => setEventDescription(e.target.value)}
              className="input-field"
              style={{ minHeight: 88, resize: 'vertical', paddingTop: 10 }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
            <Button
              type="button"
              variant="secondary"
              disabled={isCreatingEvent}
              onClick={() => setIsEventModalOpen(false)}
            >
              Cancel
            </Button>
            <button
              type="submit"
              disabled={isCreatingEvent || !eventTitle.trim() || !eventDate}
              className={`btn btn-cta btn-md ${
                isCreatingEvent || !eventTitle.trim() || !eventDate ? 'btn-disabled' : ''
              }`}
            >
              {isCreatingEvent ? 'Scheduling...' : 'Create event'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
