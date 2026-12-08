"use client";
import { useAsync } from "@/hooks/use-async";
import { errorMessage } from "@/hooks/use-job";
import { decodeAudio } from "@/lib/processors/audio/core";

/** Decodes an audio file to PCM whenever the file changes. */
export function useDecodedAudio(file: File | undefined) {
  const r = useAsync(file ? () => decodeAudio(file) : null, [file]);
  return { pcm: r.value ?? null, busy: r.loading, err: r.error ? errorMessage(r.error) : "" };
}
