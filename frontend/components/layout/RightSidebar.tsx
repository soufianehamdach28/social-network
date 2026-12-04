'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search, Users } from 'lucide-react';
import api from '@/lib/axios';
import { useAuthStore } from '@/store/useAuthStore';
import { useUserStore, mapApiProfile, UserProfile } from '@/store/useUserStore';
import { useGroupStore, mapApiGroup, Group } from '@/store/useGroupStore';
import { Avatar } from '../ui/Avatar';

export function RightSidebar() {
  const router = useRouter();
  const currentUser = useAuthStore((state) => state.user);
  const { followStatuses, toggleFollow } = useUserStore();
  const [searchText, setSearchText] = useState('');
  const [suggestedUsers, setSuggestedUsers] = useState<UserProfile[]>([]);
  const [communities, setCommunities] = useState<Group[]>([]);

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
        const filteredUsers = rawUsers
          .map(mapApiProfile)
          .filter((u: UserProfile) => u.id !== currentUser?.id)
          .slice(0, 4);
        setSuggestedUsers(filteredUsers);

        const rawGroups = Array.isArray(groupsRes.data) ? groupsRes.data : [];
        setCommunities(rawGroups.map(mapApiGroup).slice(0, 4));
      } catch {
        // Silent fallback — right rail is non-blocking
      }
    };

    if (currentUser?.id) {
      loadSidebarData();
    }

    return () => {
      active = false;
    };
  }, [currentUser?.id]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchText.trim();
    if (!q) {
      router.push('/search');
      return;
    }
    router.push(`/search?q=${encodeURIComponent(q)}`);
  };

  return (
    <aside className="x-right-rail" aria-label="Discovery sidebar">
      <div className="x-right-sticky">
        {/* Sticky Search Pill */}
        <form onSubmit={handleSearchSubmit} className="searchbar">
          <Search size={17} className="searchbar-icon" />
          <input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search"
            aria-label="Search Sayplaza"
            className="searchbar-input"
          />
        </form>

        {/* Active Communities */}
        {communities.length > 0 && (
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
        {suggestedUsers.length > 0 && (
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

        <footer style={{ padding: '0 12px', fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          Sayplaza · Your Public Square · © 2026
        </footer>
      </div>
    </aside>
  );
}
