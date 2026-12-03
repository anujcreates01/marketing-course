import React from 'react';
import { Profile } from '../types/journal';

interface UserAvatarProps {
  profile?: Profile;
  profileId?: number;
  profiles: Profile[];
  className?: string;
  style?: React.CSSProperties;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  profile,
  profileId,
  profiles,
  className = '',
  style,
}) => {
  const p = profile || (profileId !== undefined ? profiles[profileId] : undefined) || profiles[0];
  const isFriend = p.id === 1;

  return (
    <span
      className={`jf-avatar ${isFriend ? 'friend' : ''} ${className}`}
      style={style}
    >
      {p.avatar ? (
        <img src={p.avatar} alt={p.name} />
      ) : (
        p.name.slice(0, 1).toUpperCase()
      )}
    </span>
  );
};
