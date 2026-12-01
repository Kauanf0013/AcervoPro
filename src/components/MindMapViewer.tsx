"use client";

import { useState, useMemo, useRef, type MouseEvent } from "react";

export interface MindMapTopic {
  title: string;
  summary: string;
  keyPoints: string[];
}

interface MindMapViewerProps {
  centralTitle: string;
  overview?: string;
  topics: MindMapTopic[];
}

interface PositionedSubNode {
  id: string;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface PositionedTopicNode {
  id: string;
  index: number;
  side: "left" | "right";
  topic: MindMapTopic;
  x: number;
  y: number;
  width: number;
  height: number;
  color: (typeof BRANCH_COLORS)[number];
  subNodes: PositionedSubNode[];
}

const BRANCH_COLORS = [
  {
    stroke: "#4f46e5",
    badge: "bg-indigo-600 text-white",
    border: "border-indigo-400",
    pill: "bg-indigo-50 text-indigo-800 border-indigo-200",
    dot: "bg-indigo-500",
  },
  {
    stroke: "#059669",
    badge: "bg-emerald-600 text-white",
    border: "border-emerald-400",
    pill: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dot: "bg-emerald-500",
  },
  {
    stroke: "#d97706",
    badge: "bg-amber-600 text-white",
    border: "border-amber-400",
    pill: "bg-amber-50 text-amber-900 border-amber-200",
    dot: "bg-amber-500",
  },
  {
    stroke: "#7c3aed",
    badge: "bg-violet-600 text-white",
    border: "border-violet-400",
    pill: "bg-violet-50 text-violet-800 border-violet-200",
    dot: "bg-violet-500",
  },
  {
    stroke: "#e11d48",
    badge: "bg-rose-600 text-white",
    border: "border-rose-400",
    pill: "bg-rose-50 text-rose-800 border-rose-200",
    dot: "bg-rose-500",
  },
  {
    stroke: "#0284c7",
    badge: "bg-sky-600 text-white",
    border: "border-sky-400",
    pill: "bg-sky-50 text-sky-800 border-sky-200",
    dot: "bg-sky-500",
  },
];

function estimateBoxHeight(text: string, charsPerLine: number, minHeight: number): number {
  const lines = Math.max(1, Math.ceil(text.length / charsPerLine));
  return Math.max(minHeight, lines * 18 + 22);
}

export function MindMapViewer({ centralTitle, overview, topics }: MindMapViewerProps) {
  const [zoom, setZoom] = useState(0.92);
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const [selectedTopicIndex, setSelectedTopicIndex] = useState<number | null>(null);

  // Suporte para arrastar o mapa com o mouse
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0, scrollLeft: 0, scrollTop: 0 });

  function toggleCollapse(id: string) {
    setCollapsedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function handleMouseDown(e: MouseEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("button")) return;
    const el = scrollContainerRef.current;
    if (!el) return;
    isDraggingRef.current = true;
    dragStartRef.current = {
      x: e.pageX - el.offsetLeft,
      y: e.pageY - el.offsetTop,
      scrollLeft: el.scrollLeft,
      scrollTop: el.scrollTop,
    };
  }

  function handleMouseMove(e: MouseEvent<HTMLDivElement>) {
    if (!isDraggingRef.current) return;
    const el = scrollContainerRef.current;
    if (!el) return;
    e.preventDefault();
    const x = e.pageX - el.offsetLeft;
    const y = e.pageY - el.offsetTop;
    el.scrollLeft = dragStartRef.current.scrollLeft - (x - dragStartRef.current.x);
    el.scrollTop = dragStartRef.current.scrollTop - (y - dragStartRef.current.y);
  }

  function handleMouseUpOrLeave() {
    isDraggingRef.current = false;
  }

  // Cálculo geométrico do mapa mental (Tema Central + Ramos à Esquerda e à Direita)
  const layout = useMemo(() => {
    const CANVAS_WIDTH = 1440;
    const CENTER_X = CANVAS_WIDTH / 2;
    const ROOT_WIDTH = 230;
    const TOPIC_WIDTH = 215;
    const SUB_WIDTH = 225;
    const SUB_GAP_Y = 14;
    const TOPIC_GAP_Y = 30;
    const PADDING_Y = 48;

    const safeTopics =
      topics.length > 0
        ? topics
        : [
            {
              title: "Conceitos Principais",
              summary: overview || "Conteúdo principal extraído do material.",
              keyPoints: ["Ideia central", "Pontos importantes"],
            },
          ];

    const splitIndex = Math.ceil(safeTopics.length / 2);
    const rightList = safeTopics.slice(0, splitIndex).map((topic, idx) => ({
      topic,
      originalIndex: idx,
    }));
    const leftList = safeTopics.slice(splitIndex).map((topic, idx) => ({
      topic,
      originalIndex: splitIndex + idx,
    }));

    function buildSide(
      items: { topic: MindMapTopic; originalIndex: number }[],
      side: "left" | "right"
    ) {
      const blocks = items.map(({ topic, originalIndex }) => {
        const id = `topic-${originalIndex}`;
        const isCollapsed = Boolean(collapsedIds[id]);
        const points = isCollapsed ? [] : topic.keyPoints || [];
        const topicHeight = estimateBoxHeight(topic.title, 22, 54);

        const subHeights = points.map((pt) => estimateBoxHeight(pt, 25, 42));
        const totalSubsHeight =
          subHeights.length > 0
            ? subHeights.reduce((acc, h) => acc + h, 0) + (subHeights.length - 1) * SUB_GAP_Y
            : 0;

        const blockHeight = Math.max(topicHeight, totalSubsHeight);

        return {
          id,
          originalIndex,
          topic,
          points,
          topicHeight,
          subHeights,
          blockHeight,
        };
      });

      const totalSideHeight =
        blocks.length > 0
          ? blocks.reduce((acc, b) => acc + b.blockHeight, 0) +
            (blocks.length - 1) * TOPIC_GAP_Y
          : 200;

      return { side, blocks, totalSideHeight };
    }

    const rightSide = buildSide(rightList, "right");
    const leftSide = buildSide(leftList, "left");

    const canvasHeight = Math.max(
      520,
      Math.max(rightSide.totalSideHeight, leftSide.totalSideHeight) + PADDING_Y * 2
    );
    const rootY = canvasHeight / 2;
    const rootHeight = estimateBoxHeight(centralTitle, 20, 76);

    function positionSide(sideData: ReturnType<typeof buildSide>): PositionedTopicNode[] {
      let currentY = (canvasHeight - sideData.totalSideHeight) / 2;
      const result: PositionedTopicNode[] = [];

      const topicX =
        sideData.side === "right"
          ? CENTER_X + ROOT_WIDTH / 2 + 95
          : CENTER_X - ROOT_WIDTH / 2 - 95 - TOPIC_WIDTH;

      const subX =
        sideData.side === "right"
          ? topicX + TOPIC_WIDTH + 65
          : topicX - 65 - SUB_WIDTH;

      for (const block of sideData.blocks) {
        const topicCenterY = currentY + block.blockHeight / 2;
        const color = BRANCH_COLORS[block.originalIndex % BRANCH_COLORS.length];

        const subNodes: PositionedSubNode[] = [];
        if (block.points.length > 0) {
          const totalSubsHeight =
            block.subHeights.reduce((a, b) => a + b, 0) +
            (block.subHeights.length - 1) * SUB_GAP_Y;
          let subCursorY = topicCenterY - totalSubsHeight / 2;

          block.points.forEach((pt, subIdx) => {
            const h = block.subHeights[subIdx];
            subNodes.push({
              id: `${block.id}-sub-${subIdx}`,
              text: pt,
              x: subX,
              y: subCursorY + h / 2,
              width: SUB_WIDTH,
              height: h,
            });
            subCursorY += h + SUB_GAP_Y;
          });
        }

        result.push({
          id: block.id,
          index: block.originalIndex,
          side: sideData.side,
          topic: block.topic,
          x: topicX,
          y: topicCenterY,
          width: TOPIC_WIDTH,
          height: block.topicHeight,
          color,
          subNodes,
        });

        currentY += block.blockHeight + TOPIC_GAP_Y;
      }

      return result;
    }

    return {
      width: CANVAS_WIDTH,
      height: canvasHeight,
      centerX: CENTER_X,
      rootY,
      rootWidth: ROOT_WIDTH,
      rootHeight,
      nodes: [...positionSide(rightSide), ...positionSide(leftSide)],
    };
  }, [centralTitle, overview, topics, collapsedIds]);

  const selectedTopic =
    selectedTopicIndex !== null && topics[selectedTopicIndex] ? topics[selectedTopicIndex] : null;

  return (
    <div className="space-y-4">
      {/* Barra de controles do Mapa Mental */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5">
        <div className="text-xs text-slate-600">
          Clique em um <strong>ramo</strong> para ler a explicação ou no botão <strong>− / +</strong> para recolher subtópicos. Arraste para navegar.
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.1).toFixed(2))))}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
            title="Diminuir zoom"
          >
            −
          </button>
          <span className="min-w-[48px] text-center text-xs font-semibold text-slate-700">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.35, Number((z + 0.1).toFixed(2))))}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
            title="Aumentar zoom"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(0.92);
              setCollapsedIds({});
            }}
            className="ml-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            Resetar
          </button>
        </div>
      </div>

      {/* Área do Mapa Mental (Arrastável + Zoom) */}
      <div
        ref={scrollContainerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUpOrLeave}
        onMouseLeave={handleMouseUpOrLeave}
        className="relative max-h-[72vh] w-full cursor-grab overflow-auto rounded-2xl border border-slate-200 bg-slate-50/70 active:cursor-grabbing"
        style={{
          backgroundImage: "radial-gradient(#cbd5e1 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}
      >
        <div
          style={{
            width: layout.width * zoom,
            height: layout.height * zoom,
            position: "relative",
            margin: "0 auto",
          }}
        >
          <div
            style={{
              width: layout.width,
              height: layout.height,
              transform: `scale(${zoom})`,
              transformOrigin: "top left",
              position: "relative",
            }}
          >
            {/* Camada SVG: Linhas Curvas (Bezier) conectando o Centro aos Ramos */}
            <svg
              width={layout.width}
              height={layout.height}
              className="pointer-events-none absolute inset-0"
            >
              {layout.nodes.map((node) => {
                const startX =
                  node.side === "right"
                    ? layout.centerX + layout.rootWidth / 2
                    : layout.centerX - layout.rootWidth / 2;
                const startY = layout.rootY;

                const endX = node.side === "right" ? node.x : node.x + node.width;
                const endY = node.y;

                const controlOffset = (endX - startX) * 0.5;
                const mainPath = `M ${startX} ${startY} C ${startX + controlOffset} ${startY}, ${
                  endX - controlOffset
                } ${endY}, ${endX} ${endY}`;

                return (
                  <g key={`lines-${node.id}`}>
                    <path
                      d={mainPath}
                      fill="none"
                      stroke={node.color.stroke}
                      strokeWidth={3}
                      strokeLinecap="round"
                      opacity={0.85}
                    />

                    {node.subNodes.map((sub) => {
                      const subStartX = node.side === "right" ? node.x + node.width : node.x;
                      const subStartY = node.y;
const subEndX = node.side === "right" ? sub.x : sub.x + sub.width;                      const subEndY = sub.y;
                      const subCtrl = (subEndX - subStartX) * 0.5;

                      const subPath = `M ${subStartX} ${subStartY} C ${
                        subStartX + subCtrl
                      } ${subStartY}, ${subEndX - subCtrl} ${subEndY}, ${subEndX} ${subEndY}`;

                      return (
                        <path
                          key={`line-${sub.id}`}
                          d={subPath}
                          fill="none"
                          stroke={node.color.stroke}
                          strokeWidth={1.8}
                          strokeDasharray="none"
                          opacity={0.6}
                        />
                      );
                    })}
                  </g>
                );
              })}
            </svg>

            {/* NÓ CENTRAL (TEMA PRINCIPAL) */}
            <div
              style={{
                left: layout.centerX - layout.rootWidth / 2,
                top: layout.rootY - layout.rootHeight / 2,
                width: layout.rootWidth,
                minHeight: layout.rootHeight,
              }}
              className="absolute z-20 flex flex-col items-center justify-center rounded-2xl border-2 border-indigo-500 bg-gradient-to-br from-indigo-600 to-violet-700 px-4 py-3 text-center text-white shadow-xl"
            >
              <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-200">
                Tema Central
              </span>
              <p className="mt-1 text-sm font-extrabold leading-snug">{centralTitle}</p>
            </div>

            {/* RAMOS PRINCIPAIS E SUBTÓPICOS */}
            {layout.nodes.map((node) => {
              const isSelected = selectedTopicIndex === node.index;
              const isCollapsed = Boolean(collapsedIds[node.id]);
              const hasSubs = (node.topic.keyPoints || []).length > 0;

              return (
                <div key={node.id}>
                  {/* Nó do Ramo Principal (Tópico) */}
                  <div
                    style={{
                      left: node.x,
                      top: node.y - node.height / 2,
                      width: node.width,
                      minHeight: node.height,
                    }}
                    className={`absolute z-10 flex items-center justify-between gap-2 rounded-xl border-2 bg-white px-3.5 py-2.5 shadow-md transition ${
                      node.color.border
                    } ${isSelected ? "ring-4 ring-indigo-300" : "hover:shadow-lg"}`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedTopicIndex(isSelected ? null : node.index)
                      }
                      className="flex-1 text-left"
                    >
                      <span
                        className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${node.color.badge}`}
                      >
                        Ramo {node.index + 1}
                      </span>
                      <p className="mt-1 text-xs font-bold leading-snug text-slate-900">
                        {node.topic.title}
                      </p>
                    </button>

                    {hasSubs && (
                      <button
                        type="button"
                        onClick={() => toggleCollapse(node.id)}
                        title={isCollapsed ? "Expandir subtópicos" : "Recolher subtópicos"}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-xs font-bold text-slate-700 hover:bg-slate-200"
                      >
                        {isCollapsed ? "+" : "−"}
                      </button>
                    )}
                  </div>

                  {/* Sub-ramos (Key Points puxados de cada tópico) */}
                  {node.subNodes.map((sub) => (
                    <div
                      key={sub.id}
                      style={{
                        left: sub.x,
                        top: sub.y - sub.height / 2,
                        width: sub.width,
                        minHeight: sub.height,
                      }}
                      className={`absolute z-10 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs leading-snug shadow-sm ${node.color.pill}`}
                    >
                      <span className={`h-2 w-2 shrink-0 rounded-full ${node.color.dot}`} />
                      <span className="font-medium">{sub.text}</span>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Painel de detalhe quando o aluno clica em algum ramo do mapa */}
      {selectedTopic && (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                Detalhe do Ramo Selecionado
              </span>
              <h4 className="mt-0.5 text-base font-bold text-slate-900">
                {selectedTopic.title}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setSelectedTopicIndex(null)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Fechar
            </button>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-700">{selectedTopic.summary}</p>
        </div>
      )}
    </div>
  );
}