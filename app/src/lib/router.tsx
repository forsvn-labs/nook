import { createContext, useContext, useState, useEffect, useCallback, useMemo, type ReactNode } from "react";

interface RouterContextType {
  path: string;
  searchParams: URLSearchParams;
  navigate: (to: string, options?: { replace?: boolean }) => void;
}

const RouterContext = createContext<RouterContextType | undefined>(undefined);

export function RouterProvider({ children }: { children: ReactNode }) {
  const [path, setPath] = useState(window.location.pathname);
  const [searchParams, setSearchParams] = useState(new URLSearchParams(window.location.search));

  useEffect(() => {
    const onPopState = () => {
      setPath(window.location.pathname);
      setSearchParams(new URLSearchParams(window.location.search));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const navigate = useCallback((to: string, options?: { replace?: boolean }) => {
    const method = options?.replace ? "replaceState" : "pushState";
    window.history[method](null, "", to);
    const qIndex = to.indexOf("?");
    const pathname = qIndex === -1 ? to : to.slice(0, qIndex);
    const search = qIndex === -1 ? "" : to.slice(qIndex + 1);
    setPath(pathname);
    setSearchParams(new URLSearchParams(search));
  }, []);

  const value = useMemo(() => ({ path, searchParams, navigate }), [path, searchParams, navigate]);

  return (
    <RouterContext.Provider value={value}>
      {children}
    </RouterContext.Provider>
  );
}

export function useRoute() {
  const context = useContext(RouterContext);
  if (!context) {
    throw new Error("useRoute must be used within a RouterProvider");
  }
  return context;
}

/** Static pattern segments must match exactly; `:name` segments capture into params. */
export function matchPath(pattern: string, path: string): Record<string, string> | null {
  const patternSegments = pattern.split("/").filter(Boolean);
  const pathSegments = path.split("/").filter(Boolean);
  if (patternSegments.length !== pathSegments.length) return null;

  const params: Record<string, string> = {};
  for (let i = 0; i < patternSegments.length; i++) {
    const pat = patternSegments[i];
    const seg = pathSegments[i];
    if (pat.startsWith(":")) {
      try {
        params[pat.slice(1)] = decodeURIComponent(seg);
      } catch {
        return null;
      }
    } else if (pat !== seg) {
      return null;
    }
  }
  return params;
}
