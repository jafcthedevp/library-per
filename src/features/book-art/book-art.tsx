import { useId } from "react";

import { cn } from "@/lib/cn";
import {
  ART_SIZE,
  composeBookArt,
  type ArtMotion,
  type ArtNode,
  type BookArtSource,
} from "@/features/book-art/book-art-model";

const motionClasses: Record<ArtMotion, string> = {
  rise: "animate-art-rise",
  drift: "animate-art-drift",
  sway: "animate-art-sway",
  flicker: "animate-art-flicker",
  cloud: "animate-art-cloud",
};

/**
 * La ilustración de un libro, decorativa y a sangre en su contenedor. En reposo está en
 * gris y quieta; recupera el color y se mueve dentro de un `group/art` con
 * `data-active="true"`.
 */
export function BookArt({ source }: { source: BookArtSource }) {
  const id = useId();
  const { sky, nodes } = composeBookArt(source);
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 filter-(--rest) transition-[filter] duration-700 ease-stage group-data-[active=true]/art:filter-none"
    >
      <svg
        viewBox={`0 0 ${ART_SIZE} ${ART_SIZE}`}
        preserveAspectRatio="xMidYMid slice"
        className="block size-full"
      >
        <defs>
          <linearGradient id={id} x2="0" y2="1">
            <stop stopColor={sky.top} />
            <stop offset="0.72" stopColor={sky.bottom} />
          </linearGradient>
        </defs>
        <rect width={ART_SIZE} height={ART_SIZE} fill={`url(#${id})`} />
        <ArtNodes nodes={nodes} />
      </svg>
    </div>
  );
}

/** El dibujo no cambia nunca de orden: la posición sirve de clave. */
function ArtNodes({ nodes }: { nodes: readonly ArtNode[] }) {
  return nodes.map((node, index) => <ArtShape key={index} node={node} />);
}

function ArtShape({ node }: { node: ArtNode }) {
  switch (node.kind) {
    case "path": {
      const { kind: _kind, ...attributes } = node;
      return <path strokeLinejoin="round" {...attributes} />;
    }
    case "circle": {
      const { kind: _kind, ...attributes } = node;
      return <circle {...attributes} />;
    }
    case "group":
      return (
        <g transform={node.transform}>
          <ArtNodes nodes={node.children} />
        </g>
      );
    case "clip":
      return <ArtClip d={node.d} nodes={node.children} />;
    case "motion":
      return (
        <g
          style={{ animationDuration: `${node.seconds}s` }}
          className={cn(
            "origin-center [animation-play-state:paused] [transform-box:fill-box] group-data-[active=true]/art:[animation-play-state:running] motion-reduce:animate-none",
            motionClasses[node.motion],
          )}
        >
          <ArtNodes nodes={node.children} />
        </g>
      );
  }
}

function ArtClip({ d, nodes }: { d: string; nodes: readonly ArtNode[] }) {
  const id = useId();
  return (
    <>
      <clipPath id={id}>
        <path d={d} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <ArtNodes nodes={nodes} />
      </g>
    </>
  );
}
