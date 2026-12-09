import { http, HttpResponse } from "msw";

export const handlers = [
  http.get("http://localhost:8000/v1/auth/dev/otp", () => {
    return HttpResponse.json({ otp: "123456" });
  }),

  http.post("http://localhost:8000/v1/auth/register", () => {
    return HttpResponse.json({ success: true });
  }),

  http.post("http://localhost:8000/v1/auth/verify", () => {
    return HttpResponse.json({
      access_token: "mock-token",
      refresh_token: "mock-refresh",
    });
  }),

  http.get("http://localhost:8000/v1/doctors/profile", () => {
    return HttpResponse.json({
      id: "doc-1",
      name: "Dr. Test",
      specialty: "Cardiology",
      practice_name: "Test Clinic",
      city: "Mumbai",
      state: "Maharashtra",
      pincode: "400001",
    });
  }),

  http.get("http://localhost:8000/v1/doctors/:id", () => {
    return HttpResponse.json({
      id: "doc-1",
      name: "Dr. Test",
      specialty: "Cardiology",
      practice_name: "Test Clinic",
    });
  }),

  http.get("http://localhost:8000/v1/patients/me", () => {
    return HttpResponse.json({
      id: "patient-1",
      name: "Test Patient",
      phone: "+919000000001",
    });
  }),

  http.get("http://localhost:8000/v1/intake/:id", () => {
    return HttpResponse.json({
      id: "intake-1",
      status: "completed",
      transcript: "Test transcript",
      pre_summary: "Test summary",
    });
  }),

  http.get("http://localhost:8000/v1/observability/*", () => {
    return HttpResponse.json({ data: [] });
  }),

  http.get("http://localhost:8000/health", () => {
    return HttpResponse.json({ status: "ok" });
  }),

  http.all("http://localhost:8000/*", () => {
    return new HttpResponse(null, { status: 404 });
  }),
];
