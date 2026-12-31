import { useQuery } from "@tanstack/react-query";
import { api } from "@/api/client";

export default function useCurrentSession() {
  const sessionsQ = useQuery({
    queryKey: ["AcademicSession", "all"],
    queryFn: api.sessions,
  });

  const sessions = sessionsQ.data ?? [];
  const active = sessions.find((item) => item.is_active) || sessions[0];
  const terms = active?.terms ?? [];
  const activeTerm = terms.find((item) => item.is_active) || terms[0];

  return {
    session: active?.name || "",
    sessionId: active?.id || "",
    term: activeTerm?.name || "",
    termId: activeTerm?.id || "",
    sessions,
    terms,
    isLoading: sessionsQ.isLoading,
    error: sessionsQ.error,
  };
}