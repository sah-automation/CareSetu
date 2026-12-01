"use client";

import { useEffect, useRef, useState } from "react";

import { ApiError } from "@/lib/api-errors";
import { fetchPartnerPhoto } from "@/lib/directory/profile";

const PHOTO_NOT_FOUND_CODES: ReadonlySet<string> = new Set([
  "PROFILE_PHOTO_NOT_FOUND",
  "DOCTOR_PROFILE_PHOTO_NOT_FOUND",
  "OPERATOR_PROFILE_PHOTO_NOT_FOUND",
  "PROVIDER_PROFILE_NOT_FOUND",
  "PARTNER_PHOTO_NOT_FOUND",
]);

export type PartnerPhotoReader = (partnerId: number) => Promise<Blob>;

export type PartnerPhotoSourceRequest =
  | { readonly kind: "presence"; readonly present: boolean }
  | { readonly kind: "reference"; readonly ref: string | null };

export function presencePhotoSource(
  present: boolean,
): PartnerPhotoSourceRequest {
  return { kind: "presence", present };
}

export function referencePhotoSource(
  ref: string | null,
): PartnerPhotoSourceRequest {
  return { kind: "reference", ref };
}

export interface PartnerPhotoSource {
  src: string | null;
  absent: boolean;
}

interface ResolvedPhoto {
  blob: Blob | null;
  absent: boolean;
}

interface CacheEntry {
  ready: Promise<ResolvedPhoto>;
  holders: number;
  sourceKey: string;
}

const NO_SOURCE: PartnerPhotoSource = { src: null, absent: false };
const ABSENT: PartnerPhotoSource = { src: null, absent: true };

const CACHE = new Map<number, CacheEntry>();

function requestKey(request: PartnerPhotoSourceRequest): string {
  return request.kind === "presence"
    ? `presence:${JSON.stringify(request.present)}`
    : `reference:${JSON.stringify(request.ref)}`;
}

async function resolveStoredPhoto(
  read: PartnerPhotoReader,
  partnerId: number,
): Promise<ResolvedPhoto> {
  try {
    return { blob: await read(partnerId), absent: false };
  } catch (err) {
    return {
      blob: null,
      absent: err instanceof ApiError && PHOTO_NOT_FOUND_CODES.has(err.code),
    };
  }
}

function acquire(
  partnerId: number,
  sourceKey: string,
  read: PartnerPhotoReader,
): CacheEntry {
  const cached = CACHE.get(partnerId);
  if (cached !== undefined && cached.sourceKey === sourceKey) {
    cached.holders += 1;
    return cached;
  }
  const entry: CacheEntry = {
    ready: resolveStoredPhoto(read, partnerId),
    holders: 1,
    sourceKey,
  };
  CACHE.set(partnerId, entry);
  return entry;
}

function release(partnerId: number, entry: CacheEntry): void {
  entry.holders -= 1;
  if (entry.holders > 0) return;
  if (CACHE.get(partnerId) === entry) {
    CACHE.delete(partnerId);
  }
}

export function usePartnerPhotoSource(
  partnerId: number,
  request: PartnerPhotoSourceRequest,
  read: PartnerPhotoReader = fetchPartnerPhoto,
): PartnerPhotoSource {
  const [source, setSource] = useState<PartnerPhotoSource>(NO_SOURCE);
  const reader = useRef(read);
  reader.current = read;
  const key = requestKey(request);
  const shouldRead =
    request.kind === "presence" ? request.present : request.ref !== null;

  useEffect(() => {
    if (!shouldRead) {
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
    const entry = acquire(partnerId, key, reader.current);

    void entry.ready.then((resolved) => {
      if (!live) return;
      if (resolved.blob == null) {
        setSource(resolved.absent ? ABSENT : NO_SOURCE);
        return;
      }
      objectUrl = URL.createObjectURL(resolved.blob);
      setSource({ src: objectUrl, absent: false });
    });

    return () => {
      live = false;
      if (objectUrl != null) {
        URL.revokeObjectURL(objectUrl);
      }
      release(partnerId, entry);
    };
  }, [partnerId, key, shouldRead]);

  return source;
}
