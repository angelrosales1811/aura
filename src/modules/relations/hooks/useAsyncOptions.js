import { useEffect, useRef, useState } from "react";

export function useAsyncOptions(loaders, onError) {
  const [options, setOptions] = useState({});
  const [loading, setLoading] = useState(true);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    let active = true;
    Promise.all(
      Object.entries(loaders).map(async ([key, load]) => [key, await load()]),
    )
      .then((entries) => {
        if (active) setOptions(Object.fromEntries(entries));
      })
      .catch((error) => {
        if (active) onErrorRef.current(error);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [loaders]);

  return { options, loading };
}
