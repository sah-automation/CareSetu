"use client";

// PHASE-2.6 T09 (#200): session-aware landing target for public primary CTAs
// (blueprint §3.2 role-entry model). An authenticated visitor's Get started /
// Dashboard controls land on their role's dashboard home; everyone else gets
// the patient login surface. Shared by the header, hero, and final CTA so the
// session rule lives in exactly one place.
//
// #987: doctor-ness is a partner type, not an iam role. The partner status read
// from staff landing routing supplies the type; a failed read falls back to the
// role home instead of breaking public chrome.

import { useEffect, useState } from "react";

import { resolveRole, ROLE_HOME } from "@/components/dashboard/types";
import { useAuth } from "@/lib/auth/AuthContext";
import {
  fetchPartnerRouteState,
  type PartnerRouteState,
} from "@/lib/auth/staff-routing";
import { PATIENT_LOGIN_ROUTE } from "@/lib/directory/links";

interface PartnerHomeResolution extends PartnerRouteState {
  userId: number | null;
  roleHome: string;
}

export function useRoleHomeHref(): string {
  const { isAuthenticated, selectedRole, user } = useAuth();
  const [resolution, setResolution] = useState<PartnerHomeResolution | null>(
    null,
  );
  const roleHome = isAuthenticated
    ? ROLE_HOME[resolveRole(selectedRole)]
    : PATIENT_LOGIN_ROUTE;

  useEffect(() => {
    if (!isAuthenticated || roleHome !== ROLE_HOME.partner) {
      return;
    }
    let active = true;
    void fetchPartnerRouteState(user?.roles)
      .then((state) => {
        if (active) {
          setResolution({
            userId: user?.id ?? null,
            roleHome,
            ...state,
          });
        }
      })
      .catch(() => {
        if (active) {
          setResolution({
            userId: user?.id ?? null,
            roleHome,
            partnerState: undefined,
            partnerType: undefined,
          });
        }
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, roleHome, user?.roles, user?.id]);

  const resolved =
    resolution?.userId === (user?.id ?? null) &&
    resolution.roleHome === roleHome
      ? resolution
      : undefined;
  if (
    roleHome === ROLE_HOME.partner &&
    resolved?.partnerState === undefined &&
    resolved?.partnerType === "doctor"
  ) {
    return ROLE_HOME.doctor;
  }
  return roleHome;
}
