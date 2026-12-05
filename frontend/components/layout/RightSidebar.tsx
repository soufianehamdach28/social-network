'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Users } from 'lucide-react';
import api from '@/lib/axios';
import { useAuthStore } from '@/store/useAuthStore';
import { useUserStore, mapApiProfile, UserProfile } from '@/store/useUserStore';
import { useGroupStore, mapApiGroup, Group } from '@/store/useGroupStore';
import { Avatar } from '../ui/Avatar';
import { SmartSearchBox } from '../search/SmartSearchBox';
import { SidebarLegalFooter } from '../legal/SidebarLegalFooter';
import { RightRailCardSkeleton } from '../skeletons/PageSkeletons';

export function RightSidebar() {
  const currentUser = useAuthStore((state) => state.user);
  const { followStatuses, hydrateFollowStatuses, toggleFollow } = useUserStore();
  const [suggestedUsers, setSuggestedUsers] = useState<UserProfile[]>([]);
  const [communities, setCommunities] = useState<Group[]>([]);
  const [isLoadingRail, setIsLoadingRail] = useState(true);

  useEffect(() => {
    let active = true;

    const loadSidebarData = async () => {
      try {
        const [usersRes, groupsRes] = await Promise.all([
          api.get('/users'),
          api.get('/groups'),
        ]);
        if (!active) return;

        const rawUsers = Array.isArray(usersRes.data) ? usersRes.data : [];
        hydrateFollowStatuses(
          rawUsers.map((u: Record<string, any>) => ({
            id: u.id,
            status: u.follow_status,
            requestId: u.follow_request_id || null,
          })),
        );

        const filteredUsers = rawUsers
          .filter(
            (u: Record<string, any>) =>
              u.id !== currentUser?.id && u.follow_status !== 'following',
          )
          .map(mapApiProfile)
          .slice(0, 4);
        setSuggestedUsers(filteredUsers);

        const rawGroups = Array.isArray(groupsRes.data) ? groupsRes.data : [];
        setCommunities(rawGroups.map(mapApiGroup).slice(0, 4));
      } catch {
        // Silent fallback — right rail is non-blocking
      } finally {
        if (active) setIsLoadingRail(false);
      }
    };

    if (currentUser?.id) {
      loadSidebarData();
    }

    return () => {
      active = false;
    };
  }, [currentUser?.id]);

  return (
    <aside className="x-right-rail" aria-label="Discovery sidebar">
      <div className="x-right-sticky" style={{ paddingBottom: 80 }}>
        {/* Live Autocomplete Search Pill */}
        <SmartSearchBox placeholder="Search Sayplaza" />

        {/* Active Communities */}
        {isLoadingRail ? (
          <RightRailCardSkeleton rows={3} />
        ) : communities.length > 0 && (
          <section className="x-rail-card" aria-label="Active communities">
            <h2 className="x-rail-card-title">Communities</h2>
            <div>
              {communities.map((group) => (
                <Link
                  key={group.id}
                  href={`/groups/${group.id}`}
                  className="x-rail-item"
                  style={{ textDecoration: 'none' }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 15,
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {group.title}
                    </div>
                    <div
                      style={{
                        fontSize: 13,
                        color: 'var(--text-secondary)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        marginTop: 2,
                      }}
                    >
                      <Users size={13} />
                      <span>{group.memberCount} members</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
            <Link href="/groups" className="x-rail-footer-link">
              Show more
            </Link>
          </section>
        )}

        {/* Who to follow */}
        {isLoadingRail ? (
          <RightRailCardSkeleton rows={3} withAvatar />
        ) : suggestedUsers.length > 0 && (
          <section className="x-rail-card" aria-label="Who to follow">
            <h2 className="x-rail-card-title">Who to follow</h2>
            <div>
              {suggestedUsers.map((person) => {
                const status = followStatuses[person.id] || 'none';
                const fullName = `${person.firstName} ${person.lastName}`.trim();
                const handle = `@${person.firstName.toLowerCase()}${person.lastName.toLowerCase()}`.replace(
                  /\s+/g,
                  '',
                );

                return (
                  <div key={person.id} className="x-rail-item">
                    <Link
                      href={`/profile/${person.id}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        minWidth: 0,
                        flex: 1,
                        textDecoration: 'none',
                      }}
                    >
                      <Avatar size="md" name={fullName} src={person.avatarUrl} />
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: 14,
                            fontWeight: 700,
                            color: 'var(--text-primary)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {fullName}
                        </div>
                        <div
                          style={{
                            fontSize: 13,
                            color: 'var(--text-secondary)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {handle}
                        </div>
                      </div>
                    </Link>

                    <button
                      type="button"
                      onClick={() => toggleFollow(person.id)}
                      className={status === 'none' ? 'btn btn-cta btn-sm' : 'btn btn-secondary btn-sm'}
                    >
                      {status === 'following'
                        ? 'Following'
                        : status === 'pending'
                          ? 'Requested'
                          : 'Follow'}
                    </button>
                  </div>
                );
              })}
            </div>
            <Link href="/search" className="x-rail-footer-link">
              Show more
            </Link>
          </section>
        )}

        <SidebarLegalFooter />
      </div>
    </aside>
  );
}
