"use client";

import { useRef, useState } from "react";
import { PenTool, Upload, RotateCcw } from "lucide-react";

interface SignatureStampPadProps {
  value: string;
  onChange: (dataUrl: string) => void;
  label?: string;
}

export function SignatureStampPad({
  value,
  onChange,
  label = "Authorised Signature / Company Stamp",
}: SignatureStampPadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState(false);

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    setDrawing(true);
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const endDraw = () => {
    if (!drawing) return;
    setDrawing(false);
    const canvas = canvasRef.current;
    if (canvas) {
      onChange(canvas.toDataURL("image/png"));
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    onChange("");
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onChange(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#0F172A]">{label}</span>
        <div className="flex items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:bg-slate-50">
            <Upload className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
            Upload Stamp/Sign
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileUpload}
              className="visually-hidden"
            />
          </label>
          <button
            type="button"
            onClick={clearCanvas}
            className="inline-flex items-center gap-1 rounded-md border border-[#E4E7EC] bg-white px-2.5 py-1 text-xs font-medium text-[#475569] hover:text-[#0F172A]"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Clear
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-[#E4E7EC] bg-white p-2">
          <div className="mb-1 flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-[#475569]">
            <PenTool className="h-3 w-3" aria-hidden="true" />
            Draw Signature Here
          </div>
          <canvas
            ref={canvasRef}
            width={320}
            height={110}
            onPointerDown={startDraw}
            onPointerMove={moveDraw}
            onPointerUp={endDraw}
            onPointerLeave={endDraw}
            className="w-full h-28 touch-none rounded border border-dashed border-slate-300 bg-[#F7F8FA] cursor-crosshair"
          />
        </div>

        <div className="flex flex-col justify-center rounded-lg border border-[#E4E7EC] bg-[#F7F8FA] p-3">
          <span className="text-[10px] font-medium uppercase tracking-wider text-[#475569]">
            Captured Preview
          </span>
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={value}
              alt="Captured vendor stamp or signature"
              className="mt-2 h-20 max-w-full object-contain rounded bg-white p-1 border border-[#E4E7EC]"
            />
          ) : (
            <p className="mt-2 text-xs text-[#475569]">
              Draw on the pad or upload a PNG/JPEG stamp image.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
