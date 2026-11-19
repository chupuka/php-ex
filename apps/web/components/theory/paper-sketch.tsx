"use client";

import { useEffect, useRef, useState } from "react";

interface Props {
  slug: string;
  fallbackSvg: string;
}

/** Бумажный слой теории: rough.js через lazy import, статичный SVG как fallback. */
export function PaperSketch({ slug, fallbackSvg }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [roughReady, setRoughReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const draw = async () => {
      const offline = new URLSearchParams(window.location.search).has("no_rough")
        || (window as unknown as { __NO_ROUGH__?: boolean }).__NO_ROUGH__;
      if (offline) return;
      try {
        const roughModule = await import("roughjs");
        const rough = roughModule.default;
        const svg = svgRef.current;
        if (!svg || cancelled) return;
        const rc = rough.svg(svg);
        const nodes = [
          rc.rectangle(30, 40, 120, 56, { roughness: 1.6, bowing: 1.3, stroke: "#4A4238" }),
          rc.rectangle(240, 40, 120, 56, { roughness: 1.6, bowing: 1.3, stroke: "#4A4238" }),
          rc.rectangle(450, 40, 120, 56, { roughness: 1.6, bowing: 1.3, stroke: "#4A4238" }),
          rc.line(152, 68, 238, 68, { roughness: 1.6, stroke: "#4A4238" }),
          rc.line(362, 68, 448, 68, { roughness: 1.6, stroke: "#4A4238" }),
        ];
        svg.replaceChildren(...nodes);
        setRoughReady(true);
      } catch {
        setRoughReady(false);
      }
    };
    void draw();
    return () => { cancelled = true; };
  }, [slug]);

  return (
    <figure className="paper theory-paper" style={{ margin: 0 }}>
      <span className="paper-tape" aria-hidden="true" />
      <figcaption className="paper-title">
        Схема модуля {slug}
        <small>теория → пример → задача</small>
      </figcaption>
      <div className="paper-figure">
        {roughReady ? null : <div dangerouslySetInnerHTML={{ __html: fallbackSvg }} />}
        <svg ref={svgRef} viewBox="0 0 600 120" className={roughReady ? "" : "sr-only"} role="img" aria-label={`Рукописная схема модуля ${slug}`} />
      </div>
    </figure>
  );
}
