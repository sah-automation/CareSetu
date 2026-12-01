// #990: the one doctor-patient photo resolver behind the review queue, cases,
// and patients cards. A presence-only row never carries a storage key (ADR-0020),
// so the card asks this hook for a renderable source instead. These tests pin the
// observable contract: no fetch without presence, one read per patient however
// many cards show them, gated bytes presented as an object URL, and a silent
// initials fallback on denial or transport failure.

import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  useDoctorPatientPhotoSource,
  type DoctorPatientPhotoReader,
} from "./useDoctorPatientPhotoSource";
import { ApiError } from "@/lib/api-errors";

function denied(): ApiError {
  return new ApiError({
    code: "DOCTOR_CONSOLE_ACCESS_DENIED",
    message: "no live grant",
    trace_id: "trace-990",
    details: {},
  });
}

const PATIENT_ID = 7;
const OTHER_PATIENT_ID = 8;

let reader: ReturnType<typeof vi.fn<DoctorPatientPhotoReader>>;
let warnSpy: ReturnType<typeof vi.spyOn>;
let originalCreate: typeof URL.createObjectURL;
let originalRevoke: typeof URL.revokeObjectURL;
let created: number;

beforeEach(() => {
  warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  reader = vi
    .fn<DoctorPatientPhotoReader>()
    .mockResolvedValue(new Blob(["photo"], { type: "image/png" }));
  originalCreate = URL.createObjectURL;
  originalRevoke = URL.revokeObjectURL;
  created = 0;
  URL.createObjectURL = vi.fn(
    () => `blob:http://localhost/doctor-photo-${(created += 1)}`,
  ) as unknown as typeof URL.createObjectURL;
  URL.revokeObjectURL = vi.fn() as unknown as typeof URL.revokeObjectURL;
});

afterEach(() => {
  // Unmount first: the cache entry lives until its last holder lets go.
  cleanup();
  URL.createObjectURL = originalCreate;
  URL.revokeObjectURL = originalRevoke;
  warnSpy.mockRestore();
});

function renderSource(
  patientId: number | null,
  hasPhoto: boolean,
  read: DoctorPatientPhotoReader = reader,
) {
  return renderHook(
    (props: { patientId: number | null; hasPhoto: boolean }) =>
      useDoctorPatientPhotoSource(props.patientId, props.hasPhoto, read),
    { initialProps: { patientId, hasPhoto } },
  );
}

describe("useDoctorPatientPhotoSource", () => {
  it("asks the gated route for the patient's bytes and returns an object URL", async () => {
    const { result } = renderSource(PATIENT_ID, true);

    await waitFor(() =>
      expect(result.current.src).toBe("blob:http://localhost/doctor-photo-1"),
    );
    expect(reader).toHaveBeenCalledTimes(1);
    expect(reader).toHaveBeenCalledWith(PATIENT_ID);
  });

  it("never asks for bytes when presence is false or the patient is unknown", () => {
    const noPhoto = renderSource(PATIENT_ID, false);
    const noPatient = renderSource(null, true);

    expect(noPhoto.result.current.src).toBeNull();
    expect(noPatient.result.current.src).toBeNull();
    expect(reader).not.toHaveBeenCalled();
  });

  it("shares one read between cards for the same patient", async () => {
    const first = renderSource(PATIENT_ID, true);
    const second = renderSource(PATIENT_ID, true);

    await waitFor(() => expect(first.result.current.src).not.toBeNull());
    expect(reader).toHaveBeenCalledTimes(1);
    expect(second.result.current.src).toBe(
      "blob:http://localhost/doctor-photo-2",
    );

    const other = renderSource(OTHER_PATIENT_ID, true);
    await waitFor(() => expect(other.result.current.src).not.toBeNull());
    expect(reader).toHaveBeenCalledTimes(2);
    expect(reader).toHaveBeenLastCalledWith(OTHER_PATIENT_ID);
  });

  it("falls back silently when the consent gate refuses the read", async () => {
    reader.mockRejectedValueOnce(denied());

    const { result } = renderSource(PATIENT_ID, true);

    await waitFor(() => expect(reader).toHaveBeenCalledTimes(1));
    expect(result.current.src).toBeNull();
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it("falls back silently when the transport fails", async () => {
    reader.mockRejectedValueOnce(new TypeError("offline"));

    const { result } = renderSource(PATIENT_ID, true);

    await waitFor(() => expect(reader).toHaveBeenCalledTimes(1));
    expect(result.current.src).toBeNull();
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  it("revokes each consumer's object URL on teardown", async () => {
    const first = renderSource(PATIENT_ID, true);
    const second = renderSource(PATIENT_ID, true);
    await waitFor(() => expect(first.result.current.src).not.toBeNull());

    first.unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith(
      "blob:http://localhost/doctor-photo-1",
    );
    expect(second.result.current.src).toBe(
      "blob:http://localhost/doctor-photo-2",
    );

    second.unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
    expect(URL.revokeObjectURL).toHaveBeenLastCalledWith(
      "blob:http://localhost/doctor-photo-2",
    );
  });
});
