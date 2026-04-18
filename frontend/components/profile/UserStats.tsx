'use client';

import { UserProfile } from '@/store/useUserStore';

interface UserStatsProps {
  profile: UserProfile;
}

export function UserStats({ profile }: UserStatsProps) {
  return (
    <div style={{ 
      display: 'flex', 
      background: 'var(--bg-surface)', 
      border: '1px solid var(--border)', 
      borderRadius: 'var(--radius-lg)', 
      padding: '16px',
      marginBottom: 24,
      boxShadow: 'var(--shadow-sm)'
    }}>
      <div style={{ flex: 1, textAlign: 'center', borderRight: '1px solid var(--border)' }}>
        <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>
          {profile.postsCount}
        </div>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginTop: 4 }}>
          Posts
        </div>
      </div>
      
      <div style={{ flex: 1, textAlign: 'center', borderRight: '1px solid var(--border)' }}>
        <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>
          {profile.followersCount}
        </div>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginTop: 4 }}>
          Followers
        </div>
      </div>
      
      <div style={{ flex: 1, textAlign: 'center' }}>
        <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>
          {profile.followingCount}
        </div>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginTop: 4 }}>
          Following
        </div>
      </div>
    </div>
  );
}
