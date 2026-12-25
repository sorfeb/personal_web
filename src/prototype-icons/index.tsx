'use client';

/** PROTOTYPE, throwaway. Stands in for lucide-react; every import points here. See art.ts. */
import React, { useId } from 'react';
import * as Lucide from 'lucide-react';
import { drawIcon, VIEW_BOX, type IconStyle } from './art';
import styles from './icons.module.css';

interface IconProps {
  size?: number;
  strokeWidth?: number;
  className?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
}
export type LucideIcon = React.ComponentType<IconProps>;

/** Each style needs a different box: tiles are read at a larger size than bare marks. */
const SCALE: Record<IconStyle, number> = { xbox: 1.2, wiiu: 1.6, xp: 1.3 };

const make = (name: string, Before: LucideIcon) => {
  const Icon = ({ size = 24, strokeWidth, className }: IconProps) => {
    const id = useId().replaceAll(':', '');
    return (
      <span className={`${styles.icon} ${className ?? ''}`} aria-hidden="true">
        <span data-style="lucide">
          <Before size={size} strokeWidth={strokeWidth} />
        </span>
        {(Object.keys(SCALE) as IconStyle[]).map((style) => (
          <svg
            key={style}
            data-style={style}
            style={{ width: size * SCALE[style], height: size * SCALE[style] }}
            viewBox={VIEW_BOX[style]}
            dangerouslySetInnerHTML={{ __html: drawIcon(name, style, `${style}${id}`) }}
          />
        ))}
      </span>
    );
  };
  Icon.displayName = `Icon(${name})`;
  return Icon;
};

export const Info = make('info', Lucide.Info);
export const HelpCircle = make('help', Lucide.HelpCircle);
export const Settings = make('settings', Lucide.Settings);
export const Flag = make('flag', Lucide.Flag);
export const Type = make('type', Lucide.Type);
export const Palette = make('palette', Lucide.Palette);
export const Bell = make('bell', Lucide.Bell);
export const SquareStack = make('stack', Lucide.SquareStack);
export const Contact = make('contact', Lucide.Contact);
export const ScrollText = make('document', Lucide.ScrollText);
export const Sparkles = make('star', Lucide.Sparkles);
export const Clapperboard = make('film', Lucide.Clapperboard);
export const Copy = make('copy', Lucide.Copy);
export const Github = make('github', Lucide.Github);
export const Linkedin = make('linkedin', Lucide.Linkedin);
export const Globe = make('globe', Lucide.Globe);
export const Mail = make('mail', Lucide.Mail);
export const Trophy = make('trophy', Lucide.Trophy);
export const Award = make('award', Lucide.Award);
export const GraduationCap = make('graduation', Lucide.GraduationCap);
export const Wrench = make('wrench', Lucide.Wrench);
export const FolderGit2 = make('folder', Lucide.FolderGit2);
export const User = make('user', Lucide.User);
export const Lock = make('lock', Lucide.Lock);
export { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
