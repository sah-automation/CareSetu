"use client";

import { useEffect, useRef, useState } from "react";

import { ApiError } from "@/lib/api-errors";

import { fetchDoctorPatientPhoto } from "./api";

export type DoctorPatientPhotoReader = (patientId: number) => Promise<Blob>;

export interface DoctorPatientPhotoSource {
  src: string | null;
}

interface CacheEntry {
  ready: Promise<Blob | null>;
  holders: number;
}

const NO_SOURCE: DoctorPatientPhotoSource = { src: null };
const CACHE = new Map<number, CacheEntry>();

const EXPECTED_FALLBACK_CODES: ReadonlySet<string> = new Set([
  "DOCTOR_CONSOLE_ACCESS_DENIED",
  "PROFILE_PHOTO_NOT_FOUND",
]);

async function resolve(
  read: DoctorPatientPhotoReader,
  patientId: number,
): Promise<Blob | null> {
  try {
    return await read(patientId);
  } catch (error) {
    if (
      !(error instanceof ApiError && EXPECTED_FALLBACK_CODES.has(error.code))
    ) {
      console.warn(
        "[doctor-patient-photo] gated read failed; using initials",
        error instanceof ApiError ? { trace_id: error.traceId } : undefined,
      );
    }
    return null;
  }
}

function acquire(
  patientId: number,
  read: DoctorPatientPhotoReader,
): CacheEntry {
  const cached = CACHE.get(patientId);
  if (cached !== undefined) {
    cached.holders += 1;
    return cached;
  }
  const entry: CacheEntry = { ready: resolve(read, patientId), holders: 1 };
  CACHE.set(patientId, entry);
  return entry;
}

function release(patientId: number, entry: CacheEntry): void {
  entry.holders -= 1;
  if (entry.holders > 0) return;
  CACHE.delete(patientId);
}

export function useDoctorPatientPhotoSource(
  patientId: number | null,
  hasPhoto: boolean,
  read: DoctorPatientPhotoReader = fetchDoctorPatientPhoto,
): DoctorPatientPhotoSource {
  const [source, setSource] = useState<DoctorPatientPhotoSource>(NO_SOURCE);
  const reader = useRef(read);
  reader.current = read;

  useEffect(() => {
    if (patientId == null || !hasPhoto) {
      setSource(NO_SOURCE);
      return;
    }
    if (typeof URL.createObjectURL !== "function") {
      setSource(NO_SOURCE);
      return;
    }
    let live = true;
    let objectUrl: string | null = null;
    setSource(NO_SOURCE);
    const entry = acquire(patientId, reader.current);

    void entry.ready.then((blob) => {
      if (!live || blob == null) return;
      objectUrl = URL.createObjectURL(blob);
      setSource({ src: objectUrl });
    });

    return () => {
      live = false;
      if (objectUrl != null) URL.revokeObjectURL(objectUrl);
      release(patientId, entry);
    };
  }, [patientId, hasPhoto]);

  return source;
}
