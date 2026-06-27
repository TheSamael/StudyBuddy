import React, { useEffect, useRef, useState } from 'react';
import { Pencil, Palette, Trash2, ShieldAlert } from 'lucide-react';

interface DrawingBoardProps {
  initialData?: string;
  onChange: (dataUrl: string) => void;
  theme: 'light' | 'dark';
}

export default function DrawingBoard({ initialData, onChange, theme }: DrawingBoardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [color, setColor] = useState('#4338CA'); // Calming Indigo default
  const [tool, setTool] = useState<'pencil' | 'crayon' | 'eraser'>('pencil');
  const [isDrawing, setIsDrawing] = useState(false);
  const drawingHistory = useRef<string[]>([]);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);

  const calmingColors = [
    { name: 'Sky Blue', hex: '#38BDF8' },
    { name: 'Sage Green', hex: '#34D399' },
    { name: 'Rose Dust', hex: '#F472B6' },
    { name: 'Warm Amber', hex: '#FB923C' },
    { name: 'Calming Indigo', hex: '#6366F1' },
    { name: 'Zen Charcoal', hex: theme === 'dark' ? '#F1F5F9' : '#1E293B' },
  ];

  // Tool setup (opacity and thickness)
  const getToolSettings = () => {
    switch (tool) {
      case 'pencil':
        return { width: 3, alpha: 1.0, cap: 'round' as const };
      case 'crayon':
        return { width: 14, alpha: 0.25, cap: 'round' as const };
      case 'eraser':
        return { width: 25, alpha: 1.0, cap: 'round' as const };
    }
  };

  // Setup Responsive Canvas Sizing using ResizeObserver
  useEffect(() => {
    if (!canvasRef.current || !containerRef.current) return;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let resizeTimeout: NodeJS.Timeout;

    const resizeObserver = new ResizeObserver((entries) => {
      for (let entry of entries) {
        const { width, height } = entry.contentRect;
        
        // Prevent continuous redraw flickering during dragging resize
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(() => {
          // Store current canvas content to restore after resize
          const tempImage = new Image();
          const currentData = canvas.toDataURL();
          
          tempImage.onload = () => {
            canvas.width = width || 400;
            canvas.height = height || 300;
            
            // Re-fill background depending on theme
            ctx.fillStyle = theme === 'dark' ? '#0F172A' : '#FAFAF9';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            // Restore previous drawing
            ctx.drawImage(tempImage, 0, 0, canvas.width, canvas.height);
          };
          tempImage.src = currentData;
        }, 100);
      }
    });

    resizeObserver.observe(container);

    // Initial fill background
    setTimeout(() => {
      if (canvas.width === 0 || canvas.height === 0) {
        canvas.width = container.clientWidth || 500;
        canvas.height = container.clientHeight || 400;
      }
      ctx.fillStyle = theme === 'dark' ? '#0F172A' : '#FAFAF9';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Restore initial data if provided
      if (initialData) {
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, 0, 0);
        };
        img.src = initialData;
      }
    }, 150);

    return () => {
      resizeObserver.disconnect();
      clearTimeout(resizeTimeout);
    };
  }, [theme, initialData]);

  // Drawing event handlers
  const getCoordinates = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return null;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();

    let clientX = 0;
    let clientY = 0;

    if ('touches' in e) {
      if (e.touches.length === 0) return null;
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const coords = getCoordinates(e);
    if (!coords) return;

    setIsDrawing(true);
    lastPoint.current = coords;

    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      const { width, alpha, cap } = getToolSettings();
      ctx.beginPath();
      ctx.moveTo(coords.x, coords.y);
      ctx.lineWidth = width;
      ctx.lineCap = cap;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = tool === 'eraser' ? (theme === 'dark' ? '#0F172A' : '#FAFAF9') : color;
      ctx.globalAlpha = alpha;
    }
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !lastPoint.current) return;
    e.preventDefault();

    const coords = getCoordinates(e);
    if (!coords) return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      const { width, alpha } = getToolSettings();
      ctx.strokeStyle = tool === 'eraser' ? (theme === 'dark' ? '#0F172A' : '#FAFAF9') : color;
      ctx.lineWidth = width;
      ctx.globalAlpha = alpha;

      ctx.beginPath();
      ctx.moveTo(lastPoint.current.x, lastPoint.current.y);
      ctx.lineTo(coords.x, coords.y);
      ctx.stroke();

      lastPoint.current = coords;
    }
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    lastPoint.current = null;

    if (canvasRef.current) {
      onChange(canvasRef.current.toDataURL());
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.fillStyle = theme === 'dark' ? '#0F172A' : '#FAFAF9';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      onChange(canvas.toDataURL());
    }
  };

  return (
    <div className="flex flex-col h-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800" id="drawing-board-container">
      {/* Tool Palette Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800" id="canvas-tools-header">
        <div className="flex items-center gap-2">
          {/* Pencil */}
          <button
            id="tool-pencil"
            onClick={() => setTool('pencil')}
            className={`p-2 rounded-lg transition-all ${
              tool === 'pencil'
                ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 ring-2 ring-indigo-500/20'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
            title="Fine Pencil"
          >
            <Pencil className="w-4 h-4" />
          </button>

          {/* Crayon */}
          <button
            id="tool-crayon"
            onClick={() => setTool('crayon')}
            className={`p-2 rounded-lg transition-all flex items-center gap-1.5 ${
              tool === 'crayon'
                ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 ring-2 ring-indigo-500/20'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
            title="Calming Crayon (Thick & Translucent)"
          >
            <Palette className="w-4 h-4" />
            <span className="text-xs font-semibold">Crayon</span>
          </button>

          {/* Eraser */}
          <button
            id="tool-eraser"
            onClick={() => setTool('eraser')}
            className={`p-2 rounded-lg transition-all flex items-center gap-1.5 ${
              tool === 'eraser'
                ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 ring-2 ring-indigo-500/20'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
            title="Canvas Eraser"
          >
            <div className="w-4 h-4 border border-current rounded-sm rotate-12 flex items-center justify-center text-xs font-bold">E</div>
            <span className="text-xs font-semibold">Eraser</span>
          </button>
        </div>

        {/* Calming Colors selection */}
        <div className="flex items-center gap-1.5" id="color-palette-selectors">
          {calmingColors.map((c) => (
            <button
              id={`color-pick-${c.name.toLowerCase().replace(' ', '-')}`}
              key={c.name}
              onClick={() => {
                setColor(c.hex);
                if (tool === 'eraser') setTool('pencil');
              }}
              style={{ backgroundColor: c.hex }}
              className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer hover:scale-110 active:scale-95 ${
                color === c.hex && tool !== 'eraser'
                  ? 'border-indigo-600 scale-110 shadow-md ring-2 ring-indigo-500/10'
                  : 'border-white/40 dark:border-slate-700'
              }`}
              title={c.name}
            />
          ))}
        </div>

        {/* Clear Button */}
        <button
          id="canvas-clear"
          onClick={clearCanvas}
          className="p-1.5 px-2.5 text-xs text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/20 rounded-lg flex items-center gap-1 transition-colors"
          title="Clear Board"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear</span>
        </button>
      </div>

      {/* Canvas Area Container */}
      <div
        ref={containerRef}
        className="relative flex-grow w-full bg-slate-50 dark:bg-slate-900 overflow-hidden cursor-crosshair min-h-[300px]"
        id="canvas-draw-area-container"
      >
        <canvas
          id="studybuddy-drawing-canvas"
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="block w-full h-full touch-none"
        />

        {/* Calm Drawing Affirmation */}
        <div className="absolute bottom-3 left-3 bg-white/80 dark:bg-slate-950/80 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-200/50 dark:border-slate-800/50 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 pointer-events-none select-none">
          <ShieldAlert className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
          <span>Let your mind drift. Doodle or draw whatever feels calming.</span>
        </div>
      </div>
    </div>
  );
}
