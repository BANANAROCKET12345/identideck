import { lazy, useState, type ComponentType } from 'react';

/**
 * Like React.lazy, but once `preload()` has resolved the component renders
 * synchronously. React 19 holds back newly revealed Suspense content for ~300ms,
 * so even an already-downloaded lazy dialog would otherwise open with a visible
 * pause the first time. Before the module arrives it falls back to React.lazy
 * (render it inside <Suspense>).
 */
export function preloadable<P extends object>(load: () => Promise<ComponentType<P>>) {
  let Loaded: ComponentType<P> | null = null;
  let pending: Promise<ComponentType<P>> | null = null;

  const preload = () => {
    pending ??= load().then(
      (component) => {
        Loaded = component;
        return component;
      },
      (err) => {
        pending = null; // allow a retry (e.g. offline, then back online)
        throw err;
      },
    );
    return pending;
  };

  const Lazy = lazy(() => preload().then((component) => ({ default: component })));

  function Preloadable(props: P) {
    // Pick once per mount: switching from Lazy to Loaded later would remount the dialog.
    const [Component] = useState<ComponentType<P>>(() => Loaded ?? Lazy);
    return <Component {...props} />;
  }

  return Object.assign(Preloadable, { preload });
}
