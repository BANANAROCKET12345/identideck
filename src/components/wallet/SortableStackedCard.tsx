import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { IdentityCard } from '../../types/vault';
import { IdentityCardVisual } from '../IdentityCardVisual';

export interface SortableStackedCardProps {
  identity: IdentityCard;
  privacyMode: boolean;
  isActive: boolean;
  isShuffling?: boolean;
  topPx: number;
  scale: number;
  zIndex: number;
  prefersReducedMotion: boolean;
  onSelect: () => void;
}

export function SortableStackedCard({
  identity,
  privacyMode,
  isActive,
  isShuffling = false,
  topPx,
  scale,
  zIndex,
  prefersReducedMotion,
  onSelect,
}: SortableStackedCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: identity.id });

  const dndTransform = CSS.Transform.toString(transform);

  return (
    <div
      ref={setNodeRef}
      style={{
        top: 0,
        zIndex: isDragging ? 50 : isShuffling ? 42 : zIndex,
        transform: dndTransform
          ? `translate3d(0, ${topPx}px, 0) ${dndTransform} scale(${scale})`
          : `translate3d(0, ${topPx}px, 0) scale(${scale})`,
        transformOrigin: 'top center',
        transition: isDragging
          ? transition
          : prefersReducedMotion
            ? 'none'
            : 'transform 340ms cubic-bezier(0.32, 0.72, 0, 1)',
      }}
      className="absolute inset-x-0"
    >
      <div
        className={`${isShuffling && !prefersReducedMotion ? 'identideck-card-shuffle-arc ' : ''}${
          isActive
            ? 'shadow-[0_18px_42px_-16px_rgba(0,0,0,0.34)] dark:shadow-[0_24px_54px_-16px_rgba(0,0,0,0.88)] rounded-[20px] sm:rounded-[22px]'
            : `cursor-pointer rounded-[20px] sm:rounded-[22px] shadow-[0_8px_22px_-10px_rgba(0,0,0,0.22)] dark:shadow-[0_10px_28px_-10px_rgba(0,0,0,0.75)] brightness-[0.86] saturate-[0.42] dark:brightness-[0.58] dark:saturate-[0.4] hover:brightness-100 hover:saturate-100 dark:hover:brightness-100 dark:hover:saturate-100 ${
                prefersReducedMotion
                  ? ''
                  : 'transition-[transform,filter] duration-[240ms] ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-2.5'
              }`
        }`}
      >
        <IdentityCardVisual
          identity={identity}
          privacyMode={privacyMode}
          isActive={isActive}
          onClick={onSelect}
          dragHandleProps={{ ...attributes, ...listeners }}
        />
      </div>
    </div>
  );
}
