import React, { useEffect, useState } from 'react';
import type { TeamRecord } from '../lib/analytics';

interface TeamBadgeProps {
  team: Pick<TeamRecord, 'name' | 'abbreviation' | 'primaryColor' | 'secondaryColor'> & {
    logoUrl?: string | null;
  };
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

export const TeamBadge: React.FC<TeamBadgeProps> = ({ team, size = 'md' }) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [team.logoUrl]);

  const dims =
    size === 'xs'
      ? 'w-6 h-6 text-[9px]'
      : size === 'sm'
        ? 'w-8 h-8 text-[10px]'
        : size === 'lg'
          ? 'w-14 h-14 text-sm'
          : size === 'xl'
            ? 'w-20 h-20 text-base'
            : 'w-10 h-10 text-xs';

  const hasValidLogo = Boolean(team.logoUrl && team.logoUrl.trim().length > 0 && !imgError);

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${dims}`}
      aria-label={`${team.name} official logo`}
    >
      {hasValidLogo ? (
        <img
          src={team.logoUrl!}
          alt={`${team.name} official logo`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-contain drop-shadow-xs"
        />
      ) : (
        <>
          <svg viewBox="0 0 40 44" className="w-full h-full drop-shadow-xs" aria-hidden="true">
            <path
              d="M20 2L36 8V21C36 31.5 29 39 20 42C11 39 4 31.5 4 21V8L20 2Z"
              fill={team.primaryColor}
              stroke={team.secondaryColor}
              strokeWidth="2.5"
            />
            <path
              d="M20 6L32 10.5V21C32 28.8 26.8 34.8 20 37.5"
              fill={team.secondaryColor}
              fillOpacity="0.16"
            />
          </svg>
          <span
            className="absolute inset-0 flex items-center justify-center font-mono font-bold tracking-tighter text-white"
            style={{ textShadow: '0 1px 2px rgba(0,0,0,0.65)' }}
          >
            {team.abbreviation.slice(0, 3)}
          </span>
        </>
      )}
    </span>
  );
};
