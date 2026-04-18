'use client';

import React, { useEffect } from 'react';
import { useGroupStore } from '@/store/useGroupStore';
import { useAuthStore } from '@/store/useAuthStore';
import { Button } from '@/components/ui/Button';
import { Users, Calendar, MessageSquare, Loader2, ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { PostCard } from '@/components/posts/PostCard';
import { GroupFeedInput } from '@/components/groups/GroupFeedInput';

interface GroupPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default function GroupPage({ params }: GroupPageProps) {
  const unwrappedParams = React.use(params);
  const groupId = unwrappedParams.id;
  const router = useRouter();
  
  const { 
    currentGroup, 
    groupPosts, 
    groupEvents, 
    fetchGroup, 
    fetchGroupPosts, 
    fetchGroupEvents, 
    joinGroup, 
    leaveGroup,
    isLoading 
  } = useGroupStore();
  const currentUser = useAuthStore(state => state.user);

  useEffect(() => {
    fetchGroup(groupId);
    fetchGroupPosts(groupId);
    fetchGroupEvents(groupId);
  }, [groupId, fetchGroup, fetchGroupPosts, fetchGroupEvents]);

  if (isLoading && !currentGroup) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '100px 0' }}>
        <Loader2 className="animate-spin" size={40} color="var(--primary)" />
      </div>
    );
  }

  if (!currentGroup) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 0' }}>
        <h1 style={{ color: 'var(--text-primary)' }}>Group not found</h1>
        <Button onClick={() => router.push('/groups')}>Back to Groups</Button>
      </div>
    );
  }

  const isMember = currentGroup.isMember;

  return (
    <div style={{ maxWidth: 800, margin: '0 auto', padding: '24px 16px' }}>
      <button 
        onClick={() => router.back()}
        style={{ 
          background: 'none', 
          border: 'none', 
          color: 'var(--text-secondary)', 
          display: 'flex', 
          alignItems: 'center', 
          gap: 8, 
          cursor: 'pointer',
          marginBottom: 24,
          fontSize: 14
        }}
      >
        <ArrowLeft size={18} />
        Back
      </button>

      <div style={{ 
        background: 'var(--bg-surface)', 
        border: '1px solid var(--border)', 
        borderRadius: 'var(--radius-lg)', 
        overflow: 'hidden',
        marginBottom: 32,
        boxShadow: 'var(--shadow-sm)'
      }}>
        <div style={{ height: 160, background: 'linear-gradient(to right, var(--primary), var(--accent))' }} />
        <div style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <h1 style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 8px 0' }}>
                {currentGroup.title}
              </h1>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, color: 'var(--text-muted)', fontSize: 14 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Users size={18} />
                  {currentGroup.memberCount || 0} members
                </span>
                <span>•</span>
                <span>Created {new Date(currentGroup.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
            
            {isMember ? (
              <Button variant="secondary" onClick={() => leaveGroup(currentGroup.id)}>
                Leave Group
              </Button>
            ) : (
              <Button variant="primary" onClick={() => joinGroup(currentGroup.id)}>
                Join Group
              </Button>
            )}
          </div>
          
          <div style={{ marginTop: 24 }}>
            <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 8 }}>About</h3>
            <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>
              {currentGroup.description}
            </p>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 24 }}>
        {/* Posts Section */}
        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
            <MessageSquare size={20} />
            Group Feed
          </h2>
          
          {!isMember ? (
            <div style={{ 
              padding: '40px 20px', 
              textAlign: 'center', 
              background: 'var(--bg-surface)', 
              borderRadius: 'var(--radius-lg)',
              border: '1px solid var(--border)',
              color: 'var(--text-muted)'
            }}>
              Join this group to see the feed and participate.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <GroupFeedInput groupId={groupId} />
              {groupPosts.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
                  No posts yet. Be the first to share something!
                </div>
              ) : (
                groupPosts.map(post => (
                  <PostCard 
                    key={post.id} 
                    post={{
                      ...post,
                      likesCount: 0,
                      commentsCount: 0,
                      hasLiked: false,
                      comments: [],
                      userId: post.userId,
                    } as any} 
                  />
                ))
              )}
            </div>
          )}
        </div>

        {/* Events Section */}
        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Calendar size={20} />
            Events
          </h2>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {groupEvents.length === 0 ? (
              <div style={{ 
                padding: '24px 16px', 
                textAlign: 'center', 
                background: 'var(--bg-surface)', 
                borderRadius: 'var(--radius-lg)',
                border: '1px solid var(--border)',
                color: 'var(--text-muted)',
                fontSize: 14
              }}>
                No upcoming events.
              </div>
            ) : (
              groupEvents.map(event => (
                <div key={event.id} style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-md)',
                  padding: 16
                }}>
                  <h4 style={{ margin: '0 0 4px 0', color: 'var(--text-primary)' }}>{event.title}</h4>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--primary)', marginBottom: 8 }}>
                    <Calendar size={14} />
                    {new Date(event.eventDate).toLocaleDateString()}
                  </div>
                  <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>{event.description}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
