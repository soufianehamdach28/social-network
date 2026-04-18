import { cn } from '@/lib/utils';
import { Avatar } from './Avatar';
import { Button } from './Button';

interface UserCardProps {
  id: string;
  name: string;
  avatarUrl?: string | null;
  bio?: string;
  isFollowing?: boolean;
  isOnline?: boolean;
  onFollow?: (id: string) => void;
  className?: string;
}

export function UserCard({
  id,
  name,
  avatarUrl,
  bio,
  isFollowing = false,
  isOnline,
  onFollow,
  className,
}: UserCardProps) {
  return (
    <div className={cn('user-card', className)}>
      <Avatar src={avatarUrl} name={name} size="md" online={isOnline} />

      <div className="user-card-info">
        <span className="user-card-name">{name}</span>
        {bio && <p className="user-card-bio">{bio}</p>}
      </div>

      {onFollow && (
        <Button
          size="sm"
          variant={isFollowing ? 'ghost' : 'primary'}
          onClick={() => onFollow(id)}
        >
          {isFollowing ? 'Following' : 'Follow'}
        </Button>
      )}
    </div>
  );
}
