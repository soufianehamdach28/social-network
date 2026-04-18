'use client';

import { useState } from 'react';
import { Post, usePostStore } from '@/store/usePostStore';
import { Avatar } from '../ui/Avatar';
import { formatDistanceToNow } from 'date-fns';
import { Heart, MessageCircle, Share2, MoreHorizontal } from 'lucide-react';
import Link from 'next/link';
import { CommentSection } from './CommentSection';
import { cn } from '@/lib/utils';

interface PostCardProps {
  post: Post;
}

export function PostCard({ post }: PostCardProps) {
  const [showComments, setShowComments] = useState(false);
  const toggleLike = usePostStore((state) => state.toggleLike);

  return (
    <div className="post-card" style={{ 
      background: 'var(--bg-surface)', 
      border: '1px solid var(--border)', 
      borderRadius: 'var(--radius-lg)', 
      padding: '20px',
      marginBottom: '20px',
      boxShadow: 'var(--shadow-sm)'
    }}>
      {/* Post Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
        <Link href={`/profile/${post.userId}`} style={{ display: 'flex', gap: 12, alignItems: 'center', textDecoration: 'none' }}>
          <Avatar size="md" name={post.userName} src={post.userAvatar} />
          <div>
            <h3 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
              {post.userName}
            </h3>
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              {(() => {
                try {
                  return formatDistanceToNow(new Date(post.createdAt), { addSuffix: true });
                } catch {
                  return 'Just now';
                }
              })()}
            </span>
          </div>
        </Link>
        <button style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4 }}>
          <MoreHorizontal size={20} />
        </button>
      </div>

      {/* Post Content */}
      <div style={{ marginBottom: 20 }}>
        <p style={{ fontSize: 15, color: 'var(--text-primary)', lineHeight: 1.6, margin: 0, wordWrap: 'break-word' }}>
          {post.content}
        </p>
      </div>

      {/* Post Actions */}
      <div style={{ display: 'flex', gap: 4, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
        <button 
          onClick={() => toggleLike(post.id)}
          className={cn('btn btn-ghost', post.hasLiked && 'post-action-active')}
          style={{ flex: 1, color: post.hasLiked ? 'var(--danger)' : 'var(--text-secondary)' }}
        >
          <Heart size={20} fill={post.hasLiked ? 'currentColor' : 'none'} />
          <span>{post.likesCount > 0 ? post.likesCount : 'Like'}</span>
        </button>

        <button 
          onClick={() => setShowComments(!showComments)}
          className="btn btn-ghost"
          style={{ flex: 1 }}
        >
          <MessageCircle size={20} />
          <span>{post.commentsCount > 0 ? post.commentsCount : 'Comment'}</span>
        </button>

        <button className="btn btn-ghost" style={{ flex: 1 }}>
          <Share2 size={20} />
          <span>Share</span>
        </button>
      </div>

      {/* Comments Section */}
      {showComments && <CommentSection postId={post.id} comments={post.comments} />}
    </div>
  );
}
