import type { SVGProps } from "react";

type IconProps = Omit<SVGProps<SVGSVGElement>, "children"> & {
  size?: number;
};

function StrokeIcon({
  size = 18,
  path,
  ...props
}: IconProps & { path: string }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d={path} />
    </svg>
  );
}

export function ChevronLeftIcon(props: IconProps) {
  return <StrokeIcon path="M15 18l-6-6 6-6" {...props} />;
}

export function ChevronRightIcon(props: IconProps) {
  return <StrokeIcon path="M9 6l6 6-6 6" {...props} />;
}

export function ChevronDownIcon(props: IconProps) {
  return <StrokeIcon path="M6 9l6 6 6-6" {...props} />;
}

export function ArrowRightIcon(props: IconProps) {
  return <StrokeIcon path="M5 12h14M13 6l6 6-6 6" {...props} />;
}

export function CloseIcon(props: IconProps) {
  return <StrokeIcon path="M6 6l12 12M18 6L6 18" {...props} />;
}

export function ChatIcon(props: IconProps) {
  return <StrokeIcon path="M4 5h16v11H9l-5 4z" {...props} />;
}

export function QuoteMarkIcon(props: IconProps) {
  return (
    <StrokeIcon path="M7 7h4v4c0 3-2 5-4 6M15 7h4v4c0 3-2 5-4 6" {...props} />
  );
}

export function ShareIcon(props: IconProps) {
  return <StrokeIcon path="M4 12v7h16v-7M12 4v11M7 9l5-5 5 5" {...props} />;
}

export function HeartIcon({
  filled = false,
  size = 24,
  ...props
}: IconProps & { filled?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinejoin="round"
      {...props}
    >
      <path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" />
    </svg>
  );
}

export function MoonIcon(props: IconProps) {
  return (
    <StrokeIcon
      path="M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z"
      {...props}
    />
  );
}

export function SunIcon(props: IconProps) {
  return (
    <StrokeIcon
      path="M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
      {...props}
    />
  );
}

export function DeviceIcon(props: IconProps) {
  return <StrokeIcon path="M3 5h18v11H3zM8 20h8M12 16v4" {...props} />;
}

export function ListIcon(props: IconProps) {
  return (
    <StrokeIcon
      path="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"
      {...props}
    />
  );
}
