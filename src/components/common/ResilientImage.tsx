import React, {useState} from 'react';
import {BookOpen} from 'lucide-react';

export const GENERATED_IMAGES = {
  heroClassroom: '/src/assets/images/hero_classroom_study_1796802381120.jpg',
  mathDesk: '/src/assets/images/subject_mathematics_desk_1796802380564.jpg',
  physicsOptics: '/src/assets/images/subject_physics_optics_1796802380733.jpg',
} as const;

export function resolveCourseImageUrl(imageR2Key?: string, subjectCode?: string): string {
  if (imageR2Key === 'default-math') return GENERATED_IMAGES.mathDesk;
  if (imageR2Key === 'default-physics') return GENERATED_IMAGES.physicsOptics;
  if (imageR2Key && imageR2Key.startsWith('public/')) {
    return `/api/media/${imageR2Key}`;
  }
  return subjectCode === 'PHYS' ? GENERATED_IMAGES.physicsOptics : GENERATED_IMAGES.mathDesk;
}

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function ResilientImage({src, alt, className = '', fallbackTitle}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-500 border border-slate-200 ${className}`}
        role="img"
        aria-label={alt}
      >
        <BookOpen className="h-8 w-8 text-blue-900/60 mb-2" />
        {fallbackTitle && <span className="text-xs font-medium px-4 text-center">{fallbackTitle}</span>}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
