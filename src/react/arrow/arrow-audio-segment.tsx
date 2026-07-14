"use client";

import * as React from "react";
import { Input } from "../input";
import { SegmentSlider } from "./arrow-slider";

interface ArrowAudioSegmentProps {
  startSec: number;
  endSec: number;
  onStartSecChange: (value: number) => void;
  onEndSecChange: (value: number) => void;
  trackDurationSec?: number | null;
}

function parseTimeInput(str: string): number | null {
  const trimmed = str.trim();
  const colonIdx = trimmed.indexOf(":");
  if (colonIdx >= 0) {
    const mins = parseInt(trimmed.slice(0, colonIdx), 10);
    const secs = parseInt(trimmed.slice(colonIdx + 1), 10);
    if (!Number.isFinite(mins) || !Number.isFinite(secs)) return null;
    return mins * 60 + secs;
  }
  const n = parseInt(trimmed, 10);
  return Number.isFinite(n) ? n : null;
}

function TimeInput({
  id,
  value,
  min = 0,
  max,
  onChange,
  className,
}: {
  id?: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (seconds: number) => void;
  className?: string;
}) {
  const [localValue, setLocalValue] = React.useState(() => formatTimeLabel(value));
  const focusedRef = React.useRef(false);

  React.useEffect(() => {
    if (!focusedRef.current) setLocalValue(formatTimeLabel(value));
  }, [value]);

  const commit = () => {
    focusedRef.current = false;
    const parsed = parseTimeInput(localValue);
    if (parsed === null || !Number.isFinite(parsed)) {
      setLocalValue(formatTimeLabel(value));
      return;
    }
    const clamped = clampNumber(parsed, min, max ?? Infinity);
    onChange(clamped);
    setLocalValue(formatTimeLabel(clamped));
  };

  return (
    <Input
      id={id}
      type="text"
      inputMode="numeric"
      placeholder="0:00"
      value={localValue}
      className={className}
      onFocus={() => { focusedRef.current = true; }}
      onBlur={commit}
      onChange={(e) => setLocalValue(e.target.value)}
      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
    />
  );
}

function clampNumber(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function formatTimeLabel(seconds: number) {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function ArrowAudioSegment({
  startSec,
  endSec,
  onStartSecChange,
  onEndSecChange,
  trackDurationSec,
}: ArrowAudioSegmentProps) {
  const trackMaxSec =
    typeof trackDurationSec === "number" && Number.isFinite(trackDurationSec) && trackDurationSec > 0
      ? trackDurationSec
      : 60;
  const minSegmentDurationSec = Math.min(30, trackMaxSec);
  const segmentEndSec = Math.min(trackMaxSec, endSec);
  const segmentDurationSec = segmentEndSec - startSec;

  // Propagate display clamp back to parent state. Display alone already shows
  // valid bounds, but if parent state holds a past-end value (hydration of a
  // saved segment before trackDurationSec is known, etc.) it would leak into
  // outgoing messages. This keeps parent state in lockstep with what the user
  // actually sees.
  React.useEffect(() => {
    if (endSec > trackMaxSec) {
      onEndSecChange(trackMaxSec);
    }
    const maxStartSec = Math.max(0, trackMaxSec - minSegmentDurationSec);
    if (startSec > maxStartSec) {
      onStartSecChange(maxStartSec);
    }
  }, [endSec, startSec, trackMaxSec, minSegmentDurationSec, onEndSecChange, onStartSecChange]);

  const handleStartChange = React.useCallback(
    (nextStart: number) => {
      onStartSecChange(nextStart);
    },
    [onStartSecChange]
  );

  const handleEndChange = React.useCallback(
    (nextEnd: number) => {
      const constrained = clampNumber(
        nextEnd,
        startSec + minSegmentDurationSec,
        Math.min(trackMaxSec, startSec + 60)
      );
      onEndSecChange(constrained);
    },
    [minSegmentDurationSec, startSec, trackMaxSec, onEndSecChange]
  );

  return (
    <div className="space-y-3">
      <SegmentSlider
        min={0}
        max={trackMaxSec}
        step={1}
        start={startSec}
        end={segmentEndSec}
        minSegmentWidth={minSegmentDurationSec}
        showPlayhead={false}
        onStartChange={handleStartChange}
        onEndChange={handleEndChange}
        className="w-full"
      />
      <div className="flex items-end gap-1">
        <div className="flex flex-col items-start gap-0.5">
          <span className="text-[10px] text-muted-foreground">Start</span>
          <TimeInput
            value={startSec}
            min={0}
            max={Math.max(0, trackMaxSec - minSegmentDurationSec)}
            className="h-7 w-16 px-1.5 text-center text-xs"
            onChange={(nextStart) => {
              const clamped = clampNumber(nextStart, 0, Math.max(0, trackMaxSec - minSegmentDurationSec));
              onStartSecChange(clamped);
              if (clamped + minSegmentDurationSec > segmentEndSec) {
                onEndSecChange(Math.min(trackMaxSec, clamped + minSegmentDurationSec));
              }
            }}
          />
        </div>
        <div className="flex flex-1 flex-col items-center gap-0.5">
          <span className="text-[10px] text-muted-foreground">{segmentDurationSec}s</span>
        </div>
        <div className="flex flex-col items-end gap-0.5">
          <span className="text-[10px] text-muted-foreground">End</span>
          <TimeInput
            value={segmentEndSec}
            min={Math.min(trackMaxSec, startSec + minSegmentDurationSec)}
            max={Math.min(trackMaxSec, startSec + 60)}
            className="h-7 w-16 px-1.5 text-center text-xs"
            onChange={(nextEnd) => {
              const clamped = clampNumber(
                nextEnd,
                startSec + minSegmentDurationSec,
                Math.min(trackMaxSec, startSec + 60)
              );
              onEndSecChange(clamped);
            }}
          />
        </div>
      </div>
      {trackMaxSec > 0 && (
        <div className="text-right text-[11px] text-muted-foreground">
          Track duration: {formatTimeLabel(trackMaxSec)}
        </div>
      )}
    </div>
  );
}
