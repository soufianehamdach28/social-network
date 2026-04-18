'use client';

import { UserProfile, useUserStore } from '@/store/useUserStore';
import { useAuthStore } from '@/store/useAuthStore';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { UserPlus, UserCheck, Clock, Shield, MessageSquare } from 'lucide-react';
import { useState } from 'react';
import { EditProfileModal } from './EditProfileModal';
import { useChatStore } from '@/store/useChatStore';
import { useRouter } from 'next/navigation';

interface ProfileHeaderProps {
  profile: UserProfile;
}

export function ProfileHeader({ profile }: ProfileHeaderProps) {
  const currentUser = useAuthStore(state => state.user);
  const { followStatuses, toggleFollow } = useUserStore();
  const followStatus = followStatuses[profile.id] || 'none';

  const isCurrentUser = currentUser?.id === profile.id;
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const router = useRouter();
  const createConversation = useChatStore(state => state.createConversation);

  const handleFollowClick = () => {
    toggleFollow(profile.id);
  };

  const handleMessageClick = async () => {
    try {
      const chatId = await createConversation(profile.id);
      router.push(`/messages?chat=${chatId}`);
    } catch (error) {
      console.error('Failed to start conversation:', error);
    }
  };

  const getFollowButton = () => {
    if (isCurrentUser) {
      return (
        <>
          <Button variant="secondary" onClick={() => setIsEditModalOpen(true)}>Edit Profile</Button>
          <EditProfileModal 
            open={isEditModalOpen} 
            onClose={() => setIsEditModalOpen(false)} 
            onSuccess={() => window.location.reload()} 
          />
        </>
      );
    }

    return (
      <div style={{ display: 'flex', gap: 12 }}>
        <Button variant="secondary" onClick={handleMessageClick}>
          <MessageSquare size={18} style={{ marginRight: 8 }} />
          Message
        </Button>
        {followStatus === 'following' ? (
          <Button variant="secondary" onClick={handleFollowClick}>
            <UserCheck size={18} style={{ marginRight: 8 }} />
            Following
          </Button>
        ) : followStatus === 'requested' ? (
          <Button variant="secondary" onClick={handleFollowClick}>
            <Clock size={18} style={{ marginRight: 8 }} />
            Requested
          </Button>
        ) : (
          <Button variant="primary" onClick={handleFollowClick}>
            <UserPlus size={18} style={{ marginRight: 8 }} />
            Follow
          </Button>
        )}
      </div>
    );
  };

  const fullName = `${profile.firstName} ${profile.lastName}`;

  return (
    <div style={{ 
      background: 'var(--bg-surface)', 
      border: '1px solid var(--border)', 
      borderRadius: 'var(--radius-lg)', 
      overflow: 'hidden',
      marginBottom: 24,
      boxShadow: 'var(--shadow-sm)'
    }}>
      {/* Cover Image Placeholder */}
      <div style={{ height: 160, background: 'linear-gradient(to right, var(--primary), var(--accent))' }} />
      
      <div style={{ padding: '0 24px 24px', position: 'relative' }}>
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'flex-end',
          marginTop: -40,
          marginBottom: 16
        }}>
          <div style={{ 
            border: '4px solid var(--bg-surface)', 
            borderRadius: '50%',
            background: 'var(--bg-surface)' 
          }}>
            <Avatar size="lg" name={fullName} src={profile.avatarUrl} style={{ width: 100, height: 100, fontSize: 32 }} />
          </div>
          
          <div style={{ marginBottom: 8 }}>
            {getFollowButton()}
          </div>
        </div>

        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 4px 0', display: 'flex', alignItems: 'center', gap: 8 }}>
            {fullName}
            {profile.isPrivate && <Shield size={16} color="var(--text-muted)" aria-label="Private account" />}
          </h1>
          <p style={{ color: 'var(--text-muted)', margin: '0 0 16px 0', fontSize: 15 }}>
            @{profile.firstName.toLowerCase()}{profile.lastName.toLowerCase()}
          </p>
          
          {profile.bio && (
            <p style={{ color: 'var(--text-secondary)', margin: 0, fontSize: 15, lineHeight: 1.5 }}>
              {profile.bio}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
