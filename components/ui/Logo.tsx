import Image from 'next/image';
import { cn } from '@/lib/cn';

const LOGOS = {
  mark: { width: 126, height: 160 },
  full: { width: 560, height: 142 },
} as const;

export function Logo({
  variant,
  alt,
  className,
  priority = false,
}: {
  variant: keyof typeof LOGOS;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  const { width, height } = LOGOS[variant];
  return (
    <>
      <Image
        src={`/images/logo-${variant}.webp`}
        alt={alt}
        width={width}
        height={height}
        priority={priority}
        className={cn(className, 'light:hidden')}
      />
      <Image
        src={`/images/logo-${variant}-color.webp`}
        alt={alt}
        width={width}
        height={height}
        priority={priority}
        className={cn(className, 'hidden light:inline')}
      />
    </>
  );
}
