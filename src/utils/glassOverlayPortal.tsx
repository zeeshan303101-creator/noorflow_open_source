import React, { useEffect, useId, useState } from 'react';

type PortalEntry = {
  id: string;
  node: React.ReactNode;
};

let entries: PortalEntry[] = [];
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

function setPortalEntry(id: string, node: React.ReactNode | null) {
  const without = entries.filter((e) => e.id !== id);
  entries = node == null ? without : [...without, { id, node }];
  notify();
}

export const InTreeGlassPortal: React.FC<{
  visible: boolean;
  children: React.ReactNode;
}> = ({ visible, children }) => {
  const id = useId();

  useEffect(() => {
    setPortalEntry(id, visible ? children : null);
  }, [id, visible, children]);

  useEffect(() => {
    return () => {
      setPortalEntry(id, null);
    };
  }, [id]);

  return null;
};

export const GlassOverlayOutlet: React.FC = () => {
  const [, setTick] = useState(0);

  useEffect(() => {
    const bump = () => setTick((t) => t + 1);
    listeners.add(bump);
    return () => {
      listeners.delete(bump);
    };
  }, []);

  if (entries.length === 0) return null;

  return (
    <>
      {entries.map((entry) => (
        <React.Fragment key={entry.id}>{entry.node}</React.Fragment>
      ))}
    </>
  );
};
