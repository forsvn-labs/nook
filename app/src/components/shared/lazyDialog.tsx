import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { toast } from "@/lib/toast-store";

// Native import() fetch errors in Chromium, Firefox and WebKit.
const downloadFailure =
  /^(Failed to fetch dynamically imported module:|error loading dynamically imported module:|Importing a module script failed\.?$)/i;

export function lazyDialog<Props extends object>(
  load: () => Promise<ComponentType<Props>>,
  title: string,
  close: (props: Props) => void,
  fallback: ReactNode = null,
) {
  function Unavailable(props: Props) {
    const reported = useRef(false);
    useEffect(() => {
      if (reported.current) return;
      reported.current = true;
      close(props);
      toast.error(title, { description: "Check your connection and try again." });
    }, [props]);
    return null;
  }

  let loaded: ComponentType<Props> | undefined;
  async function download() {
    try {
      loaded = await load();
      return { default: loaded };
    } catch (error) {
      if (!(error instanceof TypeError && downloadFailure.test(error.message))) throw error;
      return { default: Unavailable };
    }
  }

  return function Dialog(props: Props) {
    // React.lazy caches failures. Pin one attempt above Suspense until close,
    // then reuse only successful downloads on the next explicit open.
    const [Component] = useState(() => loaded ?? lazy(download));
    return (
      <Suspense fallback={fallback}>
        <Component {...props} />
      </Suspense>
    );
  };
}
