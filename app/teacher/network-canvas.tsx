"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ClassroomData, StudentMetrics } from "../lib/domain";

interface Props {
  data: ClassroomData;
  metrics: StudentMetrics[];
  selectedId: string;
  onSelect: (studentId: string) => void;
}

type Point = { x: number; y: number };

function initialPositions(ids: string[]) {
  return new Map(ids.map((id, index) => {
    const angle = (index / Math.max(1, ids.length)) * Math.PI * 2 - Math.PI / 2;
    const ring = index % 3 === 0 ? 0.28 : 0.4;
    return [id, { x: 0.5 + Math.cos(angle) * ring, y: 0.5 + Math.sin(angle) * ring }] as const;
  }));
}

export function NetworkCanvas({ data, metrics, selectedId, onSelect }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef<() => void>(() => undefined);
  const positionsRef = useRef<Map<string, Point>>(initialPositions(data.students.map((student) => student.id)));
  const draggingRef = useRef<string | null>(null);
  const movedRef = useRef(false);
  const [dragging, setDragging] = useState(false);
  const latestRound = useMemo(() => [...new Set(data.relationships.map((edge) => edge.round))].sort().at(-1) ?? "최근", [data.relationships]);

  useEffect(() => {
    const nextIds = data.students.map((student) => student.id);
    const fallback = initialPositions(nextIds);
    for (const id of nextIds) if (!positionsRef.current.has(id)) positionsRef.current.set(id, fallback.get(id)!);
    for (const id of positionsRef.current.keys()) if (!nextIds.includes(id)) positionsRef.current.delete(id);
  }, [data.students]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    function drawArrow(context: CanvasRenderingContext2D, from: Point, to: Point, color: string, width: number, dashed = false) {
      const angle = Math.atan2(to.y - from.y, to.x - from.x);
      const start = { x: from.x + Math.cos(angle) * 18, y: from.y + Math.sin(angle) * 18 };
      const end = { x: to.x - Math.cos(angle) * 19, y: to.y - Math.sin(angle) * 19 };
      context.save();
      context.beginPath();
      if (dashed) context.setLineDash([7, 5]);
      context.moveTo(start.x, start.y);
      context.lineTo(end.x, end.y);
      context.strokeStyle = color;
      context.lineWidth = width;
      context.stroke();
      if (!dashed) {
        context.beginPath();
        context.moveTo(end.x, end.y);
        context.lineTo(end.x - Math.cos(angle - Math.PI / 6) * 8, end.y - Math.sin(angle - Math.PI / 6) * 8);
        context.lineTo(end.x - Math.cos(angle + Math.PI / 6) * 8, end.y - Math.sin(angle + Math.PI / 6) * 8);
        context.closePath();
        context.fillStyle = color;
        context.fill();
      }
      context.restore();
    }

    function draw() {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.round(rect.width * ratio);
      canvas.height = Math.round(rect.height * ratio);
      const context = canvas.getContext("2d");
      if (!context) return;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, rect.width, rect.height);
      const locations = new Map([...positionsRef.current].map(([id, point]) => [id, { x: point.x * rect.width, y: point.y * rect.height }]));

      context.save();
      context.strokeStyle = "rgba(0, 0, 205, .055)";
      context.lineWidth = 1;
      for (let x = 20; x < rect.width; x += 30) { context.beginPath(); context.moveTo(x, 0); context.lineTo(x, rect.height); context.stroke(); }
      for (let y = 20; y < rect.height; y += 30) { context.beginPath(); context.moveTo(0, y); context.lineTo(rect.width, y); context.stroke(); }
      context.restore();

      const edges = data.relationships.filter((edge) => edge.round === latestRound);
      const drawnMutual = new Set<string>();
      for (const edge of edges) {
        const from = locations.get(edge.from);
        const to = locations.get(edge.to);
        if (!from || !to) continue;
        const mutual = edges.some((candidate) => candidate.from === edge.to && candidate.to === edge.from);
        const pairKey = [edge.from, edge.to].sort().join(":");
        if (mutual && drawnMutual.has(pairKey)) continue;
        if (mutual) drawnMutual.add(pairKey);
        drawArrow(context, from, to, mutual ? "rgba(17, 111, 87, .58)" : "rgba(0, 71, 171, .36)", mutual ? 3.2 : 1.6, false);
      }

      for (const concern of data.relationshipConcerns ?? []) {
        if (!concern.studentIdB || concern.status === "해소 관찰") continue;
        const from = locations.get(concern.studentIdA);
        const to = locations.get(concern.studentIdB);
        if (from && to) drawArrow(context, from, to, concern.severity === "높음" ? "rgba(205, 45, 45, .78)" : "rgba(235, 112, 52, .64)", concern.severity === "높음" ? 3.4 : 2.2, true);
      }

      for (const student of data.students) {
        const position = locations.get(student.id);
        if (!position) continue;
        const metric = metrics.find((entry) => entry.studentId === student.id);
        const selected = student.id === selectedId;
        const fill = metric?.signal === "관찰 필요" ? "#cf554b" : metric?.signal === "살펴보기" ? "#d9962f" : "#14765e";
        if (selected) {
          context.beginPath();
          context.arc(position.x, position.y, 22, 0, Math.PI * 2);
          context.fillStyle = "rgba(255, 218, 74, .38)";
          context.fill();
        }
        context.beginPath();
        context.arc(position.x, position.y, selected ? 16 : 14, 0, Math.PI * 2);
        context.fillStyle = fill;
        context.shadowColor = "rgba(9, 39, 77, .24)";
        context.shadowBlur = selected ? 10 : 5;
        context.fill();
        context.shadowBlur = 0;
        context.strokeStyle = "#ffffff";
        context.lineWidth = selected ? 3 : 2;
        context.stroke();
        context.fillStyle = "#ffffff";
        context.font = '800 10px "Malgun Gothic", sans-serif';
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(student.id.slice(-2), position.x, position.y + 0.5);
      }
      canvas.dataset.locations = JSON.stringify([...locations.entries()]);
    }

    drawRef.current = draw;
    draw();
    window.addEventListener("resize", draw);
    return () => window.removeEventListener("resize", draw);
  }, [data.relationshipConcerns, data.relationships, data.students, latestRound, metrics, selectedId]);

  function closestStudent(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas?.dataset.locations) return null;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const locations = JSON.parse(canvas.dataset.locations) as Array<[string, Point]>;
    const closest = locations.map(([id, position]) => ({ id, distance: Math.hypot(x - position.x, y - position.y) })).sort((a, b) => a.distance - b.distance)[0];
    return closest?.distance <= 24 ? closest.id : null;
  }

  function handlePointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    const id = closestStudent(event);
    if (!id) return;
    draggingRef.current = id;
    movedRef.current = false;
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!draggingRef.current || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    positionsRef.current.set(draggingRef.current, {
      x: Math.min(.94, Math.max(.06, (event.clientX - rect.left) / rect.width)),
      y: Math.min(.92, Math.max(.08, (event.clientY - rect.top) / rect.height)),
    });
    movedRef.current = true;
    drawRef.current();
  }

  function handlePointerUp(event: React.PointerEvent<HTMLCanvasElement>) {
    const id = draggingRef.current;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    draggingRef.current = null;
    setDragging(false);
    if (id && !movedRef.current) onSelect(id);
  }

  function resetLayout() {
    positionsRef.current = initialPositions(data.students.map((student) => student.id));
    drawRef.current();
  }

  return (
    <div className="network-stage">
      <canvas
        ref={canvasRef}
        className={`network-canvas${dragging ? " dragging" : ""}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        aria-label="학생 번호 노드와 최신 회차 관계 연결을 보여주는 학급 소시오그램. 노드를 끌어 배치를 바꿀 수 있습니다."
      />
      <div className="network-tools"><span>노드를 마우스나 손가락으로 끌어 이동할 수 있어요.</span><button type="button" onClick={resetLayout}>↻ 배치 초기화</button></div>
    </div>
  );
}
