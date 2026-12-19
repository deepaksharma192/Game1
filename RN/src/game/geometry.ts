import { PointId } from "./engine";

export type BoardGeom = {
  size: number;
  cx: number;
  cy: number;
  radii: { O: number; M: number; I: number };
  piece: number;
};

export function boardGeom(size: number): BoardGeom {
  const outer = size * 0.4;
  return {
    size,
    cx: size / 2,
    cy: size / 2,
    radii: { O: outer, M: outer * (2 / 3), I: outer / 3 },
    piece: Math.max(11, size * 0.034),
  };
}

export function pointXY(id: PointId, geom: BoardGeom): { x: number; y: number } {
  if (id === "C") return { x: geom.cx, y: geom.cy };
  const ring = id.charAt(0) as "O" | "M" | "I";
  const spoke = Number(id.slice(1));
  const angle = (spoke * Math.PI) / 4;
  return {
    x: geom.cx + Math.cos(angle) * geom.radii[ring],
    y: geom.cy + Math.sin(angle) * geom.radii[ring],
  };
}
